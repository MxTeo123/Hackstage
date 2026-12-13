// The AI sales radar, the accelerators it launches, the fans who take them and the national city league.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), "crew-growth-"));
let BASE;
let srv;
let log = "";

async function freePort() {
  const s = net.createServer();
  await new Promise((r) => s.listen(0, "127.0.0.1", r));
  const { port } = s.address();
  await new Promise((r) => s.close(r));
  return port;
}

before(async () => {
  const port = await freePort();
  BASE = `http://127.0.0.1:${port}`;
  srv = spawn(process.execPath, ["server/index.js"], {
    env: { ...process.env, PORT: String(port), DB_FILE: path.join(DIR, "t.sqlite"), AVATAR_DIR: path.join(DIR, "avatars"), AVATAR_PROVIDER: "mock", AI_DISABLED: "1", ADMIN_PIN: "test-pin", GROWTH_TICK_MS: "60000" },
    stdio: "pipe",
  });
  srv.stderr.on("data", (d) => (log = (log + d).slice(-3000)));
  for (let i = 0; i < 200; i++) {
    try {
      if ((await fetch(BASE + "/api/config")).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("server did not start\n" + log);
});
after(() => {
  srv?.kill();
  fs.rmSync(DIR, { recursive: true, force: true });
});

function phone() {
  const jar = new Map();
  return async (method, url, body, headers = {}) => {
    const cookie = [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
    const r = await fetch(BASE + "/api" + url, {
      method,
      headers: { "content-type": "application/json", "x-crew": "1", ...(cookie ? { cookie } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    for (const c of r.headers.getSetCookie()) {
      const [kv] = c.split(";");
      const [k, ...v] = kv.split("=");
      if (/Expires=Thu, 01 Jan 1970/i.test(c)) jar.delete(k);
      else jar.set(k, v.join("="));
    }
    const json = await r.json().catch(() => ({}));
    return Array.isArray(json) ? json : { ...json, _status: r.status };
  };
}
const adm = (method, url, body) => phone()(method, "/admin" + url, body, { "x-admin-pin": "test-pin" });
const growth = () => phone()("GET", "/growth");

test("the radar reads every category: pace against the pace that fills 90% by the event date", async () => {
  const g = await growth();
  assert.equal(g._status, 200);
  assert.equal(g.radar.length, 11, "5 Beach, Please! days + 6 Nibiru events");
  for (const r of g.radar) {
    if (r.status === "full") {
      assert.equal(r.pace, null);
      continue;
    }
    const want = r.pace < 0.6 ? "cold" : r.pace < 0.9 ? "slow" : r.pace < 1.1 ? "ok" : "hot";
    assert.equal(r.status, want, `${r.name_en}: pace ${r.pace}`);
    assert.ok(r.need >= 0 && r.vel >= 0);
    assert.equal(r.trend.length, 8);
  }
  assert.ok(g.radar.some((r) => r.status === "cold"), "the seeded market has categories that don't sell");
  // sorted coldest first
  const paces = g.radar.filter((r) => r.pace !== null).map((r) => r.pace);
  assert.deepEqual(paces, [...paces].sort((a, b) => a - b));
  // guardrails are part of the state the admin and the deck show
  assert.equal(g.rules.max_live, 4);
  assert.equal(g.rules.budget_share, 0.5);
  assert.equal(g.rules.stop_after_h, 24);
  assert.equal(g.rules.target_pace, 1.1);
  // seeded history: accelerators that paid off, ones the AI stopped, and the strategy moves between them
  assert.ok(g.accelerators.some((a) => a.status === "done" && a.roi > 0));
  assert.ok(g.accelerators.some((a) => a.status === "stopped"));
  assert.ok(g.decisions.length >= 2);
  assert.deepEqual(new Set(g.strategy.map((x) => x.data.type)), new Set(["target", "swap", "move"]));
  assert.equal(g.league.length, 8);
});

test("admin growth routes need the PIN", async () => {
  assert.equal((await phone()("GET", "/admin/growth"))._status, 401);
  assert.equal((await phone()("POST", "/admin/growth/step", { n: 1 }))._status, 401);
  assert.equal((await adm("GET", "/growth"))._status, 200);
});

test("a scan launches an accelerator on the cold category with the biggest gap, within the limits", async () => {
  const before = await growth();
  const cand = before.radar.filter((r) => (r.status === "cold" || r.status === "slow") && !r.accel && !r.parked_until).sort((a, b) => b.gap_day - a.gap_day)[0];
  const s = await adm("POST", "/growth/scan");
  assert.ok(s.launched, "something to launch");
  assert.ok(s.title_ro && s.title_en);
  const g = await growth();
  const a = g.accelerators.find((x) => x.id === s.launched);
  assert.equal(a.status, "live");
  assert.equal(a.festival_id + ":" + a.slot_id, cand.festival_id + ":" + cand.slot_id);
  assert.ok(a.budget_lei >= 400);
  assert.ok(a.why_ro.includes("90%") && a.why_en.includes("90%"), "the offer explains why now");
  assert.equal(g.radar.find((r) => r.festival_id === a.festival_id && r.slot_id === a.slot_id).accel.id, a.id);
  // every phone sees it
  const cfg = await phone()("GET", "/config");
  assert.ok(cfg.offers.some((o) => o.id === a.id));
  // never more than 4 at once
  for (let i = 0; i < 6; i++) await adm("POST", "/growth/scan");
  const g2 = await growth();
  assert.ok(g2.accelerators.filter((x) => x.status === "live").length <= 4);
});

test("a fan picks a city, takes an offer and a live post completes a UGC challenge", async () => {
  const ana = phone();
  const j = await ana("POST", "/join", { code: "HACK", name: "Ana Growth", lang: "ro", festival_id: "nibiru" });
  assert.equal(j._status, 200);
  let me = await ana("GET", "/me");
  assert.ok(Array.isArray(me.offers));
  assert.equal(me.league.city, null);
  assert.equal((await ana("POST", "/city", { city: "atlantis" }))._status, 400);
  me = await ana("POST", "/city", { city: "cluj" });
  assert.equal(me.league.city, "cluj");
  assert.equal(me.league.mine.id, "cluj");

  // the team launches a UGC challenge on a Nibiru category that sells and has no accelerator yet
  let ugc = me.offers.find((o) => o.kind === "ugc" && o.festival_id === "nibiru");
  if (!ugc) {
    const g = await growth();
    for (const a of g.accelerators.filter((x) => x.status === "live")) await adm("POST", `/growth/${a.id}/stop`);
    const row = (await growth()).radar.find((r) => r.festival_id === "nibiru" && r.status !== "full" && r.status !== "hot" && !r.accel);
    assert.equal((await adm("POST", "/growth/launch", { festival_id: "nibiru", slot_id: row.slot_id, kind: "nope" })).error, "unknown_kind");
    const l = await adm("POST", "/growth/launch", { festival_id: "nibiru", slot_id: row.slot_id, kind: "ugc" });
    assert.equal(l.kind, "ugc");
    assert.equal((await adm("POST", "/growth/launch", { festival_id: "nibiru", slot_id: row.slot_id }))._status, 409, "one accelerator per category");
    me = await ana("GET", "/me");
    ugc = me.offers.find((o) => o.id === l.launched);
  }
  me = await ana("POST", `/accel/${ugc.id}/join`);
  assert.equal(me.offers.find((o) => o.id === ugc.id).entry.status, "joined");
  await ana("POST", "/social/link", { platform: "instagram", handle: "@ana.growth" });
  const code = me.user.code;
  const post = await ana("POST", "/posts", { platform: "instagram", kind: "story", url: "https://www.instagram.com/stories/ana.growth/1/", caption: `Hai! ${code} #NibiruCrew #reclamă`, festival_id: "nibiru" });
  assert.equal(post.post.status, "live");
  assert.ok(post.accel.some((x) => x.id === ugc.id), "the post completed the challenge");
  assert.ok(post.profile.balances.pending.nibiru >= ugc.bonus, "challenge coins wait for the post to be verified");
});

test("joining: unknown or ended offers are refused, battles need a city", async () => {
  const p = phone();
  await p("POST", "/join", { name: "Dan Growth", lang: "en", festival_id: "bp" });
  assert.equal((await p("POST", "/accel/ACC-NOPE/join"))._status, 404);
  const g = await growth();
  const ended = g.accelerators.find((a) => a.status !== "live");
  assert.equal((await p("POST", `/accel/${ended.id}/join`)).error, "offer_ended");
  const battle = g.accelerators.find((a) => a.status === "live" && a.kind === "battle");
  if (battle) {
    assert.equal((await p("POST", `/accel/${battle.id}/join`)).error, "pick_city");
    await p("POST", "/city", { city: "iasi" });
    assert.equal((await p("POST", `/accel/${battle.id}/join`))._status, 200);
  }
});

test("the team can stop an accelerator; its boost goes away", async () => {
  let g = await growth();
  let live = g.accelerators.find((a) => a.status === "live");
  if (!live) {
    await adm("POST", "/growth/scan");
    g = await growth();
    live = g.accelerators.find((a) => a.status === "live");
  }
  const r = await adm("POST", `/growth/${live.id}/stop`);
  assert.equal(r.status, "stopped");
  assert.equal((await adm("POST", `/growth/${live.id}/stop`))._status, 409);
  g = await growth();
  const row = g.radar.find((x) => x.festival_id === live.festival_id && x.slot_id === live.slot_id);
  assert.notEqual(row.accel?.id, live.id);
  assert.ok(g.decisions.some((d) => d.accel_id === live.id && d.kind === "stop"));
});

test("autopilot off: the market moves but nothing new is launched", async () => {
  await adm("POST", "/growth/autopilot", { on: false });
  const n0 = (await growth()).totals.n;
  await adm("POST", "/growth/step", { n: 4 });
  const g = await growth();
  assert.equal(g.autopilot, false);
  assert.equal(g.totals.n, n0);
  await adm("POST", "/growth/autopilot", { on: true });
});

test("the simulated market: accelerators add sales, finish or get stopped, and the engine learns", async () => {
  const g0 = await growth();
  const t0 = g0.now;
  for (let i = 0; i < 3; i++) await adm("POST", "/growth/step", { n: 12 });
  const g = await growth();
  assert.ok(g.now >= t0 + 36 * 6 * 3600e3 - 1000, "each step moves the demo clock 6 h");
  assert.ok(g.totals.extra > g0.totals.extra, "accelerators brought extra tickets");
  const ended = g.accelerators.filter((a) => a.status !== "live");
  assert.ok(ended.length >= 3);
  for (const a of ended) {
    assert.ok(a.note_ro && a.note_en, "every ended accelerator says why");
    assert.ok(a.cost_lei <= a.budget_lei, `${a.id} stays within its budget (${a.cost_lei} / ${a.budget_lei})`);
  }
  assert.ok(g.learned.some((x) => x.n >= 2), "the bandit has repeated observations");
  assert.ok(g.decisions.some((d) => d.kind === "learn"));
  // a loss-making accelerator never runs past 24 h + one step without being stopped
  for (const a of g.accelerators.filter((x) => x.status === "stopped" && x.note_en?.startsWith("Stopped after")))
    assert.ok(a.net_lei < 0 || a.note_en.includes("cost"));
  // the league follows the crew's work
  assert.ok(g.league[0].xp > 0);
  assert.ok(g.league.every((c, i) => i === 0 || g.league[i - 1].xp >= c.xp));
});

test("the sim timer starts and stops from the admin", async () => {
  const on = await adm("POST", "/growth/sim", { on: true });
  assert.equal(on.on, true);
  assert.equal((await growth()).sim.on, true);
  const off = await adm("POST", "/growth/sim", { on: false });
  assert.equal(off.on, false);
});

test("the deck starts and stops the simulated market without the PIN; a second start keeps the run going", async () => {
  const p = phone();
  assert.equal((await fetch(BASE + "/api/growth/sim", { method: "POST", headers: { "content-type": "application/json" }, body: '{"on":true}' })).status, 403, "the CSRF header is still required");
  const on = await p("POST", "/growth/sim", { on: true });
  assert.equal(on.on, true);
  await adm("POST", "/growth/step", { n: 1 });
  const again = await p("POST", "/growth/sim", { on: true });
  assert.equal(again.on, true);
  assert.equal(again.steps, on.steps, "a start while running does not restart the run");
  const off = await p("POST", "/growth/sim", { on: false });
  assert.equal(off.on, false);
});

test("reset wipes the growth data and seeds a fresh market", async () => {
  await adm("POST", "/reset");
  const g = await growth();
  assert.equal(g.accelerators.filter((a) => a.status === "live").length, 0);
  assert.equal(g.accelerators.length, 6, "only the six seeded past accelerators");
  assert.ok(g.accelerators.every((a) => a.status !== "live"));
  assert.equal(g.sim.on, false);
});
