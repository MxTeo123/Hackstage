// Accounts on a device, demo accounts that can shop right away, and the chibi avatar pipeline (mock provider).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), "crew-acc-"));
const AV_DIR = path.join(DIR, "avatars");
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
    env: { ...process.env, PORT: String(port), DB_FILE: path.join(DIR, "t.sqlite"), AVATAR_DIR: AV_DIR, AVATAR_PROVIDER: "mock", AI_DISABLED: "1", ADMIN_PIN: "test-pin", PUBLIC_URL: "https://crew.example" },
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

// one browser: keeps every cookie (session + device)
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
const photo = (file = "bp-1") => "data:image/webp;base64," + fs.readFileSync(path.join(import.meta.dirname, "..", "public", "img", "chibi", file + ".webp")).toString("base64");

test("demo accounts come ready to shop: creator with 3 friends, holder with Next Step", async () => {
  const p = phone();
  const cfg = await p("GET", "/config");
  assert.equal(cfg.avatars.provider, "mock");
  assert.equal(cfg.avatars.gallery.bp.length + cfg.avatars.gallery.nibiru.length, 12);

  const c = await p("POST", "/demo", { kind: "creator", festival_id: "bp", lang: "ro" });
  assert.equal(c._status, 200);
  assert.equal(c.user.is_demo, true);
  assert.match(c.user.avatar, /^\/img\/chibi\/bp-\d\.webp$/);
  assert.equal(c.track, "creator");
  assert.equal(c.creator.n, 3);
  assert.equal(c.creator.unlocked, true);
  assert.equal(c.discount.pct, 10);
  assert.equal(c.posts[0].status, "verified");
  assert.ok(c.balances.available.total >= 3, "creator coins are available");
  assert.equal(c.balances.pending.total, 0);
  assert.equal(c.friends.length, 3);
  assert.ok(c.friends.every((f) => f.avatar), "friends have chibis too");

  // the shop runs on those coins
  const shop = await p("GET", "/shop");
  const item = shop.items.find((r) => r.affordable && r.kind !== "ticket");
  assert.ok(item, "something is affordable");
  const red = await p("POST", "/redeem", { reward_id: item.id });
  assert.equal(red._status, 200);
  assert.equal(red.profile.balances.available.total, c.balances.available.total - item.cost);

  const h = await p("POST", "/demo", { kind: "holder", festival_id: "nibiru" });
  assert.equal(h.track, "holder");
  assert.equal(h.tickets.length, 1);
  assert.equal(h.tickets[0].festival_id, "nibiru");
  assert.ok(h.balances.available.total >= 2);
  assert.equal(h.nextstep.n, 2);
  assert.ok(h.wristbands[0].items.length >= 2, "merch + food perks on the wristband");

  const bad = await p("POST", "/demo", { kind: "vip" });
  assert.equal(bad._status, 400);
});

test("accounts on this device: create, list, switch; another device cannot switch in", async () => {
  const p = phone();
  const a = await p("POST", "/start", { name: "Ana Unu" });
  const b = await p("POST", "/start", { name: "Bia Doi", fresh: true });
  assert.notEqual(a.user.code, b.user.code);
  const list = await p("GET", "/accounts");
  assert.deepEqual(list.accounts.map((x) => x.code).sort(), [a.user.code, b.user.code].sort());
  assert.equal(list.accounts.find((x) => x.current).code, b.user.code);

  const sw = await p("POST", "/accounts/switch", { code: a.user.code });
  assert.equal(sw.user.code, a.user.code);
  assert.equal((await p("GET", "/me")).user.code, a.user.code);

  await p("POST", "/accounts/new");
  assert.equal((await p("GET", "/me")).user, null);
  assert.equal((await p("GET", "/accounts")).accounts.length, 2, "both stay listed after signing out");

  const other = phone();
  const no = await other("POST", "/accounts/switch", { code: a.user.code });
  assert.equal(no._status, 403);
  assert.equal((await other("GET", "/me")).user, null);
});

test("chibi avatar: consent, validation, generation, gallery pick, delete", async () => {
  const p = phone();
  assert.equal((await p("POST", "/avatar", { photo: photo(), consent: "2026-12-12" }))._status, 401);
  await p("POST", "/start", { name: "Cami Foto" });

  assert.equal((await p("POST", "/avatar", { photo: photo(), festival_id: "bp" })).error, "consent_required");
  assert.match((await p("POST", "/avatar", { photo: "data:image/png;base64,AAAA", consent: "2026-12-12" })).error, /^bad_photo/);
  assert.equal((await p("POST", "/avatar", { photo: "data:image/jpeg;base64," + Buffer.from("not an image at all".repeat(200)).toString("base64"), consent: "2026-12-12" })).error, "bad_photo");
  // the selfie route takes bodies above the 32 KB limit of every other route
  assert.equal((await p("POST", "/join", { name: "x".repeat(40000) }))._status, 413);

  const r = await p("POST", "/avatar", { photo: photo("nb-2"), festival_id: "nibiru", consent: "2026-12-12" });
  assert.equal(r._status, 200);
  assert.equal(r.job.status, "queued");
  let me;
  for (let i = 0; i < 40; i++) {
    me = await p("GET", "/me");
    if (me.avatar_job?.status === "done") break;
    await new Promise((x) => setTimeout(x, 100));
  }
  assert.equal(me.avatar_job.status, "done");
  assert.match(me.user.avatar, /^\/img\/u\/[A-Za-z0-9_-]+\.webp$/);
  assert.equal(me.user.avatar_fest, "nibiru");
  const img = await fetch(BASE + me.user.avatar);
  assert.equal(img.status, 200);
  assert.equal(fs.readdirSync(AV_DIR).length, 1);

  const stage = await phone()("GET", "/stage?scope=room");
  assert.ok(stage.wall.made >= 1);
  assert.equal(stage.wall.people[0].avatar, me.user.avatar);
  const jobs = await adm("GET", "/avatars");
  assert.equal(jobs.provider, "mock");
  assert.equal(jobs.jobs[0].status, "done");

  assert.equal((await p("POST", "/avatar/pick", { img: "/img/u/../../etc/passwd" })).error, "bad_avatar");
  const picked = await p("POST", "/avatar/pick", { img: "/img/chibi/nb-4.webp" });
  assert.equal(picked.user.avatar, "/img/chibi/nb-4.webp");
  assert.equal(fs.readdirSync(AV_DIR).length, 0, "the generated file is removed when replaced");
  assert.equal((await fetch(BASE + me.user.avatar)).status, 404);

  const del = await p("DELETE", "/avatar");
  assert.equal(del.user.avatar, null);
  assert.equal((await fetch(BASE + "/img/u/..%2Fsecret.png")).status, 404);
});
