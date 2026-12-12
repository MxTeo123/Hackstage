// End-to-end test across the three apps: Crew Engine + the Beach, Please! and Nibiru apps that embed it through /crew.
// Skipped when the sibling app folders are not next to crew_engine (e.g. inside the Docker image).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const BP_DIR = path.join(ROOT, "beach_please_clone");
const NB_DIR = path.join(ROOT, "nibiru_clone");
const present = fs.existsSync(path.join(BP_DIR, "crew-proxy.js")) && fs.existsSync(path.join(NB_DIR, "crew-proxy.js"));
// four ports the OS reports free (a fixed range can hit macOS AirPlay on 5000 and the like)
async function freePort() {
  const srv = net.createServer();
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const { port } = srv.address();
  await new Promise((r) => srv.close(r));
  return port;
}
const [P, P1, P2, P3] = present ? await Promise.all([freePort(), freePort(), freePort(), freePort()]) : [0, 0, 0, 0];
const ENGINE = `http://127.0.0.1:${P}`;
const BP = `http://127.0.0.1:${P1}`;
const NB = `http://127.0.0.1:${P2}`;
const DEAD = `http://127.0.0.1:${P3}`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), "crew-apps-"));
const procs = [];

function start(cwd, file, env) {
  const p = spawn(process.execPath, [file], { cwd, env: { ...process.env, ...env }, stdio: "pipe" });
  p.log = "";
  p.stderr.on("data", (d) => (p.log = (p.log + d).slice(-2000)));
  p.port = env.PORT;
  procs.push(p);
  return p;
}
async function up(url) {
  for (let i = 0; i < 200; i++) {
    try {
      if ((await fetch(url)).status < 500) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  const port = new URL(url).port;
  const p = procs.find((x) => x.port === port);
  throw new Error("did not start: " + url + (p?.log ? "\n" + p.log : ""));
}

before(async () => {
  if (!present) return;
  start(path.join(ROOT, "crew_engine"), "server/index.js", { PORT: String(P), DB_FILE: path.join(DIR, "e.sqlite"), AI_DISABLED: "1", AVATAR_PROVIDER: "mock", ADMIN_PIN: "test-pin", PUBLIC_URL: "", BP_URL: BP, NIBIRU_URL: NB });
  start(BP_DIR, "server.js", { PORT: String(P1), DB_FILE: ":memory:", CREW_URL: ENGINE });
  start(NB_DIR, "server.js", { PORT: String(P2), DB_FILE: ":memory:", CREW_URL: ENGINE });
  start(BP_DIR, "server.js", { PORT: String(P3), DB_FILE: ":memory:", CREW_URL: "http://127.0.0.1:9" });
  await Promise.all([up(ENGINE + "/api/config"), up(BP + "/crew/api/config"), up(NB + "/crew/api/config"), up(DEAD + "/")]);
});
after(() => {
  for (const p of procs) p.kill();
  fs.rmSync(DIR, { recursive: true, force: true });
});

// one browser on one host: the crew cookie is shared by every app on that host (cookies ignore ports)
function browser() {
  const jar = new Map(); // crew_sid (session) + crew_dev (this phone's accounts)
  return async (base, method, url, body, headers = { "x-crew": "1" }) => {
    const cookie = [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
    const r = await fetch(base + url, {
      method,
      headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    for (const c of r.headers.getSetCookie()) {
      const [kv] = c.split(";");
      const i = kv.indexOf("=");
      const v = kv.slice(i + 1);
      if (!v || /expires=Thu, 01 Jan 1970/i.test(c)) jar.delete(kv.slice(0, i));
      else jar.set(kv.slice(0, i), v);
    }
    const set = r.headers.getSetCookie().join(", ") || null;
    const type = r.headers.get("content-type") || "";
    const json = type.includes("json") ? await r.json() : null;
    return { status: r.status, type, json, cookie: set };
  };
}
const admin = (method, url, body) => browser()(ENGINE, method, "/api/admin" + url, body, { "x-crew": "1", "x-admin-pin": "test-pin" });

test("room QR leads into the Beach, Please! app while it runs, and can be switched", { skip: !present }, async () => {
  const b = browser();
  let cfg = (await b(ENGINE, "GET", "/api/config")).json;
  assert.equal(cfg.join.target, "bp");
  assert.equal(cfg.joinUrl, `${BP}/?ref=HACK`);
  assert.equal((await admin("POST", "/join-target", { target: "crew" })).json.target, "crew");
  cfg = (await b(ENGINE, "GET", "/api/config")).json;
  assert.match(cfg.joinUrl, /\/j\/HACK$/);
  assert.equal((await admin("POST", "/join-target", { target: "nibiru" })).json.url, `${NB}/?ref=HACK`);
  assert.equal((await admin("POST", "/join-target", { target: "nope" })).status, 400);
  await admin("POST", "/join-target", { target: "auto" });
});

test("friend joins and buys inside Beach, Please!, the same crew account works in Nibiru", { skip: !present }, async () => {
  const ioana = browser();
  assert.equal((await ioana(BP, "GET", "/crew/api/me")).json.user, null);
  const j = await ioana(BP, "POST", "/crew/api/join", { code: "HACK", name: "Ioana", lang: "ro" });
  assert.equal(j.status, 200);
  assert.match(j.cookie, /crew_sid=.*HttpOnly/i);
  assert.equal(j.json.referral.ok, true);
  assert.equal(j.json.profile.discount.pct, 5);
  for (const q of j.json.questions) assert.equal((await ioana(BP, "POST", "/crew/api/answer", { question_id: q.id, option_id: q.options[0].id })).json.ok, true);

  const o = (await ioana(BP, "POST", "/crew/api/checkout", { festival_id: "bp", slot_id: "d2", qty: 1 })).json.order;
  assert.equal(o.discount_pct, 5);
  assert.equal(o.total, 129 - Math.round(129 * 0.05));
  assert.equal(o.award.referrer, "HackStage Crew");
  assert.ok(o.award.coins >= 1);

  // same browser, other festival app: same person, ticket and wristband visible there
  const me = (await ioana(NB, "GET", "/crew/api/me")).json;
  assert.equal(me.user.name, "Ioana");
  assert.equal(me.track, "holder");
  assert.equal(me.tickets[0].slot_id, "d2");
  assert.equal(me.wristbands[0].festival_id, "bp");
  // a second purchase, at Nibiru, gets no crew discount (first ticket only)
  const o2 = (await ioana(NB, "POST", "/crew/api/checkout", { festival_id: "nibiru", slot_id: "nebula", qty: 2 })).json.order;
  assert.equal(o2.discount_pct, 0);
  assert.equal(o2.total, 2 * 199);
});

test("creator posts from Nibiru with the Nibiru invite link; proxy keeps CSRF, images and errors", { skip: !present }, async () => {
  const mihai = browser();
  const start = (await mihai(NB, "POST", "/crew/api/start", { name: "Mihai", lang: "en" })).json;
  const code = start.user.code;
  assert.equal(start.track, "creator");
  assert.equal((await mihai(NB, "POST", "/crew/api/social/link", { platform: "instagram", handle: "mihai.crew" })).json.user.social_handle, "mihai.crew");
  const link = `${NB}/?ref=${code}`;
  const cap = (await mihai(NB, "POST", "/crew/api/ai/caption", { festival_id: "nibiru", kind: "reel", lang: "en", link })).json;
  assert.ok(cap.caption.includes(link), "caption carries the festival-app link");
  const post = (await mihai(NB, "POST", "/crew/api/posts", { platform: "instagram", kind: "reel", url: "https://www.instagram.com/reel/abc123/", caption: cap.caption, festival_id: "nibiru", link })).json.post;
  assert.equal(post.status, "live");
  assert.equal(post.checks.rules.has_link, true);
  assert.equal(post.checks.rules.has_code, true);

  // a friend of Mihai buys at Nibiru: Mihai's coin stays locked until the post has been live 7 days
  const friend = browser();
  await friend(NB, "POST", "/crew/api/join", { code, name: "Dan" });
  await friend(NB, "POST", "/crew/api/checkout", { festival_id: "nibiru", slot_id: "stardust", qty: 1 });
  let bal = (await mihai(BP, "GET", "/crew/api/me")).json.balances;
  assert.equal(bal.pending.nibiru >= 1, true);
  await admin("POST", "/clock", { days: 7 });
  bal = (await mihai(BP, "GET", "/crew/api/me")).json.balances;
  assert.equal(bal.pending.total, 0);
  assert.ok(bal.available.nibiru >= 1);
  // cross reward: Nibiru coins spent in the Beach, Please! app
  const red = await mihai(BP, "POST", "/crew/api/redeem", { reward_id: "x_nb2bp" });
  assert.ok(red.status === 200 || red.json.error === "insufficient_coins");
  await admin("POST", "/clock/reset");

  assert.equal((await mihai(BP, "POST", "/crew/api/join", { code: "HACK" }, {})).status, 403, "x-crew header is still required");
  const img = await mihai(BP, "GET", "/crew/img/genres/hiphop.jpg");
  assert.equal(img.status, 200);
  assert.match(img.type, /image\/jpeg/);
  assert.equal((await mihai(BP, "GET", "/crew/nothing")).status, 404);
  const down = await mihai(DEAD, "POST", "/crew/api/join", { code: "HACK" });
  assert.equal(down.status, 502);
  assert.equal(down.json.error, "crew_offline");
});

test("journey inside the apps: demo account, chibi from a photo through the proxy, phone accounts", { skip: !present }, async () => {
  const ana = browser();
  // demo creator from the Beach, Please! home ("Start your journey" → demo)
  const demo = await ana(BP, "POST", "/crew/api/demo", { kind: "creator", festival_id: "bp", lang: "ro" });
  assert.equal(demo.status, 200);
  const me = (await ana(BP, "GET", "/crew/api/me")).json;
  assert.equal(me.user.is_demo, true);
  assert.match(me.user.avatar, /^\/img\/chibi\//);
  assert.ok(me.balances.available.total >= 3, "demo creator can shop right away");
  // the gallery chibi loads through the app's /crew/img proxy
  const g = await ana(BP, "GET", "/crew" + me.user.avatar);
  assert.equal(g.status, 200);
  assert.match(g.type, /image\/webp/);

  // a selfie bigger than the proxy's normal 64 KB body limit goes through (avatar route allows 6 MB)
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(300 * 1024, 7)]);
  const photo = "data:image/jpeg;base64," + jpeg.toString("base64");
  const cfg = (await ana(NB, "GET", "/crew/api/config")).json;
  assert.equal(cfg.avatars.provider, "mock");
  assert.equal((await ana(NB, "POST", "/crew/api/avatar", { photo, festival_id: "nibiru" })).json.error, "consent_required");
  const job = await ana(NB, "POST", "/crew/api/avatar", { photo, festival_id: "nibiru", consent: cfg.avatars.consent });
  assert.equal(job.status, 200, JSON.stringify(job.json));
  let p;
  for (let i = 0; i < 40; i++) {
    p = (await ana(NB, "GET", "/crew/api/me")).json;
    if (p.avatar_job?.status === "done") break;
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.equal(p.avatar_job.status, "done");
  assert.match(p.user.avatar, /^\/img\/u\/[\w-]+\.webp$/);
  assert.equal(p.user.avatar_fest, "nibiru");
  const made = await ana(BP, "GET", "/crew" + p.user.avatar);
  assert.equal(made.status, 200, "the generated chibi is served through the other app too");
  // a body over the 6 MB avatar limit is refused cleanly
  const huge = "data:image/jpeg;base64," + Buffer.alloc(7 * 1024 * 1024, 1).toString("base64");
  assert.equal((await ana(BP, "POST", "/crew/api/avatar", { photo: huge, consent: cfg.avatars.consent })).status, 413);

  // second account on the same phone, then back to the demo one
  const fresh = (await ana(BP, "POST", "/crew/api/start", { name: "Ana", fresh: true })).json;
  assert.equal(fresh.user.name, "Ana");
  let acc = (await ana(NB, "GET", "/crew/api/accounts")).json.accounts;
  assert.equal(acc.length, 2);
  assert.equal(acc.find((a) => a.current).name, "Ana");
  const back = await ana(NB, "POST", "/crew/api/accounts/switch", { code: me.user.code });
  assert.equal(back.status, 200);
  assert.equal((await ana(BP, "GET", "/crew/api/me")).json.user.code, me.user.code);
});

test("the festival apps' own APIs still work next to the proxy", { skip: !present }, async () => {
  const b = browser();
  assert.equal((await b(BP, "GET", "/api/v1/me", null, { "X-Crew": "1" })).status, 200);
  assert.equal((await b(NB, "GET", "/api/v1/me", null, { "X-Crew": "1" })).status, 200);
  assert.equal((await b(BP, "GET", "/")).status, 200);
  assert.equal((await b(NB, "GET", "/")).status, 200);
});
