import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./env.js";

const file = process.env.DB_FILE || path.join(ROOT, "data", "crew.sqlite");
if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });

export const db = new DatabaseSync(file);
db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=OFF;`);

const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS slots(
  festival_id TEXT, id TEXT, ro TEXT, en TEXT, capacity INTEGER, base_sold INTEGER, price INTEGER, img TEXT, sort INTEGER,
  PRIMARY KEY(festival_id, id));
CREATE TABLE IF NOT EXISTS users(
  id TEXT PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT, lang TEXT DEFAULT 'ro',
  segment TEXT, taste TEXT, utm_source TEXT, utm_campaign TEXT,
  referred_by TEXT, social_platform TEXT, social_handle TEXT, social_linked_at INTEGER,
  is_seed INTEGER DEFAULT 0, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS users_ref ON users(referred_by);
CREATE TABLE IF NOT EXISTS tickets(
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, festival_id TEXT NOT NULL, slot_id TEXT NOT NULL,
  qty INTEGER NOT NULL DEFAULT 1, price INTEGER NOT NULL, discount_pct INTEGER DEFAULT 0, discount_kind TEXT, total INTEGER NOT NULL,
  source TEXT DEFAULT 'checkout', status TEXT DEFAULT 'paid', is_seed INTEGER DEFAULT 0, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS tickets_user ON tickets(user_id);
CREATE TABLE IF NOT EXISTS referrals(
  id INTEGER PRIMARY KEY AUTOINCREMENT, referrer_id TEXT NOT NULL, referee_id TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'joined', festival_id TEXT, slot_id TEXT, ticket_id TEXT,
  coins INTEGER DEFAULT 0, multiplier INTEGER DEFAULT 1, track TEXT,
  is_seed INTEGER DEFAULT 0, created_at INTEGER NOT NULL, converted_at INTEGER);
CREATE INDEX IF NOT EXISTS referrals_referrer ON referrals(referrer_id);
CREATE TABLE IF NOT EXISTS posts(
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, platform TEXT, kind TEXT, url TEXT, caption TEXT, festival_id TEXT,
  status TEXT NOT NULL DEFAULT 'live', checks TEXT, posted_at INTEGER NOT NULL, verified_at INTEGER, removed_at INTEGER,
  is_seed INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS ledger(
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, festival_id TEXT NOT NULL, delta INTEGER NOT NULL,
  status TEXT NOT NULL, reason TEXT, ref TEXT, is_seed INTEGER DEFAULT 0, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS ledger_user ON ledger(user_id);
CREATE TABLE IF NOT EXISTS rewards(
  id TEXT PRIMARY KEY, festival_id TEXT, scope TEXT, pay_from TEXT, kind TEXT, track TEXT,
  ro TEXT, en TEXT, dro TEXT, den TEXT, base_cost INTEGER, cost INTEGER, amount INTEGER, pct INTEGER, cap INTEGER,
  category TEXT, segments TEXT, img TEXT, active INTEGER DEFAULT 1, note_ro TEXT, note_en TEXT, sort INTEGER);
CREATE TABLE IF NOT EXISTS redemptions(
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, reward_id TEXT, ro TEXT, en TEXT, cost INTEGER DEFAULT 0,
  festival_id TEXT, slot_id TEXT, voucher TEXT UNIQUE, status TEXT DEFAULT 'active', wristband_id TEXT,
  source TEXT, is_seed INTEGER DEFAULT 0, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS wristbands(
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, festival_id TEXT NOT NULL, balance INTEGER DEFAULT 0, created_at INTEGER,
  UNIQUE(user_id, festival_id));
CREATE TABLE IF NOT EXISTS wb_items(
  id INTEGER PRIMARY KEY AUTOINCREMENT, wristband_id TEXT NOT NULL, kind TEXT, ro TEXT, en TEXT,
  pct INTEGER, amount INTEGER, cap INTEGER, category TEXT, used_at INTEGER, redemption_id TEXT, created_at INTEGER);
CREATE TABLE IF NOT EXISTS pos_tx(
  id INTEGER PRIMARY KEY AUTOINCREMENT, wristband_id TEXT, vendor TEXT, category TEXT, amount INTEGER,
  discount INTEGER, charged INTEGER, item_id INTEGER, created_at INTEGER);
CREATE TABLE IF NOT EXISTS questions(id TEXT PRIMARY KEY, ro TEXT, en TEXT, options TEXT, active INTEGER DEFAULT 0, sort INTEGER, festival TEXT);
CREATE TABLE IF NOT EXISTS answers(
  user_id TEXT, question_id TEXT, option_id TEXT, is_seed INTEGER DEFAULT 0, created_at INTEGER, festival_id TEXT,
  PRIMARY KEY(user_id, question_id));
CREATE TABLE IF NOT EXISTS segments(
  id TEXT PRIMARY KEY, ro TEXT, en TEXT, affinity TEXT, prefers TEXT, spend INTEGER, impressions INTEGER,
  clicks INTEGER, joins INTEGER, purchases INTEGER, share INTEGER, channel TEXT, hook_ro TEXT, hook_en TEXT);
CREATE TABLE IF NOT EXISTS activity(
  id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT, user_id TEXT, ro TEXT, en TEXT, is_seed INTEGER DEFAULT 0, created_at INTEGER);
CREATE TABLE IF NOT EXISTS ai_runs(
  id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, model TEXT, source TEXT, output TEXT, ms INTEGER,
  applied_at INTEGER, created_at INTEGER);
CREATE TABLE IF NOT EXISTS boosts(
  festival_id TEXT, slot_id TEXT, multiplier INTEGER, ro TEXT, en TEXT, source TEXT, expires_at INTEGER,
  PRIMARY KEY(festival_id, slot_id));
`;
db.exec(SCHEMA);
// columns added after the first release: older databases get them on boot.
// MIGRATED.answers tells the seeder to rebuild the demo answers for the new questions.
const hasCol = (t, c) => db.prepare(`PRAGMA table_info(${t})`).all().some((x) => x.name === c);
export const MIGRATED = { answers: false };
if (!hasCol("questions", "festival")) db.exec("ALTER TABLE questions ADD COLUMN festival TEXT");
if (!hasCol("answers", "festival_id")) {
  db.exec("ALTER TABLE answers ADD COLUMN festival_id TEXT");
  MIGRATED.answers = true;
}

// Added for accounts on a device and AI chibi avatars (safe on existing databases).
db.exec(`
CREATE TABLE IF NOT EXISTS avatars(
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, festival_id TEXT, provider TEXT, model TEXT, status TEXT NOT NULL,
  ext_id TEXT, file TEXT, error TEXT, created_at INTEGER NOT NULL, started_at INTEGER, done_at INTEGER);
CREATE INDEX IF NOT EXISTS avatars_user ON avatars(user_id);
CREATE TABLE IF NOT EXISTS devices(device TEXT NOT NULL, user_id TEXT NOT NULL, last_at INTEGER, PRIMARY KEY(device, user_id));
`);
const userCols = new Set(db.prepare("PRAGMA table_info(users)").all().map((c) => c.name));
for (const [col, type] of [["avatar", "TEXT"], ["avatar_fest", "TEXT"], ["is_demo", "INTEGER DEFAULT 0"], ["consent_at", "INTEGER"], ["city", "TEXT"]])
  if (!userCols.has(col)) db.exec(`ALTER TABLE users ADD COLUMN ${col} ${type}`);

// AI Sales Radar, sales accelerators and the national league (growth.js).
db.exec(`
CREATE TABLE IF NOT EXISTS sales_log(
  id INTEGER PRIMARY KEY AUTOINCREMENT, festival_id TEXT, slot_id TEXT, qty INTEGER, source TEXT, accel_id TEXT, at INTEGER);
CREATE INDEX IF NOT EXISTS sales_log_at ON sales_log(at);
CREATE TABLE IF NOT EXISTS accelerators(
  id TEXT PRIMARY KEY, kind TEXT, festival_id TEXT, slot_id TEXT, status TEXT,
  title_ro TEXT, title_en TEXT, body_ro TEXT, body_en TEXT, hook_ro TEXT, hook_en TEXT, why_ro TEXT, why_en TEXT, reward_ro TEXT, reward_en TEXT,
  multiplier INTEGER DEFAULT 1, bonus INTEGER DEFAULT 0, goal INTEGER DEFAULT 1, xp INTEGER DEFAULT 0, max_claims INTEGER, claims INTEGER DEFAULT 0,
  budget_lei INTEGER, cost_lei REAL DEFAULT 0, contrib_lei REAL DEFAULT 0, base_vel REAL, pace0 REAL, extra INTEGER DEFAULT 0, attributed REAL DEFAULT 0,
  lift_est REAL, lift_obs REAL, roi REAL, tried INTEGER, source TEXT, model TEXT, note_ro TEXT, note_en TEXT, winner TEXT,
  starts_at INTEGER, ends_at INTEGER, ended_at INTEGER, is_seed INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS accel_entries(
  accel_id TEXT NOT NULL, user_id TEXT NOT NULL, status TEXT DEFAULT 'joined', progress INTEGER DEFAULT 0, created_at INTEGER, done_at INTEGER,
  PRIMARY KEY(accel_id, user_id));
CREATE TABLE IF NOT EXISTS ai_decisions(
  id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, accel_id TEXT, festival_id TEXT, slot_id TEXT, ro TEXT, en TEXT, created_at INTEGER);
CREATE TABLE IF NOT EXISTS league_bonus(id INTEGER PRIMARY KEY AUTOINCREMENT, city TEXT, xp INTEGER, ro TEXT, en TEXT, created_at INTEGER);
`);
// strategy: why an accelerator ended (target, weak, roi…), what it replaced, and the structured side of a decision
if (!hasCol("accelerators", "end_why")) db.exec("ALTER TABLE accelerators ADD COLUMN end_why TEXT");
if (!hasCol("accelerators", "origin")) db.exec("ALTER TABLE accelerators ADD COLUMN origin TEXT");
if (!hasCol("ai_decisions", "data")) db.exec("ALTER TABLE ai_decisions ADD COLUMN data TEXT");

const cache = new Map();
export const q = (sql) => {
  let s = cache.get(sql);
  if (!s) cache.set(sql, (s = db.prepare(sql)));
  return s;
};
export const one = (sql, ...a) => q(sql).get(...a);
export const all = (sql, ...a) => q(sql).all(...a);
export const run = (sql, ...a) => q(sql).run(...a);

let depth = 0;
export function tx(fn) {
  if (depth > 0) return fn();
  depth++;
  db.exec("BEGIN IMMEDIATE");
  try {
    const r = fn();
    db.exec("COMMIT");
    return r;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  } finally {
    depth--;
  }
}

export const getSetting = (k, d = null) => {
  const r = one("SELECT v FROM settings WHERE k=?", k);
  return r ? JSON.parse(r.v) : d;
};
export const setSetting = (k, v) =>
  run("INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", k, JSON.stringify(v));

export function wipe() {
  db.exec(`DELETE FROM users; DELETE FROM tickets; DELETE FROM referrals; DELETE FROM posts; DELETE FROM ledger;
    DELETE FROM rewards; DELETE FROM redemptions; DELETE FROM wristbands; DELETE FROM wb_items; DELETE FROM pos_tx;
    DELETE FROM questions; DELETE FROM answers; DELETE FROM segments; DELETE FROM activity; DELETE FROM ai_runs;
    DELETE FROM boosts; DELETE FROM slots; DELETE FROM avatars; DELETE FROM devices;
    DELETE FROM sales_log; DELETE FROM accelerators; DELETE FROM accel_entries; DELETE FROM ai_decisions; DELETE FROM league_bonus;
    DELETE FROM settings WHERE k NOT IN ('join_target', 'growth_autopilot');`);
}
