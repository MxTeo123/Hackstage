// Read models for the stage screen, the admin console and the AI snapshot.
import crypto from "node:crypto";
import { one, all } from "./db.js";
import { festivalsState, topBoosts, now, DAY, HOLD_MS, balances, display } from "./engine.js";
import { FESTIVAL_IDS, questionsFor } from "./catalog.js";

const ROOM = "u.is_seed=0"; // real people who scanned in the room
const seedFilter = (scope) => (scope === "room" ? `AND ${ROOM}` : "");

// festival: only the questions that app asks (in its order) and only the answers given in that app
export function pollResults(scope = "room", onlyActive = true, festival = null) {
  let qs = all(`SELECT * FROM questions ${onlyActive ? "WHERE active=1" : ""} ORDER BY sort`);
  if (festival) qs = questionsFor(qs, festival);
  return qs.map((q) => {
    const counts = {};
    const rows = festival
      ? all(`SELECT a.option_id o, COUNT(*) n FROM answers a JOIN users u ON u.id=a.user_id WHERE a.question_id=? AND a.festival_id=? ${seedFilter(scope)} GROUP BY a.option_id`, q.id, festival)
      : all(`SELECT a.option_id o, COUNT(*) n FROM answers a JOIN users u ON u.id=a.user_id WHERE a.question_id=? ${seedFilter(scope)} GROUP BY a.option_id`, q.id);
    for (const r of rows) counts[r.o] = r.n;
    const options = JSON.parse(q.options).map((o) => ({ ...o, n: counts[o.id] || 0 }));
    const total = options.reduce((a, o) => a + o.n, 0);
    return { id: q.id, ro: q.ro, en: q.en, festival: q.festival || null, active: q.active, total, options: options.map((o) => ({ ...o, share: total ? o.n / total : 0 })) };
  });
}

function graph(scope) {
  const rows = all(
    `SELECT r.referrer_id a, r.referee_id b, r.status, r.multiplier FROM referrals r JOIN users u ON u.id=r.referee_id
     WHERE r.status!='refunded' ${seedFilter(scope)} ORDER BY r.created_at DESC LIMIT 220`,
  );
  const ids = new Map();
  const nodes = [];
  const add = (id) => {
    if (ids.has(id)) return ids.get(id);
    const u = one("SELECT u.id, u.name, u.code, u.is_seed, u.avatar, EXISTS(SELECT 1 FROM tickets t WHERE t.user_id=u.id AND t.status='paid') holder, EXISTS(SELECT 1 FROM posts p WHERE p.user_id=u.id AND p.status IN ('live','verified')) poster FROM users u WHERE u.id=?", id);
    const i = nodes.length;
    ids.set(id, i);
    nodes.push({ i, k: crypto.createHash("sha1").update(String(id)).digest("hex").slice(0, 10), label: u ? u.name || u.code : "?", avatar: u?.avatar || null, kind: u?.holder ? "holder" : u?.poster ? "creator" : "friend", host: id === "host", room: u?.is_seed === 0 });
    return i;
  };
  const edges = rows.map((r) => ({ s: add(r.a), t: add(r.b), bought: r.status === "purchased", m: r.multiplier }));
  return { nodes, edges };
}

// the chibi wall on the stage: newest avatars first (room people only in "room" scope)
function wall(scope) {
  const rows = all(`SELECT u.name, u.code, u.avatar, u.avatar LIKE '/img/u/%' made, u.is_seed FROM users u WHERE u.avatar IS NOT NULL ${seedFilter(scope)} ORDER BY made DESC, u.created_at DESC LIMIT 40`);
  return { made: one("SELECT COUNT(*) n FROM avatars WHERE status='done'").n, people: rows.map((u) => ({ name: u.name || u.code, avatar: u.avatar, made: !!u.made, room: u.is_seed === 0 })) };
}

function counters(scope) {
  const f = seedFilter(scope);
  const tickets = one(`SELECT COUNT(*) n, COALESCE(SUM(t.total),0) rev FROM tickets t JOIN users u ON u.id=t.user_id WHERE t.status='paid' ${f}`);
  return {
    people: one(`SELECT COUNT(*) n FROM users u WHERE 1=1 ${f}`).n,
    scans: one(`SELECT COUNT(*) n FROM referrals r JOIN users u ON u.id=r.referee_id WHERE 1=1 ${f}`).n,
    voters: one(`SELECT COUNT(DISTINCT a.user_id) n FROM answers a JOIN users u ON u.id=a.user_id WHERE 1=1 ${f}`).n,
    tickets: tickets.n,
    revenue: tickets.rev,
    coins: one(`SELECT COALESCE(SUM(l.delta),0) n FROM ledger l WHERE l.delta>0 AND l.status!='void' ${scope === "room" ? "AND l.is_seed=0" : ""}`).n,
    posts: one(`SELECT COUNT(*) n FROM posts p JOIN users u ON u.id=p.user_id WHERE p.status IN ('live','verified') ${f}`).n,
  };
}

export function stageStats(scope = "room") {
  const f = seedFilter(scope);
  const feed = all(`SELECT a.id, a.type, a.ro, a.en, a.is_seed, a.created_at, u.avatar FROM activity a LEFT JOIN users u ON u.id=a.user_id ${scope === "room" ? "WHERE a.is_seed=0" : ""} ORDER BY a.id DESC LIMIT 14`);
  const fest = festivalsState();
  return {
    scope,
    counters: counters(scope),
    room: counters("room"),
    polls: pollResults(scope),
    // the live vote, split by the app people answered in
    pollsBy: Object.fromEntries(FESTIVAL_IDS.map((f) => [f, pollResults(scope, true, f)])),
    feed,
    boosts: topBoosts(fest).slice(0, 4),
    festivals: fest.map((x) => ({ id: x.id, name: x.name, color: x.color, avg_fill: x.avg_fill, slots: x.slots.map((s) => ({ id: s.id, ro: s.ro, en: s.en, fill: s.fill, sold: s.sold, capacity: s.capacity, multiplier: s.multiplier, source: s.boost_source })) })),
    graph: graph(scope),
    wall: wall(scope),
    lastAi: lastAiRun(),
    segments: segmentsState().map((x) => ({ id: x.id, ro: x.ro, en: x.en, share: x.share, channel: x.channel, hook_ro: x.hook_ro, hook_en: x.hook_en })),
    now: now(),
  };
}

export function lastAiRun() {
  const r = one("SELECT * FROM ai_runs WHERE kind='plan' ORDER BY id DESC LIMIT 1");
  return r ? { ...r, output: JSON.parse(r.output) } : null;
}

export function segmentsState() {
  const live = {};
  for (const r of all(`SELECT u.segment s, COUNT(*) joins, SUM(EXISTS(SELECT 1 FROM tickets t WHERE t.user_id=u.id AND t.status='paid')) buys FROM users u WHERE u.segment IS NOT NULL GROUP BY u.segment`)) live[r.s] = r;
  return all("SELECT * FROM segments").map((s) => {
    const l = live[s.id] || { joins: 0, buys: 0 };
    const purchases = s.purchases + l.buys;
    return { ...s, prefers: JSON.parse(s.prefers || "[]"), live_joins: l.joins, live_purchases: l.buys, total_joins: s.joins + l.joins, total_purchases: purchases, cpa: Math.round(s.spend / Math.max(1, purchases)), ctr: s.clicks / Math.max(1, s.impressions), cvr: purchases / Math.max(1, s.clicks) };
  });
}

export function overview() {
  const fest = festivalsState();
  const at = now();
  const sold = fest.reduce((a, f) => a + f.slots.reduce((b, s) => b + s.sold, 0), 0);
  const capacity = fest.reduce((a, f) => a + f.slots.reduce((b, s) => b + s.capacity, 0), 0);
  const revenue = fest.reduce((a, f) => a + f.slots.reduce((b, s) => b + s.sold * s.price, 0), 0);
  const ref = one("SELECT COUNT(*) joined, SUM(status='purchased') bought, SUM(status='refunded') refunded FROM referrals");
  const refRevenue = one("SELECT COALESCE(SUM(t.total),0) v FROM referrals r JOIN tickets t ON t.id=r.ticket_id WHERE r.status='purchased'").v;
  const customers = one("SELECT COUNT(DISTINCT user_id) n FROM tickets WHERE status='paid'").n;
  const referrers = one("SELECT COUNT(DISTINCT referrer_id) n FROM referrals WHERE status='purchased'").n;
  const users = one("SELECT COUNT(*) n FROM users").n;
  const answered = one("SELECT COUNT(DISTINCT r.referee_id) n FROM referrals r JOIN answers a ON a.user_id=r.referee_id").n;
  const posters = one("SELECT COUNT(DISTINCT user_id) n FROM posts WHERE status IN ('live','verified')").n;
  const verified = one("SELECT COUNT(DISTINCT user_id) n FROM posts WHERE status='verified'").n;
  const coins = one("SELECT COALESCE(SUM(CASE WHEN delta>0 AND status!='void' THEN delta END),0) issued, COALESCE(SUM(CASE WHEN delta>0 AND status='pending' THEN delta END),0) pending, COALESCE(-SUM(CASE WHEN delta<0 THEN delta END),0) spent FROM ledger");
  const tracks = one("SELECT SUM(track='creator') creator, SUM(track='holder') holder FROM referrals WHERE status='purchased'");

  // referral purchases per day, last 14 days, per festival
  const start = Math.floor(at / DAY) * DAY - 13 * DAY;
  const series = { bp: Array(14).fill(0), nibiru: Array(14).fill(0) };
  for (const r of all("SELECT festival_id f, converted_at c FROM referrals WHERE status='purchased' AND converted_at>=?", start)) {
    const i = Math.floor((r.c - start) / DAY);
    if (series[r.f] && i >= 0 && i < 14) series[r.f][i]++;
  }
  const days = Array.from({ length: 14 }, (_, i) => start + i * DAY);

  return {
    now: at,
    kpis: {
      sold, capacity, revenue, users, customers,
      referral_tickets: ref.bought || 0, referral_revenue: refRevenue, refunded: ref.refunded || 0,
      k_factor: customers ? (ref.bought || 0) / customers : 0,
      referrers, coins_issued: coins.issued, coins_pending: coins.pending, coins_spent: coins.spent,
      creator_conversions: tracks.creator || 0, holder_conversions: tracks.holder || 0,
    },
    funnel: [
      { id: "scan", ro: "Au scanat / intrat cu cod", en: "Scanned / joined via code", n: ref.joined || 0 },
      { id: "answer", ro: "Au răspuns la întrebări", en: "Answered the questions", n: answered },
      { id: "buy", ro: "Au cumpărat", en: "Bought a ticket", n: ref.bought || 0 },
    ],
    creators: [
      { id: "crew", ro: "Membri crew", en: "Crew members", n: users },
      { id: "posted", ro: "Au postat cu codul", en: "Posted with their code", n: posters },
      { id: "verified", ro: "Postare live 7 zile", en: "Post live for 7 days", n: verified },
    ],
    series: { days, bp: series.bp, nibiru: series.nibiru },
    festivals: fest,
    boosts: topBoosts(fest),
    segments: segmentsState(),
    lastAi: lastAiRun(),
    feed: all("SELECT id, type, ro, en, is_seed, created_at FROM activity ORDER BY id DESC LIMIT 25"),
  };
}

export function usersList() {
  return all(
    `SELECT u.*, (SELECT name FROM users x WHERE x.id=u.referred_by) ref_name, (SELECT code FROM users x WHERE x.id=u.referred_by) ref_code,
      (SELECT COUNT(*) FROM referrals r WHERE r.referrer_id=u.id) invited,
      (SELECT COUNT(*) FROM referrals r WHERE r.referrer_id=u.id AND r.status='purchased') converted,
      (SELECT COUNT(*) FROM tickets t WHERE t.user_id=u.id AND t.status='paid') tickets,
      (SELECT status FROM posts p WHERE p.user_id=u.id ORDER BY posted_at DESC LIMIT 1) post_status
     FROM users u ORDER BY (u.id='host') DESC, (u.is_seed=0) DESC, u.created_at DESC LIMIT 400`,
  ).map((u) => {
    const b = balances(u.id);
    return { id: u.id, code: u.code, name: u.name, avatar: u.avatar, is_demo: !!u.is_demo, segment: u.segment, taste: u.taste, is_seed: u.is_seed, created_at: u.created_at, ref_name: u.ref_name || u.ref_code, invited: u.invited, converted: u.converted, tickets: u.tickets, track: u.tickets ? "holder" : "creator", post_status: u.post_status, social: u.social_handle ? `${u.social_platform}:@${u.social_handle}` : null, available: b.available.total, pending: b.pending.total };
  });
}

export function postsList() {
  return all("SELECT p.*, u.name, u.code, u.social_handle FROM posts p JOIN users u ON u.id=p.user_id ORDER BY p.posted_at DESC LIMIT 200").map((p) => ({
    ...p, checks: JSON.parse(p.checks || "{}"), unlock_at: p.posted_at + HOLD_MS,
    pending_coins: one("SELECT COALESCE(SUM(delta),0) n FROM ledger WHERE user_id=? AND status='pending'", p.user_id).n,
  }));
}

export function wristbandsList() {
  return all("SELECT w.*, u.name, u.code FROM wristbands w JOIN users u ON u.id=w.user_id ORDER BY (u.is_seed=0) DESC, (SELECT COUNT(*) FROM wb_items i WHERE i.wristband_id=w.id AND i.used_at IS NULL) DESC, w.created_at DESC LIMIT 200").map((w) => ({
    ...w, items: all("SELECT * FROM wb_items WHERE wristband_id=? ORDER BY created_at DESC", w.id),
  }));
}

export function ticketsList() {
  return all("SELECT t.*, u.name, u.code, (SELECT referrer_id FROM referrals r WHERE r.ticket_id=t.id) via FROM tickets t JOIN users u ON u.id=t.user_id ORDER BY t.created_at DESC LIMIT 150").map((t) => ({ ...t, via: t.via ? display(one("SELECT * FROM users WHERE id=?", t.via)) : null }));
}

// Compact snapshot sent to the AI engine.
export function aiSnapshot() {
  const fest = festivalsState();
  const red = {};
  for (const r of all("SELECT reward_id, COUNT(*) n FROM redemptions WHERE source='shop' GROUP BY reward_id")) red[r.reward_id] = r.n;
  const o = overview();
  return {
    today: new Date(now()).toISOString().slice(0, 10),
    rules: { coins_per_friend: "1 coin × slot multiplier", creator_tiers: "1 friend 5%, 2 friends 7%, 3 friends 10% (unlocked after post live 7 days)", holder_next_step: "1 merch -15%, 2 food 30 lei on wristband, 3 fast lane" },
    festivals: fest.map((f) => ({
      id: f.id, name: f.name, avg_fill: +f.avg_fill.toFixed(3),
      slots: f.slots.map((s) => ({ id: s.id, label: s.en, capacity: s.capacity, sold: s.sold, fill: +s.fill.toFixed(3), price_lei: s.price, revenue_gap_lei: s.revenue_gap, current_multiplier: s.multiplier, boost_source: s.boost_source })),
    })),
    rewards: all("SELECT id, festival_id, scope, pay_from, kind, track, en, base_cost, cost FROM rewards WHERE active=1").map((r) => ({ ...r, redemptions: red[r.id] || 0 })),
    segments: segmentsState().map((s) => ({ id: s.id, name: s.en, affinity: s.affinity, prefers: s.prefers, spend_lei: s.spend, impressions: s.impressions, clicks: s.clicks, purchases: s.total_purchases, cpa_lei: s.cpa, live_joins: s.live_joins, live_purchases: s.live_purchases, current_share: s.share })),
    referral: { ...o.kpis, funnel: o.funnel.map((x) => ({ step: x.en, n: x.n })), creators: o.creators.map((x) => ({ step: x.en, n: x.n })) },
    poll: pollResults("all", false).map((q) => ({ id: q.id, question: q.en, results: q.options.map((x) => ({ option: x.en, votes: x.n })) })),
  };
}
