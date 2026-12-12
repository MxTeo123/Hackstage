// Apply / clear AI plans: boosts per slot, shop costs, ad budget split.
import { one, all, run, tx } from "./db.js";
import { now, DAY, emit, activity, AppError } from "./engine.js";
import { generatePlan } from "./ai.js";
import { aiSnapshot } from "./stats.js";

export async function runPlan() {
  const snapshot = aiSnapshot();
  const r = await generatePlan(snapshot);
  const at = now();
  const info = run("INSERT INTO ai_runs(kind,model,source,output,ms,created_at) VALUES(?,?,?,?,?,?)", "plan", r.model, r.source, JSON.stringify(r.plan), r.ms, at);
  emit("ai");
  return { id: Number(info.lastInsertRowid), ...r, created_at: at };
}

export function applyPlan(runId) {
  const row = one("SELECT * FROM ai_runs WHERE id=?", runId);
  if (!row) throw new AppError("not_found", 404);
  const plan = JSON.parse(row.output);
  const at = now();
  tx(() => {
    run("DELETE FROM boosts WHERE source='ai'");
    // Slots the AI did not boost fall back to the rule engine. Explicit 1× entries pin a slot to no boost.
    for (const b of plan.boosts || [])
      run("INSERT OR REPLACE INTO boosts(festival_id,slot_id,multiplier,ro,en,source,expires_at) VALUES(?,?,?,?,?,?,?)", b.festival_id, b.slot_id, b.multiplier, b.why_ro, b.why_en, "ai", at + 3 * DAY);
    run("UPDATE rewards SET cost=base_cost, note_ro=NULL, note_en=NULL");
    for (const s of plan.shop || []) run("UPDATE rewards SET cost=?, note_ro=?, note_en=? WHERE id=?", s.cost, s.why_ro, s.why_en, s.reward_id);
    for (const a of plan.ads || []) run("UPDATE segments SET share=?, channel=?, hook_ro=?, hook_en=? WHERE id=?", a.share, a.channel, a.hook_ro, a.hook_en, a.segment_id);
    run("UPDATE ai_runs SET applied_at=? WHERE id=?", at, runId);
  });
  activity("ai", null, `AI Engine a aplicat planul: ${plan.headline_ro}`, `AI Engine applied the plan: ${plan.headline_en}`, 0, at);
  emit("rewards");
  return { ok: true, applied_at: at };
}

export function clearAi() {
  tx(() => {
    run("DELETE FROM boosts WHERE source='ai'");
    run("UPDATE rewards SET cost=base_cost, note_ro=NULL, note_en=NULL");
  });
  activity("ai", null, "Boost-urile AI au fost oprite, revin regulile automate", "AI boosts cleared, back to automatic rules", 0);
  emit("rewards");
  return { ok: true };
}

export function setRewardCost(id, { cost, active }) {
  const r = one("SELECT * FROM rewards WHERE id=?", id);
  if (!r) throw new AppError("not_found", 404);
  if (cost !== undefined) run("UPDATE rewards SET cost=?, note_ro=?, note_en=? WHERE id=?", Math.max(1, Math.min(20, Math.round(+cost) || r.cost)), "Setat manual de echipă", "Set manually by the team", id);
  if (active !== undefined) run("UPDATE rewards SET active=? WHERE id=?", active ? 1 : 0, id);
  emit("rewards");
  return one("SELECT * FROM rewards WHERE id=?", id);
}

export function setSlotSold(festival_id, slot_id, delta) {
  const s = one("SELECT * FROM slots WHERE festival_id=? AND id=?", festival_id, slot_id);
  if (!s) throw new AppError("not_found", 404);
  const v = Math.max(0, Math.min(s.capacity, s.base_sold + Math.round(+delta || 0)));
  run("UPDATE slots SET base_sold=? WHERE festival_id=? AND id=?", v, festival_id, slot_id);
  emit("market");
  return { ...s, base_sold: v };
}

export function setQuestion(id, active) {
  run("UPDATE questions SET active=? WHERE id=?", active ? 1 : 0, id);
  emit("questions");
  return all("SELECT id, active FROM questions");
}
export function randomQuestions() {
  // one shared question plus one for each app, so both apps keep asking two questions
  const qs = all("SELECT id, festival FROM questions");
  const one1 = (f) => qs.filter((q) => (q.festival || null) === f).map((q) => q.id).sort(() => Math.random() - 0.5)[0];
  const ids = [one1(null), one1("bp"), one1("nibiru")].filter(Boolean);
  run("UPDATE questions SET active=0");
  for (const id of ids) run("UPDATE questions SET active=1 WHERE id=?", id);
  emit("questions");
  return ids;
}
