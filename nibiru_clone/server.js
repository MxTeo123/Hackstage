const express = require("express"),
  cookies = require("cookie-parser"),
  crypto = require("node:crypto"),
  os = require("node:os");
const { DatabaseSync } = require("node:sqlite");
const { events, shows, locations } = require("./catalog.json");
const products = new Map(
  [...events, ...shows, locations[0]].map(([id, , , price]) => [id, price]),
);
const port = Number(process.env.PORT || 4179);
const ip =
  Object.values(os.networkInterfaces())
    .flat()
    .find((i) => !i.internal && i.family === "IPv4")?.address || "localhost";
const base = new URL(process.env.PUBLIC_URL || "http://" + ip + ":" + port)
  .origin;
const secure = base.startsWith("https:");
const db = new DatabaseSync(process.env.DB_FILE || "crew.sqlite");
db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS guests(id TEXT PRIMARY KEY, code TEXT UNIQUE, ref TEXT);
CREATE INDEX IF NOT EXISTS by_ref ON guests(ref);
CREATE TABLE IF NOT EXISTS tickets(guest TEXT,event INTEGER,qty INTEGER,total INTEGER,PRIMARY KEY(guest,event));`);
const sql = (s) => db.prepare(s);
const get = sql("SELECT * FROM guests WHERE id=?");
const create = sql("INSERT INTO guests(id,code) VALUES(?,?)");
const orders = sql(
  "SELECT event,qty,total FROM tickets WHERE guest=? ORDER BY rowid DESC",
);
const count = sql("SELECT COUNT(*) AS n FROM guests WHERE ref=?");
const owner = sql(
  "SELECT id FROM guests WHERE code=? AND EXISTS(SELECT 1 FROM tickets WHERE guest=guests.id)",
);
const insert = sql("INSERT OR IGNORE INTO tickets VALUES(?,?,?,?)");
const link = sql("UPDATE guests SET ref=? WHERE id=?");
const app = express();
app.disable("x-powered-by");
app.use("/crew", require("./crew-proxy"));
app.use("/api", cookies(), express.json({ limit: "2kb" }), (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  if (
    req.headers["x-crew"] !== "1" ||
    req.headers["sec-fetch-site"] === "cross-site"
  )
    return res.sendStatus(403);
  const token = req.cookies.crew_session;
  req.guest = token && get.get(token);
  next();
});
const random = (n) => crypto.randomBytes(n).toString("hex");
function state(g) {
  const n = count.get(g.code).n;
  return {
    orders: orders.all(g.id),
    count: n,
    credit: n >= 3 ? 150 : 0,
    link: base + "/?ref=" + g.code,
  };
}
app.get("/api/v1/me", (req, res) => {
  if (!req.guest) {
    const id = random(32);
    create.run(id, random(12));
    res.cookie("crew_session", id, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: 86400000,
    });
    req.guest = get.get(id);
  }
  res.json(state(req.guest));
});
app.post("/api/v1/orders", (req, res) => {
  const g = req.guest;
  if (!g) return res.sendStatus(401);
  const { event, qty, ref, promo } = req.body || {};
  if (
    !products.has(event) ||
    !Number.isInteger(qty) ||
    qty < 1 ||
    qty > 8 ||
    !["", "CREW10"].includes(promo ?? "")
  )
    return res.sendStatus(400);
  const total = products.get(event) * qty * (promo === "CREW10" ? 90 : 100);
  db.exec("BEGIN IMMEDIATE");
  try {
    const first = orders.all(g.id).length === 0;
    insert.run(g.id, event, qty, total);
    if (
      first &&
      typeof ref === "string" &&
      ref.length === 24 &&
      ref !== g.code &&
      owner.get(ref)
    )
      link.run(ref, g.id);
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
  res.json(state(g));
});
app.use("/api", (_, res) => res.sendStatus(404));
app.use(
  express.static("dist", {
    setHeaders(res, file) {
      res.set(
        "Cache-Control",
        file.endsWith(".html") ? "no-cache" : "public, max-age=86400",
      );
    },
  }),
);
app.listen(port, "0.0.0.0", () => console.log("Crew demo", base));
