// End-to-end API test: spawns the server on a temp DB and walks the full referral journey.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const PORT = 4300 + Math.floor(Math.random() * 500);
const BASE = `http://127.0.0.1:${PORT}`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), "crew-"));
let srv;

before(async () => {
  srv = spawn(process.execPath, ["server/index.js"], { env: { ...process.env, PORT: String(PORT), DB_FILE: path.join(DIR, "t.sqlite"), AI_DISABLED: "1", ADMIN_PIN: "test-pin", PUBLIC_URL: "https://crew.example" }, stdio: "pipe" });
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(BASE + "/api/config")).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("server did not start");
});
after(() => {
  srv?.kill();
  fs.rmSync(DIR, { recursive: true, force: true });
});

// a tiny cookie-keeping client = one phone
function phone() {
  let cookie = "";
  return async (method, url, body, headers = {}) => {
    const r = await fetch(BASE + "/api" + url, {
      method,
      headers: { "content-type": "application/json", "x-crew": "1", ...(cookie ? { cookie } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = r.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const json = await r.json();
    return Array.isArray(json) ? json : { ...json, _status: r.status };
  };
}
const adm = (method, url, body) => phone()(method, "/admin" + url, body, { "x-admin-pin": "test-pin" });

test("QR join → questions → purchase → host coins pending → 7 days → unlocked", async () => {
  await adm("POST", "/impersonate", { code: "HACK" }).then((r) => assert.equal(r.ok, true));

  const ana = phone();
  const cfg = await ana("GET", "/config");
  assert.equal(cfg.joinUrl, "https://crew.example/j/HACK");
  // one shared question plus one per app; each app asks two, in its own order
  assert.equal(cfg.questions.length, 3);
  const j = await ana("POST", "/join", { code: "HACK", name: "Ana Test", lang: "ro", festival_id: "bp" });
  assert.deepEqual(j.questions.map((q) => q.id), ["q_artist", "q_genre"]);
  assert.equal(j.referral.ok, true);
  assert.equal(j.profile.referrer.code, "HACK");
  assert.equal(j.profile.discount.pct, 5);

  for (const q of j.questions) {
    const r = await ana("POST", "/answer", { question_id: q.id, option_id: q.options[2].id, festival_id: "bp" });
    assert.equal(r.ok, true);
  }
  // Nibiru asks the music style first, then its own artist question
  const nb = phone();
  const jn = await nb("POST", "/join", { name: "Nina Test", lang: "ro", festival_id: "nibiru" });
  assert.deepEqual(jn.questions.map((q) => q.id), ["q_genre", "q_artist_nb"]);
  await nb("POST", "/answer", { question_id: "q_genre", option_id: jn.questions[0].options[0].id, festival_id: "nibiru" });

  const stage = await phone()("GET", "/stage?scope=room");
  assert.equal(stage.counters.voters, 2);
  assert.equal(stage.polls[0].total, 1);
  // the stage splits the live vote by app: the shared genre question counts once in each column
  const genre = (f) => stage.pollsBy[f].find((q) => q.id === "q_genre");
  assert.deepEqual(stage.pollsBy.bp.map((q) => q.id), ["q_artist", "q_genre"]);
  assert.deepEqual(stage.pollsBy.nibiru.map((q) => q.id), ["q_genre", "q_artist_nb"]);
  assert.equal(genre("bp").total, 1);
  assert.equal(genre("nibiru").total, 1);
  assert.equal(stage.pollsBy.nibiru[1].total, 0);

  const users0 = await adm("GET", "/users");
  const hostRow0 = users0.find((u) => u.code === "HACK");

  const order = await ana("POST", "/checkout", { festival_id: "bp", slot_id: "d2", qty: 1 });
  assert.equal(order.order.discount_pct, 5);
  assert.equal(order.order.award.track, "creator");
  assert.equal(order.order.award.status, "pending");
  assert.ok(order.order.award.coins >= 1);
  assert.equal(order.profile.track, "holder");
  assert.ok(order.profile.wristbands[0].id.startsWith("WB-"));

  const users1 = await adm("GET", "/users");
  const hostRow1 = users1.find((u) => u.code === "HACK");
  assert.equal(hostRow1.pending, hostRow0.pending + order.order.award.coins);

  // fast-forward 7 days: host post (posted 2 days ago) is verified, pending coins unlock
  const clk = await adm("POST", "/clock", { days: 7 });
  assert.ok(clk.verified >= 1);
  const users2 = await adm("GET", "/users");
  const hostRow2 = users2.find((u) => u.code === "HACK");
  assert.equal(hostRow2.pending, 0);
  assert.ok(hostRow2.available >= hostRow1.pending);
});

test("creator without ticket: must link social + post; tiers 5/7/10%", async () => {
  await adm("POST", "/clock/reset");
  const ion = phone();
  const p = await ion("POST", "/start", { name: "Ion Creator" });
  const code = p.user.code;
  assert.equal(p.track, "creator");

  const noLink = await ion("POST", "/posts", { platform: "instagram", url: "https://www.instagram.com/reel/abc/", caption: code });
  assert.equal(noLink._status, 400);
  assert.equal(noLink.error, "link_social_first");

  await ion("POST", "/social/link", { platform: "instagram", handle: "@ion.creator" });
  const bad = await ion("POST", "/posts", { platform: "instagram", url: "https://example.com/x", caption: "no code" });
  assert.equal(bad.post.status, "rejected");
  const good = await ion("POST", "/posts", { platform: "instagram", kind: "story", url: "https://www.instagram.com/stories/ion.creator/123/", caption: `Hai cu mine! ${code} #BeachPleaseCrew #reclamă`, festival_id: "bp" });
  assert.equal(good.post.status, "live");

  // three friends buy
  for (let i = 0; i < 3; i++) {
    const f = phone();
    await f("POST", "/join", { code, name: "Friend " + i });
    const o = await f("POST", "/checkout", { festival_id: "nibiru", slot_id: "galaxia" });
    assert.equal(o.order.award.status, "pending");
  }
  let me = await ion("GET", "/me");
  assert.equal(me.creator.n, 3);
  assert.equal(me.creator.tierPct, 10);
  assert.equal(me.creator.unlocked, false);
  assert.equal(me.discount.pct, 0, "tier is locked until the post has been live 7 days");
  assert.equal(me.balances.pending.nibiru, 3);

  await adm("POST", "/clock", { days: 7 });
  me = await ion("GET", "/me");
  assert.equal(me.creator.unlocked, true);
  assert.equal(me.discount.pct, 10);
  assert.equal(me.balances.available.nibiru, 3);
  assert.equal(me.balances.pending.total, 0);

  // spend Nibiru coins on a Nibiru reward; BP-only reward is not payable with Nibiru coins
  const shop = await ion("GET", "/shop");
  const bpFood = shop.items.find((x) => x.id === "bp_food30");
  assert.equal(bpFood.affordable, false);
  const r = await ion("POST", "/redeem", { reward_id: "nb_hype" });
  assert.ok(r.redemption.voucher.startsWith("CRW-"));
  assert.equal(r.profile.balances.available.nibiru, 2);

  // own ticket with the unlocked 10%
  const o = await ion("POST", "/checkout", { festival_id: "bp", slot_id: "d4" });
  assert.equal(o.order.discount_pct, 10);
  assert.equal(o.order.discount_kind, "creator_tier");
  assert.equal(o.profile.track, "holder");
  await adm("POST", "/clock/reset");
});

test("holder Next Step perks load onto wristband; POS applies coupon; refund voids reward", async () => {
  const h = phone();
  const p = await h("POST", "/start", { name: "Holder" });
  await h("POST", "/checkout", { festival_id: "bp", slot_id: "d1" });
  const code = p.user.code;
  const friends = [];
  for (let i = 0; i < 2; i++) {
    const f = phone();
    await f("POST", "/join", { code });
    friends.push((await f("POST", "/checkout", { festival_id: "bp", slot_id: "d3" })).order);
  }
  const me = await h("GET", "/me");
  assert.equal(me.nextstep.n, 2);
  assert.equal(me.balances.available.bp, friends.reduce((a, o) => a + o.award.coins, 0));
  const wb = me.wristbands.find((w) => w.festival_id === "bp");
  assert.ok(wb.items.some((i) => i.category === "food" && i.amount === 30));
  assert.ok(wb.items.some((i) => i.category === "merch" && i.pct === 15));

  const pos = await adm("POST", "/pos", { wristband_id: wb.id, vendor: "Burger Bros", category: "food", amount: 45 });
  assert.equal(pos.discount, 30);
  assert.equal(pos.charged, 15);
  assert.equal(pos.balance, 85);

  const tickets = await adm("GET", "/tickets");
  const t = tickets.find((x) => x.id === friends[0].ticket_id);
  const rf = await adm("POST", `/tickets/${t.id}/refund`);
  assert.equal(rf.voided_referral, true);
  const me2 = await h("GET", "/me");
  assert.equal(me2.balances.available.bp, friends[1].award.coins);
});

test("self-referral and double attribution are blocked; admin needs PIN; CSRF header required", async () => {
  const a = phone();
  const p = await a("POST", "/start", { name: "Solo" });
  const self = await a("POST", "/join", { code: p.user.code });
  assert.equal(self.referral.ok, false);
  assert.equal(self.referral.reason, "self_referral");
  await a("POST", "/join", { code: "HACK" });
  const again = await a("POST", "/join", { code: "HACK" });
  assert.equal(again.referral.reason, "already_referred");

  const r = await fetch(BASE + "/api/admin/overview");
  assert.equal(r.status, 401);
  const c = await fetch(BASE + "/api/start", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  assert.equal(c.status, 403);
});

test("AI plan falls back to rules and applies boosts, shop and ad split", async () => {
  const run = await adm("POST", "/ai/plan");
  assert.equal(run.source, "rules");
  assert.ok(run.plan.priorities.length > 0);
  assert.equal(run.plan.ads.reduce((a, x) => a + x.share, 0), 100);
  const ap = await adm("POST", "/ai/apply", { id: run.id });
  assert.equal(ap.ok, true);
  const cfg = await phone()("GET", "/config");
  const boosted = cfg.festivals.flatMap((f) => f.slots).filter((s) => s.source === "ai");
  assert.equal(boosted.length, run.plan.boosts.length);
  const sim = await adm("POST", "/sim/friends", { n: 4, referrer_code: "HACK" });
  assert.equal(sim.created, 4);
  const ads = await adm("POST", "/sim/ads", { segment: "foodies", n: 5 });
  assert.equal(ads.created, 5);
  const stage = await phone()("GET", "/stage?scope=all");
  assert.ok(stage.counters.people > 60);
});
