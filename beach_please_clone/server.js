const express = require("express"),
  app = express(),
  { randomBytes } = require("node:crypto"),
  { DatabaseSync } = require("node:sqlite");
const db = new DatabaseSync(process.env.DB_FILE || "fans.sqlite");
db.exec(`CREATE TABLE IF NOT EXISTS fans(id TEXT PRIMARY KEY, code TEXT UNIQUE, ref TEXT, paid INTEGER DEFAULT 0,city INTEGER DEFAULT 0,artist INTEGER DEFAULT 0,goal INTEGER DEFAULT 0,story INTEGER DEFAULT 0,bonus INTEGER DEFAULT 0,other INTEGER DEFAULT 0,mission INTEGER);
CREATE INDEX IF NOT EXISTS referrals ON fans(ref,paid)`);
const sql = (s) => db.prepare(s),
  get = (id) => sql("select * from fans where id=?").get(id);
app.use("/crew", require("./crew-proxy"));
app.use(express.static("dist"));
app.use("/api/v1", express.json(), require("cookie-parser")(), (req, res) => {
  res.set("Cache-Control", "no-store");
  if (req.get("X-Crew") !== "1") return res.sendStatus(403);
  let f = get(req.cookies.bp_demo || "");
  if (!f) {
    let id = randomBytes(24).toString("hex");
    sql("insert into fans(id,code,mission) values(?,?,?)").run(
      id,
      randomBytes(4).toString("hex").toUpperCase(),
      Math.floor(Math.random() * 3),
    );
    res.cookie("bp_demo", id, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 604800000,
    });
    f = get(id);
  }
  if (req.method === "POST") {
    const { action, code, artist, goal, city } = req.body || {};
    const set = (s, ...args) =>
      sql("update fans set " + s + " where id=?").run(...args, f.id);
    if (
      action === "join" &&
      !f.city &&
      [artist, goal, city].every((x) => Number.isInteger(x) && x >= 1 && x <= 3)
    ) {
      if (
        code &&
        (typeof code !== "string" ||
          code === f.code ||
          !sql("select code from fans where code=? and city>0").get(code))
      )
        return res
          .status(400)
          .json({ message: "Cod invalid sau propriu. Verifică invitația." });
      set("city=?,artist=?,goal=?,ref=?", city, artist, goal, code || null);
    } else if (action === "buy") set("paid=1");
    else if (action === "other" && f.paid) set("other=1");
    else if (["story", "bonus"].includes(action) && f.city) set(action + "=1");
    else
      return res
        .status(400)
        .json({ message: "Acțiune indisponibilă. Reîncearcă." });
  }
  const { id, ...fan } = get(f.id);
  const { n, joins } = sql(
    "select count(*) joins,coalesce(sum(paid),0) n from fans where ref=?",
  ).get(f.code);
  const scores = sql(
    "select city,sum(story*20+bonus*30+100*(select count(*) from fans b where b.ref=a.code and b.paid=1)) xp from fans a where city>0 group by city",
  ).all();
  res.json({ ...fan, n, joins, scores });
});
const server = app.listen(Number(process.env.PORT ?? 4178), "0.0.0.0", () =>
  console.log(server.address().port),
);
module.exports = server;
