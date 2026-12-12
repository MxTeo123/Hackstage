const { spawn } = require("node:child_process"),
  assert = require("node:assert/strict");
const port = process.env.TEST_PORT || 15475;
const child = spawn(process.execPath, ["server.js"], {
  env: { ...process.env, PORT: port, DB_FILE: ":memory:" },
  stdio: ["ignore", "pipe", "inherit"],
});
async function run() {
  const start = Date.now();
  const api = "http://127.0.0.1:" + port + "/api/v1/";
  async function request(cookie = "", body, status = 200) {
    const r = await fetch(api + (body ? "orders" : "me"), {
      method: body ? "POST" : "GET",
      headers: { "X-Crew": "1", cookie, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    assert.equal(r.status, status);
    if (status !== 200) return;
    const data = await r.json();
    if (cookie) return data;
    const header = r.headers.get("set-cookie");
    assert.match(header, /HttpOnly/);
    assert.match(header, /SameSite=Lax/);
    return {
      cookie: header.split(";")[0],
      ref: new URL(data.link).searchParams.get("ref"),
    };
  }
  const sample = await request();
  for (const [event, expected] of [
    [22, 23900],
    [20, 23900],
    [101, 7900],
    [108, 7900],
  ]) {
    const data = await request(sample.cookie, { event, qty: 1 });
    assert.equal(data.orders.find((o) => o.event === event).total, expected);
  }
  const guests = await Promise.all(
    Array.from({ length: 100 }, () => request()),
  );
  assert.equal(new Set(guests.map((g) => g.cookie)).size, 100);
  const [host, ...friends] = guests;
  await request(host.cookie, { event: 19, qty: 1, ref: host.ref });
  const purchase = async (g, i) => {
    const order = {
      event: 24,
      qty: 1 + (i % 8),
      promo: "CREW10",
      ref: i < 3 ? host.ref : g.ref,
    };
    await Promise.all([request(g.cookie, order), request(g.cookie, order)]);
  };
  await Promise.all(friends.map(purchase));
  await Promise.all(
    friends.map(async (g, i) => {
      const s = await request(g.cookie);
      assert.deepEqual(s.orders, [
        { event: 24, qty: 1 + (i % 8), total: 199 * 90 * (1 + (i % 8)) },
      ]);
      assert.equal(s.count, 0);
      assert.equal(s.credit, 0);
    }),
  );
  const a = await request(host.cookie);
  assert.equal(a.count, 3);
  assert.equal(a.credit, 150);
  assert.equal(a.orders.length, 1);
  assert.equal(a.orders[0].event, 19);
  await request(host.cookie, { event: 20, qty: 0 }, 400);
  await request("", { event: 20, qty: 1 }, 401);
  console.log(
    "PASS 100 sessions, 99 concurrent double submissions, isolated tickets, one reward, validation. " +
      (Date.now() - start) +
      "ms",
  );
}
const timeout = setTimeout(() => {
  child.kill();
  process.exitCode = 1;
}, 30000);
child.stdout.once("data", () =>
  run()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => {
      clearTimeout(timeout);
      child.kill();
    }),
);
