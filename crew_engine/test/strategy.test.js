// The AI's strategy: it steps out at 110% of the needed pace and moves the budget on, swaps a mechanic that doesn't catch
// on (keeping the event), and after a second failure rests the event and moves the budget elsewhere.
// Runs the engine in-process on a temporary database, so the test can set up sales and results exactly.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), "crew-strategy-"));
Object.assign(process.env, { DB_FILE: path.join(DIR, "s.sqlite"), AVATAR_DIR: path.join(DIR, "avatars"), AVATAR_PROVIDER: "mock", AI_DISABLED: "1" });
const { seedAll } = await import("../server/seed.js");
const { loadClock, now } = await import("../server/engine.js");
const { run } = await import("../server/db.js");
const g = await import("../server/growth.js");

const H = 3600e3;
const same = (r) => (x) => x.festival_id === r.festival_id && x.slot_id === r.slot_id;
const stopAll = () => g.growthState().accelerators.filter((a) => a.status === "live").forEach((a) => g.stopAccel(a.id));
// an accelerator that has run 25 h and brought nothing, against a high estimate
const flop = (id) => run("UPDATE accelerators SET starts_at=starts_at-?, ends_at=ends_at-?, extra=0, attributed=0, lift_est=1 WHERE id=?", 25 * H, 25 * H, id);

before(() => {
  seedAll({ force: true });
  loadClock();
  g.setAutopilot(true);
});
after(() => fs.rmSync(DIR, { recursive: true, force: true }));

test("the seeded history shows every strategy move", () => {
  const st = g.growthState();
  const types = new Set(st.strategy.map((x) => x.data.type));
  for (const t of ["target", "swap", "move"]) assert.ok(types.has(t), t);
  const mv = st.strategy.find((x) => x.data.type === "move");
  assert.equal(mv.data.from.s, "rock");
  assert.equal(mv.data.to.s, "retro");
  assert.deepEqual(mv.data.failed, ["ugc", "battle"]);
  assert.ok(mv.ro.includes("pauză 48h") && mv.en.includes("rests 48h"));
  const hit = st.strategy.find((x) => x.data.type === "target");
  assert.ok(hit.data.pace >= 1.1);
  assert.ok(st.accelerators.some((a) => a.origin?.type === "swap" && a.origin.kind === "battle"));
  assert.equal(st.rules.target_pace, 1.1);
  for (const r of st.radar) if (r.pace !== null) assert.equal(r.status === "hot", r.pace >= 1.1, `${r.name_en} ${r.pace}`);
});

test("at 110% of its pace a category's offer stops and the budget moves to another category", () => {
  stopAll();
  const row = g.radar().find((r) => r.status === "cold" && !r.accel && !r.parked_until);
  const a = g.launchOn(row.festival_id, row.slot_id, "flash");
  // a wave of sales in the last hour: the 72 h pace jumps past 110% of what the category needs
  run("INSERT INTO sales_log(festival_id,slot_id,qty,source,at) VALUES(?,?,?,?,?)", row.festival_id, row.slot_id, Math.ceil(row.need * 4) + 5, "organic", now() - H);
  const t0 = now();
  g.step(1);
  const st = g.growthState();
  const ended = st.accelerators.find((x) => x.id === a.id);
  assert.equal(ended.status, "done");
  assert.equal(ended.end_why, "target");
  assert.match(ended.note_en, /^Target met/);
  assert.equal(st.radar.find(same(row)).status, "hot");
  const move = st.strategy.find((x) => x.data.type === "target" && x.data.from.s === row.slot_id && x.created_at > t0);
  assert.ok(move, "the target decision is logged");
  assert.ok(move.data.to, "with room left, the budget goes straight to another category");
  assert.ok(!(move.data.to.f === row.festival_id && move.data.to.s === row.slot_id));
  const next = st.accelerators.find((x) => x.status === "live" && x.origin?.type === "target" && x.origin.s === row.slot_id);
  assert.equal(next.slot_id, move.data.to.s);
  // nobody pushes a category that is already on target
  assert.throws(() => g.launchOn(row.festival_id, row.slot_id), { message: "on_target" });
});

let first;
test("a mechanic that doesn't catch on is swapped for another one on the same event", () => {
  stopAll();
  const row = g.radar().find((r) => (r.status === "cold" || r.status === "slow") && !r.accel && !r.parked_until && g.failedKinds(r.festival_id, r.slot_id).length === 0);
  const a = g.launchOn(row.festival_id, row.slot_id, "battle");
  flop(a.id);
  const t0 = now();
  g.step(1);
  const st = g.growthState();
  const ended = st.accelerators.find((x) => x.id === a.id);
  assert.equal(ended.status, "stopped");
  assert.equal(ended.end_why, "weak");
  assert.match(ended.note_en, /^Not catching on/);
  const next = st.accelerators.find((x) => x.status === "live" && same(row)(x));
  assert.ok(next, "the event keeps an offer");
  assert.notEqual(next.kind, "battle", "with another mechanic");
  assert.equal(next.origin.type, "swap");
  assert.equal(next.origin.kind, "battle");
  const sw = st.strategy.find((x) => x.data.type === "swap" && x.data.to?.s === row.slot_id && x.created_at > t0);
  assert.ok(sw.en.includes("Keeping the event"));
  first = { row, kinds: ["battle", next.kind], id: next.id };
});

test("when the second mechanic fails too, the event rests 48 h and the budget moves on", () => {
  const { row, kinds, id } = first;
  for (const a of g.growthState().accelerators) if (a.status === "live" && a.id !== id) g.stopAccel(a.id);
  flop(id);
  const t0 = now();
  g.step(1);
  const st = g.growthState();
  assert.equal(st.accelerators.find((x) => x.id === id).end_why, "weak");
  const r = st.radar.find(same(row));
  assert.ok(r.parked_until > st.now, "the event rests");
  assert.equal(r.accel, null);
  const mv = st.strategy.find((x) => x.data.type === "move" && x.data.from.s === row.slot_id && x.created_at > t0);
  assert.deepEqual([...mv.data.failed].sort(), [...kinds].sort());
  if (mv.data.to) assert.ok(!(mv.data.to.f === row.festival_id && mv.data.to.s === row.slot_id), "somewhere else");
  // while it rests, neither the scan nor the simulated market goes back to it
  g.scan();
  g.step(2);
  assert.equal(g.radar().find(same(row)).accel, null);
  // the team can still decide otherwise
  assert.equal(g.launchOn(row.festival_id, row.slot_id).festival_id, row.festival_id);
});

test("budgets stay hard caps through a long run of strategy moves", () => {
  for (let i = 0; i < 4; i++) g.step(10);
  const st = g.growthState();
  for (const a of st.accelerators) assert.ok(a.cost_lei <= a.budget_lei, `${a.id}: ${a.cost_lei} / ${a.budget_lei}`);
  assert.ok(st.accelerators.filter((a) => a.status === "live").length <= st.rules.max_live);
  for (const x of st.strategy) assert.ok(x.ro && x.en && x.data.from?.name_ro, `decision ${x.id} reads in both languages`);
});
