process.env.DB_FILE = ":memory:";
process.env.PORT = "0";
const server = require("./server"),
  assert = require("node:assert/strict");
function client() {
  let cookie = "";
  return async (action, code) => {
    let r = await fetch(
      "http://127.0.0.1:" + server.address().port + "/api/v1/me",
      {
        headers: { cookie, "X-Crew": "1", "Content-Type": "application/json" },
        method: action ? "POST" : "GET",
        body: action
          ? JSON.stringify({ action, code, artist: 1, city: 2, goal: 3 })
          : undefined,
      },
    );
    cookie = r.headers.get("set-cookie")?.split(";")[0] || cookie;
    return r.json();
  };
}
server.on("listening", async () => {
  try {
    let a = client(),
      b = client(),
      c = client();
    let { code } = await a("join");
    assert.ok(code);
    assert.ok((await c("join", "INVALID")).message);
    assert.equal((await b("join", code)).ref, code);
    assert.equal((await a()).joins, 1);
    await b("buy");
    await b("buy");
    assert.equal((await a()).n, 1);
    assert.equal((await a()).paid, 0);
    assert.equal((await c()).city, 0);
    await a("story");
    await a("story");
    assert.equal((await a()).scores[0].xp, 120);
    let users = await Promise.all(Array.from({ length: 50 }, () => client()()));
    assert.equal(new Set(users.map((x) => x.code)).size, 50);
    console.log("PASS");
  } finally {
    server.close();
  }
});
