// AI Sales Radar · sales accelerators · national crew league.
//
// Radar: for every category (a Beach, Please! day, a Nibiru festival) it compares the sales pace of the last 72 h with
// the pace the category needs to reach 90% of capacity by its date, in tickets and in lei per day.
// Accelerators: where money is not coming in, the engine launches an offer or a challenge for the crew:
//   flash  · Flash Crew 4×: every friend who buys that category earns 4× coins (a real boost on the slot)
//   ugc    · UGC challenge: post about the category with your code, earn coins (unlocked when the post is verified)
//   quest  · Crew Quest: bring 3 friends to the category, get Fast Lane + coins
//   battle · City battle: the city that brings the most people wins a crew drop (national league XP)
// Which kind runs where is chosen by a Thompson-sampling bandit. It starts from a neutral prior; every finished
// accelerator tells it how much that kind lifted sales at that festival. OpenAI writes the offer text and the
// explanation; every number comes from these rules.
// Strategy: the AI steps in under 90% of the needed pace and steps out at 110% (target met: the offer stops and the
// budget moves to the next category). An offer that doesn't catch on within 24 h (or loses money) is swapped for another
// mechanic on the same event; when a second mechanic fails there too, the event rests 48 h and the budget moves on.
// The market (organic sales, how the crowd reacts) is simulated for the demo: one step = 6 hours of demo time.
import { one, all, run, tx, getSetting, setSetting } from "./db.js";
import { FESTIVALS, CITIES, POST_HOLD_DAYS, cityById, festivalById } from "./catalog.js";
import {
  now, DAY, emit, activity, AppError, festivalsState, getUser, display, newId, randCode, createUser, checkout, submitPost,
  runVerifier, shiftClock, profileHooks,
} from "./engine.js";
import { aiEnabled, writeOffer } from "./ai.js";
import { galleryPick } from "./avatar.js";

const HOUR = 3600e3;
export const TICK_H = 6;
const TARGET = 0.9; // a category is on track when it sells fast enough to reach 90% of capacity by its date
const WINDOW_H = 72; // the pace is read over the last 72 h
const COIN_LEI = 12; // what one Crew Coin costs the organizer (empty seats, vouchers at its own vendors)
const ON_SITE_LEI = 30; // margin on what one more fan spends on site
const MARGIN = 0.4; // share of the ticket price that is contribution
const BASE_SHARE = 0.4; // fans who would have bought anyway but use a code during an accelerator: paid for, not extra
const MAX_LIVE = 4; // at most this many accelerators at once
const COOLDOWN_H = 12; // a category rests this long after an accelerator ends
const BUDGET_SHARE = 0.5; // an accelerator may spend at most this share of the contribution it is expected to bring
const STOP_AFTER_H = 24; // after this long, an accelerator that loses money (or doesn't catch on) is stopped
const LAUNCH_BELOW = 0.9; // the AI steps in under 90% of the needed pace (cold or slow)…
export const TARGET_PACE = 1.1; // …and steps out at 110%: target met, the budget moves on
const WEAK_SHARE = 0.45; // after 24 h, lifting sales by less than 45% of the estimate = not catching on
const FAIL_WINDOW_H = 120; // two mechanics that don't catch on at the same event within 5 days…
const PARK_H = 48; // …and the event rests 48 h while the budget goes elsewhere
const SIM_MS = Number(process.env.GROWTH_TICK_MS) || 3500;
const SIM_STEPS = 40;

export const KINDS = {
  // the rule engine already gives a cold day 2–3×: Flash goes above it
  flash: { hours: 48, mult: 4, goal: 1, bonus: 0, xp: 100, claims: 60, cps: 4 * COIN_LEI, fixed: 0, ro: "Flash Crew 4×", en: "Flash Crew 4×" },
  ugc: { hours: 72, mult: 1, goal: 1, bonus: 2, xp: 120, claims: 40, cps: COIN_LEI + 8, fixed: 0, ro: "Provocare UGC", en: "UGC challenge" },
  quest: { hours: 72, mult: 1, goal: 3, bonus: 3, xp: 200, claims: 25, cps: COIN_LEI + 10, fixed: 0, ro: "Crew Quest", en: "Crew Quest" },
  battle: { hours: 72, mult: 1, goal: 1, bonus: 2, xp: 150, claims: 200, cps: COIN_LEI, fixed: 450, ro: "Bătălia orașelor", en: "City battle" },
};
const PRIOR = { lift: 0.5, sd: 0.35, k: 1 };

// ---------- the simulated market (hidden from the bandit: it has to learn this) ----------
const ORGANIC = { "bp:d1": 70, "bp:d2": 42, "bp:d3": 75, "bp:d4": 48, "bp:d5": 80, "nibiru:galaxia": 14, "nibiru:nebula": 11, "nibiru:rock": 5, "nibiru:kpop": 12, "nibiru:stardust": 9, "nibiru:retro": 8 };
const TRUE_LIFT = { flash: { bp: 0.7, nibiru: 0.55 }, ugc: { bp: 0.85, nibiru: 0.35 }, quest: { bp: 0.4, nibiru: 0.9 }, battle: { bp: 0.1, nibiru: 0.45 } };
const FIT = { kpop: { quest: 1.2 }, rock: { quest: 1.15, ugc: 0.8 }, nebula: { ugc: 1.4 }, stardust: { ugc: 1.2 } };
// the same mechanic pushed again on the same event works about half as well each time (the crowd has seen it)
const FATIGUE = 0.5;
const FATIGUE_DAYS = 10;

// ---------- helpers ----------
const key = (f, s) => f + ":" + s;
const START = {};
const SLOT = {};
for (const f of FESTIVALS)
  for (const s of f.slots) {
    START[key(f.id, s.id)] = Date.parse(s.start + "T00:00:00Z");
    SLOT[key(f.id, s.id)] = { ...s, festival_id: f.id, festival: f.name, tag: f.tag };
  }
const r1 = (x) => Math.round(x * 10) / 10;
const pc = (x) => Math.round(x * 100) + "%";
const lei = (n, lang) => Math.round(n).toLocaleString(lang === "en" ? "en-GB" : "ro-RO") + " lei";
const dayTxt = (ms, lang) => new Date(ms).toLocaleDateString(lang === "en" ? "en-GB" : "ro-RO", { day: "numeric", month: "short", timeZone: "UTC" });
const contribPer = (price) => MARGIN * price + ON_SITE_LEI;
const sround = (x) => Math.floor(x) + (Math.random() < x - Math.floor(x) ? 1 : 0); // keeps small categories moving
function gauss() {
  let u = 0;
  let v = 0;
  while (!u) u = Math.random();
  while (!v) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
const pickW = (entries, rnd = Math.random) => {
  const tot = entries.reduce((a, [, w]) => a + w, 0);
  let x = rnd() * tot;
  for (const [v, w] of entries) if ((x -= w) <= 0) return v;
  return entries[entries.length - 1][0];
};
export const pickCity = (rnd = Math.random) => pickW(CITIES.map((c) => [c.id, c.w]), rnd);
// a category's short name: "Beach, Please! Ziua 2", "Rock Days"
export const slotName = (festival_id, slot_id, lang = "ro") => {
  const s = SLOT[key(festival_id, slot_id)];
  if (!s) return slot_id;
  return festival_id === "bp" ? `${s.festival} ${s[lang]}` : s[lang].split(" · ")[0];
};
const autopilot = () => getSetting("growth_autopilot", true) !== false;
const state = { sim: false, steps: 0, timer: null };

function decide(kind, a, ro, en, at = now(), data = null) {
  run(
    "INSERT INTO ai_decisions(kind,accel_id,festival_id,slot_id,ro,en,created_at,data) VALUES(?,?,?,?,?,?,?,?)",
    kind, a?.id || null, a?.festival_id || null, a?.slot_id || null, ro, en, at, data ? JSON.stringify(data) : null,
  );
}
const liveCount = () => one("SELECT COUNT(*) n FROM accelerators WHERE status='live'").n;

// ---------- strategy memory: which mechanics did not catch on where, and which events rest ----------
const FAILED = "end_why IN ('weak','roi')";
export const failedKinds = (festival_id, slot_id, at = now()) =>
  [...new Set(all(`SELECT kind FROM accelerators WHERE festival_id=? AND slot_id=? AND ${FAILED} AND ended_at>? ORDER BY ended_at`, festival_id, slot_id, at - FAIL_WINDOW_H * HOUR).map((r) => r.kind))];
// an event where two mechanics failed within 5 days rests 48 h after the last one
export function parkedSlots(at = now()) {
  const out = new Map();
  for (const r of all(`SELECT festival_id f, slot_id s, COUNT(*) n, MAX(ended_at) t FROM accelerators WHERE ${FAILED} AND ended_at>? GROUP BY festival_id, slot_id`, at - FAIL_WINDOW_H * HOUR))
    if (r.n >= 2 && r.t + PARK_H * HOUR > at) out.set(key(r.f, r.s), r.t + PARK_H * HOUR);
  return out;
}

// ---------- radar ----------
function salesSince(since, at) {
  const v = {};
  for (const r of all("SELECT festival_id f, slot_id s, SUM(qty) n FROM sales_log WHERE at>? AND at<=? GROUP BY festival_id, slot_id", since, at)) v[key(r.f, r.s)] = r.n;
  for (const r of all("SELECT festival_id f, slot_id s, SUM(qty) n FROM tickets WHERE status='paid' AND created_at>? AND created_at<=? GROUP BY festival_id, slot_id", since, at))
    v[key(r.f, r.s)] = (v[key(r.f, r.s)] || 0) + r.n;
  return v;
}
// tickets per 12 h over the last 4 days, oldest first (the radar's sparkline)
function trends(at) {
  const B = 8;
  const W = 12 * HOUR;
  const since = at - B * W;
  const out = {};
  const add = (k, t, n) => {
    const i = Math.floor((t - since) / W);
    if (i >= 0 && i < B) (out[k] ||= Array(B).fill(0))[i] += n;
  };
  for (const r of all("SELECT festival_id f, slot_id s, qty n, at t FROM sales_log WHERE at>? AND at<=?", since, at)) add(key(r.f, r.s), r.t, r.n);
  for (const r of all("SELECT festival_id f, slot_id s, qty n, created_at t FROM tickets WHERE status='paid' AND created_at>? AND created_at<=?", since, at)) add(key(r.f, r.s), r.t, r.n);
  return out;
}

export function radar(at = now()) {
  const sold = salesSince(at - WINDOW_H * HOUR, at);
  const tr = trends(at);
  const live = Object.fromEntries(all("SELECT * FROM accelerators WHERE status='live'").map((a) => [key(a.festival_id, a.slot_id), a]));
  const parked = parkedSlots(at);
  const rows = [];
  for (const f of festivalsState())
    for (const s of f.slots) {
      const k = key(f.id, s.id);
      const days = Math.max(1, (START[k] - at) / DAY);
      const target = Math.round(TARGET * s.capacity);
      const need = Math.max(0, (target - s.sold) / days);
      const vel = (sold[k] || 0) / (WINDOW_H / 24);
      const pace = need > 0 ? vel / need : null;
      // cold and slow: the AI steps in · ok: it keeps pushing · hot (110%+): target met, it steps out
      const status = pace === null ? "full" : pace < 0.6 ? "cold" : pace < LAUNCH_BELOW ? "slow" : pace < TARGET_PACE ? "ok" : "hot";
      const a = live[k];
      rows.push({
        festival_id: f.id, festival: f.name, slot_id: s.id, ro: s.ro, en: s.en, name_ro: slotName(f.id, s.id, "ro"), name_en: slotName(f.id, s.id, "en"),
        img: s.img, price: s.price, capacity: s.capacity, sold: s.sold, fill: s.fill, target, start: START[k], days_left: Math.round(days),
        vel: r1(vel), need: r1(need), pace: pace === null ? null : Math.round(Math.min(pace, 3) * 100) / 100, status,
        rev_day: Math.round(vel * s.price), need_rev: Math.round(need * s.price), gap_day: Math.round(Math.max(0, need - vel) * s.price),
        heat: pace === null ? 0 : Math.round(Math.max(0, Math.min(1, 1 - pace)) * 100), multiplier: s.multiplier,
        trend: tr[k] || Array(8).fill(0),
        accel: a ? { id: a.id, kind: a.kind, title_ro: a.title_ro, title_en: a.title_en, ends_at: a.ends_at } : null,
        parked_until: parked.get(k) || null,
      });
    }
  return rows.sort((a, b) => (a.pace ?? 99) - (b.pace ?? 99));
}

// ---------- what the engine has learned (bandit posterior per kind × festival) ----------
export function learned() {
  const rows = all("SELECT kind, festival_id, COUNT(*) n, SUM(lift_obs) s, AVG(roi) roi FROM accelerators WHERE status IN ('done','stopped') AND lift_obs IS NOT NULL GROUP BY kind, festival_id");
  const out = [];
  for (const kind of Object.keys(KINDS))
    for (const f of FESTIVALS) {
      const r = rows.find((x) => x.kind === kind && x.festival_id === f.id) || { n: 0, s: 0, roi: null };
      out.push({ kind, festival_id: f.id, n: r.n, lift: (PRIOR.lift * PRIOR.k + r.s) / (PRIOR.k + r.n), sd: PRIOR.sd / Math.sqrt(1 + r.n), roi: r.roi });
    }
  return out;
}
function netPerDay(kind, lift, row) {
  const k = KINDS[kind];
  const base = Math.max(row.vel, 1);
  const extra = Math.max(0, lift) * base;
  return extra * contribPer(row.price) - (extra + BASE_SHARE * base) * k.cps - k.fixed / (k.hours / 24);
}
// Thompson sampling: draw a lift from each kind's posterior, keep the kind whose draw earns the most per day
// (avoid: mechanics that did not catch on at this event lately)
export function pickKind(row, rnd = gauss, avoid = []) {
  const options = learned()
    .filter((x) => x.festival_id === row.festival_id && !avoid.includes(x.kind))
    .map((x) => {
      const draw = x.lift + x.sd * rnd();
      return { kind: x.kind, n: x.n, mean: x.lift, draw, net: netPerDay(x.kind, draw, row), exp: netPerDay(x.kind, x.lift, row) };
    })
    .sort((a, b) => b.net - a.net);
  return options.length ? { ...options[0], options } : null;
}

// ---------- the offer text (rules; OpenAI rewrites it when available) ----------
function rulesCopy(kind, row, k) {
  const n = { ro: slotName(row.festival_id, row.slot_id, "ro"), en: slotName(row.festival_id, row.slot_id, "en") };
  const tag = SLOT[key(row.festival_id, row.slot_id)]?.tag || "";
  const h = k.hours;
  const C = {
    flash: {
      title_ro: `Flash Crew ${k.mult}× · ${n.ro}`, title_en: `Flash Crew ${k.mult}× · ${n.en}`,
      body_ro: `${h} de ore: fiecare prieten care ia bilet la ${n.ro} îți aduce ${k.mult}× Crew Coins. Și biletul la ${n.ro} costă mai puțini coins în Shop.`,
      body_en: `${h} hours: every friend who buys ${n.en} earns you ${k.mult}× Crew Coins. ${n.en} also costs fewer coins in the Shop.`,
      hook_ro: `${n.ro} are nevoie de gașca ta: ${k.mult}× coins, ${h}h`, hook_en: `${n.en} needs your crew: ${k.mult}× coins for ${h}h`,
      reward_ro: `${k.mult}× coins pentru fiecare prieten`, reward_en: `${k.mult}× coins per friend`,
    },
    ugc: {
      title_ro: `Provocare UGC · ${n.ro}`, title_en: `UGC challenge · ${n.en}`,
      body_ro: `Postează un story sau un reel despre ${n.ro} cu codul tău și ${tag}. Primești +${k.bonus} coins după validare, iar orașul tău ia ${k.xp} XP.`,
      body_en: `Post a story or reel about ${n.en} with your code and ${tag}. You get +${k.bonus} coins once it's verified, and your city gets ${k.xp} XP.`,
      hook_ro: `Filmează ${n.ro}: +${k.bonus} coins pentru postarea ta`, hook_en: `Film ${n.en}: +${k.bonus} coins for your post`,
      reward_ro: `+${k.bonus} coins + ${k.xp} XP`, reward_en: `+${k.bonus} coins + ${k.xp} XP`,
    },
    quest: {
      title_ro: `Crew Quest · ${n.ro}`, title_en: `Crew Quest · ${n.en}`,
      body_ro: `Adu ${k.goal} prieteni care iau bilet la ${n.ro} în ${h} de ore: primești Fast Lane și +${k.bonus} coins, ei au −5% la bilet.`,
      body_en: `Bring ${k.goal} friends who buy ${n.en} within ${h} hours: you get Fast Lane and +${k.bonus} coins, they get 5% off.`,
      hook_ro: `${k.goal} prieteni la ${n.ro} = Fast Lane pentru tine`, hook_en: `${k.goal} friends at ${n.en} = Fast Lane for you`,
      reward_ro: `Fast Lane + ${k.bonus} coins`, reward_en: `Fast Lane + ${k.bonus} coins`,
    },
    battle: {
      title_ro: `Bătălia orașelor · ${n.ro}`, title_en: `City battle · ${n.en}`,
      body_ro: `${h} de ore: orașul care aduce cei mai mulți oameni la ${n.ro} câștigă un crew drop și +${k.bonus} coins pentru cei care au intrat în luptă. XP dublu pe ${n.ro}.`,
      body_en: `${h} hours: the city that brings the most people to ${n.en} wins a crew drop and +${k.bonus} coins for everyone there who joined. Double XP on ${n.en}.`,
      hook_ro: `Orașul tău vs. restul țării: cine umple ${n.ro}?`, hook_en: `Your city vs the country: who fills ${n.en}?`,
      reward_ro: `Crew drop + ${k.bonus} coins pentru orașul câștigător`, reward_en: `Crew drop + ${k.bonus} coins for the winning city`,
    },
  }[kind];
  return C;
}
function rulesWhy(kind, row, choice) {
  const n = { ro: slotName(row.festival_id, row.slot_id, "ro"), en: slotName(row.festival_id, row.slot_id, "en") };
  const est = Math.round(choice.mean * 100);
  return {
    why_ro: `${n.ro} vinde ${row.vel}/zi și îi trebuie ${row.need}/zi ca să ajungă la 90% până pe ${dayTxt(row.start, "ro")} (${pc(row.pace || 0)} din ritm): lipsesc ~${lei(row.gap_day, "ro")} pe zi. ${KINDS[kind].ro}: estimare +${est}% ${choice.n ? `din ${choice.n} ${choice.n === 1 ? "rulare" : "rulări"} la ${row.festival}` : "(încă explorez)"}.`,
    why_en: `${n.en} sells ${row.vel}/day and needs ${row.need}/day to reach 90% by ${dayTxt(row.start, "en")} (${pc(row.pace || 0)} of pace): ~${lei(row.gap_day, "en")} missing per day. ${KINDS[kind].en}: estimated +${est}% ${choice.n ? `from ${choice.n} ${choice.n === 1 ? "run" : "runs"} at ${row.festival}` : "(still exploring)"}.`,
  };
}

// ---------- strategy texts: what the AI does when an offer ends (decision log, deck, admin) ----------
const both = (f) => ({ ro: f("ro"), en: f("en") });
const andList = (kinds, lang) => kinds.map((k) => KINDS[k][lang]).join(lang === "ro" ? " și " : " and ");
// ctx: { type: target | swap | move, from: the accelerator that ended, pace, lift, h, failed } · dest: what it launches next
function strategyText(ctx, dest) {
  const f = ctx.from;
  const fn = both((l) => slotName(f.festival_id, f.slot_id, l));
  const fk = both((l) => KINDS[f.kind][l]);
  const to = dest && { n: both((l) => slotName(dest.row.festival_id, dest.row.slot_id, l)), k: both((l) => KINDS[dest.kind][l]), budget: dest.budget, hours: KINDS[dest.kind].hours };
  const goes = to
    ? [`bugetul merge pe ${to.n.ro}: ${to.k.ro}, ${lei(to.budget, "ro")}.`, `the budget goes to ${to.n.en}: ${to.k.en}, ${lei(to.budget, "en")}.`]
    : ["bugetul rămas se întoarce în fond pentru următoarea categorie sub 90%.", "the remaining budget goes back to the pool for the next category under 90%."];
  if (ctx.type === "target") {
    const hit = ctx.pace == null ? ["a vândut tot", "sold out"] : [`a ajuns la ${pc(ctx.pace)} din ritm`, `reached ${pc(ctx.pace)} of pace`];
    return [`${fn.ro} ${hit[0]}: țintă atinsă, opresc ${fk.ro}; ${goes[0]}`, `${fn.en} ${hit[1]}: target met, stopping ${fk.en}; ${goes[1]}`];
  }
  if (ctx.type === "swap")
    return [
      `${fk.ro} nu prinde la ${fn.ro} (+${pc(ctx.lift)} în ${ctx.h}h, estimat +${pc(f.lift_est)}). Păstrez evenimentul, schimb pe ${to.k.ro}: ${lei(to.budget, "ro")}, ${to.hours}h.`,
      `${fk.en} isn't catching on at ${fn.en} (+${pc(ctx.lift)} in ${ctx.h}h, expected +${pc(f.lift_est)}). Keeping the event, switching to ${to.k.en}: ${lei(to.budget, "en")}, ${to.hours}h.`,
    ];
  return [
    `${fn.ro}: ${andList(ctx.failed, "ro")} n-au prins. ${fn.ro} ia pauză ${PARK_H}h; ${goes[0]}`,
    `${fn.en}: ${andList(ctx.failed, "en")} didn't catch on. ${fn.en} rests ${PARK_H}h; ${goes[1]}`,
  ];
}
const strategyData = (ctx, dest) => ({
  type: ctx.type,
  from: { f: ctx.from.festival_id, s: ctx.from.slot_id, kind: ctx.from.kind },
  to: dest ? { f: dest.row.festival_id, s: dest.row.slot_id, kind: dest.kind } : null,
  pace: ctx.pace ?? null, lift: ctx.lift ?? null, est: ctx.from.lift_est ?? null, failed: ctx.failed || null,
});
const originOf = (ctx) => (ctx ? JSON.stringify({ type: ctx.type, kind: ctx.from.kind, f: ctx.from.festival_id, s: ctx.from.slot_id }) : null);

// ---------- launching an accelerator ----------
// spend at most BUDGET_SHARE of the contribution the extra sales are expected to bring
function budgetFor(kind, vel, price, lift) {
  const expExtra = Math.max(0, lift) * Math.max(vel, 1) * (KINDS[kind].hours / 24);
  return Math.max(400, Math.round((expExtra * contribPer(price) * BUDGET_SHARE) / 50) * 50);
}
// ctx (optional): the strategy move this launch is part of (target met elsewhere, a swap, a move)
function launch(row, choice, at = now(), ctx = null) {
  const k = KINDS[choice.kind];
  const id = "ACC-" + randCode(5);
  const budget = budgetFor(choice.kind, row.vel, row.price, choice.mean);
  const c = { ...rulesCopy(choice.kind, row, k), ...rulesWhy(choice.kind, row, choice) };
  const ends = at + k.hours * HOUR;
  tx(() => {
    run(
      `INSERT INTO accelerators(id,kind,festival_id,slot_id,status,title_ro,title_en,body_ro,body_en,hook_ro,hook_en,why_ro,why_en,reward_ro,reward_en,
        multiplier,bonus,goal,xp,max_claims,claims,budget_lei,cost_lei,contrib_lei,base_vel,pace0,extra,attributed,lift_est,tried,source,model,starts_at,ends_at,origin)
       VALUES(?,?,?,?,'live',?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,?,?,0,?,?,0,0,?,?,'rules','rules-v1',?,?,?)`,
      id, choice.kind, row.festival_id, row.slot_id, c.title_ro, c.title_en, c.body_ro, c.body_en, c.hook_ro, c.hook_en, c.why_ro, c.why_en, c.reward_ro, c.reward_en,
      k.mult, k.bonus, k.goal, k.xp, k.claims, budget, 0, row.vel, row.pace || 0, choice.mean, choice.n, at, ends, originOf(ctx),
    );
    if (k.mult > 1)
      run("INSERT OR REPLACE INTO boosts(festival_id,slot_id,multiplier,ro,en,source,expires_at) VALUES(?,?,?,?,?,?,?)", row.festival_id, row.slot_id, k.mult, `Accelerator AI: ${c.title_ro}`, `AI accelerator: ${c.title_en}`, "accel", ends);
    const me = { id, festival_id: row.festival_id, slot_id: row.slot_id };
    if (ctx) {
      const dest = { row, kind: choice.kind, budget };
      const [ro, en] = strategyText(ctx, dest);
      decide(ctx.type, me, ro, en, at, strategyData(ctx, dest));
    } else {
      const alt = choice.options.slice(1, 3).map((o) => `${KINDS[o.kind].ro} ${Math.round(o.mean * 100)}%`).join(", ");
      const altEn = choice.options.slice(1, 3).map((o) => `${KINDS[o.kind].en} ${Math.round(o.mean * 100)}%`).join(", ");
      decide(
        "launch", me,
        `Lansez ${c.title_ro}: ${pc(row.pace || 0)} din ritm, ~${lei(row.gap_day, "ro")}/zi lipsă. Buget ${lei(budget, "ro")}, ${k.hours}h.${alt ? ` Alternative: ${alt}.` : ""}`,
        `Launching ${c.title_en}: ${pc(row.pace || 0)} of pace, ~${lei(row.gap_day, "en")}/day missing. Budget ${lei(budget, "en")}, ${k.hours}h.${altEn ? ` Alternatives: ${altEn}.` : ""}`,
        at,
      );
    }
    const n = { ro: slotName(row.festival_id, row.slot_id, "ro"), en: slotName(row.festival_id, row.slot_id, "en") };
    const [aro, aen] =
      ctx?.type === "swap"
        ? [`AI a schimbat oferta la ${n.ro}: ${k.ro} în locul ${KINDS[ctx.from.kind].ro}`, `AI switched the offer at ${n.en}: ${k.en} instead of ${KINDS[ctx.from.kind].en}`]
        : [`AI a lansat ${c.title_ro}: ${row.festival} are nevoie de vânzări acolo`, `AI launched ${c.title_en}: ${row.festival} needs sales there`];
    activity("ai", null, aro, aen, 0, at);
  });
  enrich(id).catch(() => {});
  emit("growth");
  return one("SELECT * FROM accelerators WHERE id=?", id);
}

// OpenAI writes the offer for the crowd this category draws (in the background: the offer is live already)
async function enrich(id) {
  if (!aiEnabled()) return;
  const a = one("SELECT * FROM accelerators WHERE id=?", id);
  if (!a) return;
  const s = SLOT[key(a.festival_id, a.slot_id)];
  const genres = all("SELECT option_id o, COUNT(*) n FROM answers WHERE question_id='q_genre' AND festival_id=? GROUP BY option_id ORDER BY n DESC LIMIT 3", a.festival_id).map((r) => r.o);
  const ctx = {
    festival: s.festival, category_ro: slotName(a.festival_id, a.slot_id, "ro"), category_en: slotName(a.festival_id, a.slot_id, "en"), event_date: s.start, hashtag: s.tag,
    kind: a.kind, kind_name: KINDS[a.kind].en, crowd_top_genres: genres,
    facts: { coin_multiplier: a.multiplier, bonus_coins: a.bonus, hours: KINDS[a.kind].hours, friends_goal: a.goal, city_xp: a.xp, budget_lei: a.budget_lei, sells_per_day: a.base_vel, pace_pct: Math.round(a.pace0 * 100), friend_discount_pct: 5, target_fill: "90%" },
    rules_copy: { title_ro: a.title_ro, body_ro: a.body_ro, hook_ro: a.hook_ro, why_ro: a.why_ro, reward_ro: a.reward_ro },
  };
  try {
    const { copy, model } = await writeOffer(ctx);
    const cols = Object.keys(copy);
    if (!cols.length || !one("SELECT 1 FROM accelerators WHERE id=? AND status='live'", id)) return;
    run(`UPDATE accelerators SET ${cols.map((c) => c + "=?").join(", ")}, source='openai', model=? WHERE id=?`, ...cols.map((c) => copy[c]), model, id);
    emit("growth");
  } catch (e) {
    console.warn("[growth] offer copy:", e.message);
  }
}

// ---------- fans taking part ----------
const hasVerifiedPost = (uid) => !!one("SELECT 1 FROM posts WHERE user_id=? AND status='verified' LIMIT 1", uid);

function complete(a, user_id, at) {
  a = one("SELECT * FROM accelerators WHERE id=?", a.id);
  if (!a || a.claims >= a.max_claims) return false;
  const u = getUser(user_id);
  if (!u) return false;
  tx(() => {
    run("UPDATE accel_entries SET status='done', done_at=? WHERE accel_id=? AND user_id=?", at, a.id, user_id);
    run("UPDATE accelerators SET claims=claims+1 WHERE id=?", a.id);
    // coins for a post wait for the post to stay live 7 days, like every creator reward
    if (a.bonus > 0 && a.kind !== "battle") {
      const status = a.kind === "ugc" && !hasVerifiedPost(user_id) ? "pending" : "available";
      run("INSERT INTO ledger(user_id,festival_id,delta,status,reason,ref,is_seed,created_at) VALUES(?,?,?,?,?,?,?,?)", user_id, a.festival_id, a.bonus, status, "accel", "accel:" + a.id, u.is_seed, at);
    }
    if (a.kind === "quest")
      run(
        "INSERT INTO redemptions(id,user_id,reward_id,ro,en,cost,festival_id,slot_id,voucher,status,source,is_seed,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
        newId(9), user_id, "accel_fastlane", `Fast Lane · ${slotName(a.festival_id, a.slot_id, "ro")}`, `Fast Lane · ${slotName(a.festival_id, a.slot_id, "en")}`, 0, a.festival_id, a.slot_id, "ACC-" + randCode(6), "active", "accel", u.is_seed, at,
      );
    activity("accel", user_id, `${display(u)} a completat ${a.title_ro}: ${a.reward_ro}`, `${display(u)} completed ${a.title_en}: ${a.reward_en}`, u.is_seed, at);
  });
  return true;
}

export function joinAccel(u, id, at = now()) {
  const a = one("SELECT * FROM accelerators WHERE id=?", String(id || ""));
  if (!a) throw new AppError("not_found", 404);
  if (a.status !== "live" || a.ends_at <= at) throw new AppError("offer_ended", 409);
  if (a.claims >= a.max_claims) throw new AppError("offer_full", 409);
  if (a.kind === "battle" && !u.city) throw new AppError("pick_city");
  if (one("SELECT 1 FROM accel_entries WHERE accel_id=? AND user_id=?", a.id, u.id)) return;
  run("INSERT INTO accel_entries(accel_id,user_id,status,progress,created_at) VALUES(?,?,'joined',0,?)", a.id, u.id, at);
  activity("accel", u.id, `${display(u)} a acceptat ${a.title_ro}`, `${display(u)} took on ${a.title_en}`, u.is_seed, at);
  emit("growth");
}

// a live post completes every UGC challenge running for that festival
export function onPost(u, post, at = now()) {
  if (!post || post.status !== "live") return [];
  const done = [];
  for (const a of all("SELECT * FROM accelerators WHERE status='live' AND kind='ugc' AND festival_id=?", post.festival_id)) {
    const e = one("SELECT * FROM accel_entries WHERE accel_id=? AND user_id=?", a.id, u.id);
    if (e?.status === "done") continue;
    if (!e) run("INSERT INTO accel_entries(accel_id,user_id,status,progress,created_at) VALUES(?,?,'joined',1,?)", a.id, u.id, at);
    else run("UPDATE accel_entries SET progress=1 WHERE accel_id=? AND user_id=?", a.id, u.id);
    if (complete(a, u.id, at)) done.push({ id: a.id, title_ro: a.title_ro, title_en: a.title_en, reward_ro: a.reward_ro, reward_en: a.reward_en });
  }
  if (done.length) emit("growth");
  return done;
}

// friends who bought the category since the fan took the offer (quests, flash, battles)
export function settle(at = now()) {
  for (const a of all("SELECT * FROM accelerators WHERE status='live' AND kind!='ugc'"))
    for (const e of all("SELECT * FROM accel_entries WHERE accel_id=? AND status='joined'", a.id)) {
      const n = one(
        "SELECT COUNT(*) n FROM referrals WHERE referrer_id=? AND status='purchased' AND festival_id=? AND slot_id=? AND converted_at>=? AND converted_at<=?",
        e.user_id, a.festival_id, a.slot_id, e.created_at, Math.min(at, a.ends_at),
      ).n;
      if (n !== e.progress) run("UPDATE accel_entries SET progress=? WHERE accel_id=? AND user_id=?", n, a.id, e.user_id);
      if (n >= a.goal) complete(a, e.user_id, at);
    }
}

export function setCity(u, city) {
  if (!cityById(city)) throw new AppError("unknown_city");
  run("UPDATE users SET city=? WHERE id=?", city, u.id);
  emit("growth");
  return getUser(u.id);
}

// ---------- results: stop what does not pay, learn from everything ----------
function econ(a) {
  const price = SLOT[key(a.festival_id, a.slot_id)]?.price || 0;
  const days = Math.max(TICK_H / 24, (Math.min(now(), a.ended_at || a.ends_at) - a.starts_at) / DAY);
  const net = a.contrib_lei - a.cost_lei;
  return { price, days, net, roi: a.cost_lei > 0 ? net / a.cost_lei : 0, lift: a.extra / (Math.max(a.base_vel, 1) * days) };
}

// why an accelerator ended, in one sentence (x: extra, net, roi, lift, h, cost, contrib, claims, pace, est)
function noteFor(why, x) {
  return {
    time: [`Încheiat: +${x.extra} bilete în plus, contribuție netă ${lei(x.net, "ro")} (ROI ${pc(x.roi)}).`, `Finished: +${x.extra} extra tickets, net contribution ${lei(x.net, "en")} (ROI ${pc(x.roi)}).`],
    target:
      x.pace == null
        ? [`Locuri epuizate: +${x.extra} bilete în plus, contribuție netă ${lei(x.net, "ro")}.`, `Sold out: +${x.extra} extra tickets, net contribution ${lei(x.net, "en")}.`]
        : [`Țintă atinsă: ${pc(x.pace)} din ritm. +${x.extra} bilete în plus, contribuție netă ${lei(x.net, "ro")}.`, `Target met: ${pc(x.pace)} of pace. +${x.extra} extra tickets, net contribution ${lei(x.net, "en")}.`],
    weak: [`Nu prinde: +${pc(x.lift)} vânzări în ${x.h}h, față de +${pc(x.est)} estimat.`, `Not catching on: +${pc(x.lift)} sales in ${x.h}h, against +${pc(x.est)} expected.`],
    roi: [`Oprit după ${x.h}h: +${pc(x.lift)} vânzări, dar costul (${lei(x.cost, "ro")}) depășește contribuția (${lei(x.contrib, "ro")}).`, `Stopped after ${x.h}h: +${pc(x.lift)} sales, but the cost (${lei(x.cost, "en")}) is above the contribution (${lei(x.contrib, "en")}).`],
    budget: [`Buget consumat: +${x.extra} bilete, contribuție netă ${lei(x.net, "ro")} (ROI ${pc(x.roi)}).`, `Budget spent: +${x.extra} tickets, net contribution ${lei(x.net, "en")} (ROI ${pc(x.roi)}).`],
    full: [`Toate locurile ocupate: ${x.claims} fani au completat oferta.`, `Every spot taken: ${x.claims} fans completed the offer.`],
    manual: [`Oprit de echipă: +${x.extra} bilete până acum.`, `Stopped by the team: +${x.extra} tickets so far.`],
  }[why];
}

function finish(a, status, why, at = now(), ctx = {}) {
  const e = econ({ ...a, ended_at: at });
  const n = { ro: slotName(a.festival_id, a.slot_id, "ro"), en: slotName(a.festival_id, a.slot_id, "en") };
  let winner = null;
  if (a.kind === "battle") {
    const w = one(
      "SELECT u.city c, COUNT(*) n FROM referrals r JOIN users u ON u.id=r.referrer_id WHERE r.status='purchased' AND r.festival_id=? AND r.slot_id=? AND r.converted_at BETWEEN ? AND ? AND u.city IS NOT NULL GROUP BY u.city ORDER BY n DESC LIMIT 1",
      a.festival_id, a.slot_id, a.starts_at, at,
    );
    winner = w?.c || null;
  }
  const notes = noteFor(why, {
    extra: a.extra, net: e.net, roi: e.roi, lift: e.lift, h: Math.round(e.days * 24), cost: a.cost_lei, contrib: a.contrib_lei, claims: a.claims, pace: ctx.pace, est: a.lift_est,
  });
  tx(() => {
    run(
      "UPDATE accelerators SET status=?, ended_at=?, lift_obs=?, roi=?, note_ro=?, note_en=?, winner=?, end_why=? WHERE id=?",
      status, at, e.lift, e.roi, notes[0], notes[1], winner, why, a.id,
    );
    if (a.multiplier > 1) run("DELETE FROM boosts WHERE festival_id=? AND slot_id=? AND source='accel'", a.festival_id, a.slot_id);
    if (winner && status === "done") {
      const c = cityById(winner);
      run("INSERT INTO league_bonus(city,xp,ro,en,created_at) VALUES(?,?,?,?,?)", winner, 500, `${c.ro} a câștigat ${a.title_ro}`, `${c.en} won ${a.title_en}`, at);
      for (const p of all("SELECT e.user_id, u.is_seed FROM accel_entries e JOIN users u ON u.id=e.user_id WHERE e.accel_id=? AND u.city=?", a.id, winner))
        run("INSERT INTO ledger(user_id,festival_id,delta,status,reason,ref,is_seed,created_at) VALUES(?,?,?,?,?,?,?,?)", p.user_id, a.festival_id, a.bonus, "available", "accel", "accel:" + a.id + ":win", p.is_seed, at);
      decide("win", a, `${c.ro} câștigă ${a.title_ro}: +500 XP în liga națională.`, `${c.en} wins ${a.title_en}: +500 XP in the national league.`, at);
      activity("ai", null, `${c.ro} câștigă Bătălia orașelor pentru ${n.ro}`, `${c.en} wins the city battle for ${n.en}`, 0, at);
    }
    decide(status === "stopped" ? "stop" : "done", a, `${a.title_ro} · ${notes[0]}`, `${a.title_en} · ${notes[1]}`, at);
    if (why !== "manual") {
      const l = learned().find((x) => x.kind === a.kind && x.festival_id === a.festival_id);
      const f = festivalById(a.festival_id)?.name;
      decide(
        "learn", a,
        `Am învățat: ${KINDS[a.kind].ro} la ${f} aduce în medie +${pc(l.lift)} (${l.n} ${l.n === 1 ? "rulare" : "rulări"}). Următoarea alegere ține cont de asta.`,
        `Learned: ${KINDS[a.kind].en} at ${f} brings +${pc(l.lift)} on average (${l.n} ${l.n === 1 ? "run" : "runs"}). The next pick takes it into account.`,
        at,
      );
    }
    if (why === "weak") activity("ai", null, `AI a oprit ${a.title_ro}: nu prindea la public`, `AI stopped ${a.title_en}: it wasn't catching on`, 0, at);
    else if (why === "roi") activity("ai", null, `AI a oprit ${a.title_ro}: nu aducea destui bani`, `AI stopped ${a.title_en}: it wasn't bringing in enough`, 0, at);
    else if (why === "target") activity("ai", null, `${n.ro} a atins ținta: AI-ul mută bugetul mai departe`, `${n.en} hit its target: the AI moves the budget on`, 0, at);
  });
}

// target met (110%), time up, not catching on, losing money, budget spent, every spot taken: returns what ended and why
function evaluate(at) {
  const rows = Object.fromEntries(radar(at).map((r) => [key(r.festival_id, r.slot_id), r]));
  const ended = [];
  for (const a of all("SELECT * FROM accelerators WHERE status='live'")) {
    const e = econ(a);
    const r = rows[key(a.festival_id, a.slot_id)];
    const after = e.days >= STOP_AFTER_H / 24;
    let end = null;
    if (r && (r.pace === null || r.pace >= TARGET_PACE)) end = ["done", "target"];
    else if (at >= a.ends_at) end = ["done", "time"];
    else if (after && e.lift < WEAK_SHARE * (a.lift_est || 0)) end = ["stopped", "weak"];
    else if (after && e.net < 0) end = ["stopped", "roi"];
    else if (a.cost_lei >= a.budget_lei) end = ["done", "budget"];
    else if (a.claims >= a.max_claims) end = ["done", "full"];
    if (!end) continue;
    const ctx = { pace: r ? r.pace : null, lift: e.lift, h: Math.round(e.days * 24) };
    finish(a, end[0], end[1], at, ctx);
    ended.push({ a, why: end[1], ...ctx });
  }
  return ended;
}

// what the AI does next. Target met → the budget goes to the next category under 90%. Not catching on → another mechanic
// on the same event (the ones that failed there are skipped). A second failure there → the event rests, the budget moves on.
function rethink(ended, at) {
  for (const x of ended) {
    if (x.why === "target") {
      scan(at, { type: "target", from: x.a, pace: x.pace });
      continue;
    }
    if (x.why !== "weak" && x.why !== "roi") continue;
    const failed = failedKinds(x.a.festival_id, x.a.slot_id, at);
    if (failed.length >= 2) {
      scan(at, { type: "move", from: x.a, failed });
      continue;
    }
    const row = radar(at).find((r) => r.festival_id === x.a.festival_id && r.slot_id === x.a.slot_id);
    const pick = row && row.pace !== null && row.pace < TARGET_PACE && liveCount() < MAX_LIVE && pickKind(row, gauss, failed);
    if (pick) launch(row, pick, at, { type: "swap", from: x.a, lift: x.lift, h: x.h });
  }
}

export function stopAccel(id) {
  const a = one("SELECT * FROM accelerators WHERE id=?", id);
  if (!a) throw new AppError("not_found", 404);
  if (a.status !== "live") throw new AppError("not_live", 409);
  finish(a, "stopped", "manual");
  emit("growth");
  return one("SELECT * FROM accelerators WHERE id=?", id);
}

// ---------- the decision: where money is missing, launch the accelerator the bandit picks ----------
// (ctx: the strategy move that freed the budget; without a destination it is still logged, the budget goes back to the pool)
export function scan(at = now(), ctx = null) {
  let found = null;
  if (liveCount() < MAX_LIVE) {
    const recent = new Set(all("SELECT festival_id||':'||slot_id k FROM accelerators WHERE status!='live' AND ended_at>?", at - COOLDOWN_H * HOUR).map((r) => r.k));
    const rows = radar(at)
      .filter((r) => (r.status === "cold" || r.status === "slow") && !r.accel && !r.parked_until && !recent.has(key(r.festival_id, r.slot_id)))
      .sort((a, b) => b.gap_day - a.gap_day);
    for (const row of rows) {
      const choice = pickKind(row, gauss, failedKinds(row.festival_id, row.slot_id, at));
      if (choice) {
        found = [row, choice];
        break;
      }
    }
  }
  if (found) return launch(found[0], found[1], at, ctx);
  if (ctx) {
    const [ro, en] = strategyText(ctx, null);
    decide(ctx.type, ctx.from, ro, en, at, strategyData(ctx, null));
    emit("growth");
  }
  return null;
}

// the team launches on a category it picks (kind: its choice, or the bandit's). Same limits as the AI, minus the cooldown.
export function launchOn(festival_id, slot_id, kind = null, at = now()) {
  const row = radar(at).find((r) => r.festival_id === festival_id && r.slot_id === slot_id);
  if (!row) throw new AppError("not_found", 404);
  if (kind && !KINDS[kind]) throw new AppError("unknown_kind");
  if (row.status === "full") throw new AppError("sold_out", 409);
  if (row.status === "hot") throw new AppError("on_target", 409);
  if (row.accel) throw new AppError("already_live", 409);
  if (one("SELECT COUNT(*) n FROM accelerators WHERE status='live'").n >= MAX_LIVE) throw new AppError("max_live", 409);
  const pick = pickKind(row);
  const choice = kind ? { ...(pick.options.find((o) => o.kind === kind) || pick), kind, options: [pick.options.find((o) => o.kind === kind), ...pick.options.filter((o) => o.kind !== kind)] } : pick;
  return launch(row, choice, at);
}

// ---------- the simulated market: one step = 6 hours ----------
function organic(at) {
  for (const f of FESTIVALS)
    for (const s of f.slots) {
      const qty = sround(((ORGANIC[key(f.id, s.id)] || 5) * TICK_H) / 24 * (0.75 + Math.random() * 0.5));
      if (!qty) continue;
      run("INSERT INTO sales_log(festival_id,slot_id,qty,source,at) VALUES(?,?,?,?,?)", f.id, s.id, qty, "organic", at);
      run("UPDATE slots SET base_sold=MIN(capacity, base_sold+?) WHERE festival_id=? AND id=?", qty, f.id, s.id);
    }
}
function applyEffect(a, at) {
  const steps = Math.round((at - a.starts_at) / (TICK_H * HOUR));
  const ramp = steps <= 1 ? 0.5 : 1;
  const repeats = one(
    "SELECT COUNT(*) n FROM accelerators WHERE kind=? AND festival_id=? AND slot_id=? AND id!=? AND starts_at<=? AND starts_at>?",
    a.kind, a.festival_id, a.slot_id, a.id, a.starts_at, a.starts_at - FATIGUE_DAYS * DAY,
  ).n;
  const lift = TRUE_LIFT[a.kind][a.festival_id] * (FIT[a.slot_id]?.[a.kind] || 1) * FATIGUE ** repeats;
  const base = (Math.max(a.base_vel, 1) * TICK_H) / 24;
  let extra = sround(base * lift * ramp * (0.6 + Math.random() * 0.8));
  let attributed = extra + BASE_SHARE * base;
  let cost = attributed * KINDS[a.kind].cps + (KINDS[a.kind].fixed * TICK_H) / KINDS[a.kind].hours;
  // the budget is a hard cap: once it runs out mid-step, the offer stops paying (and stops selling)
  const room = Math.max(0, a.budget_lei - a.cost_lei);
  if (cost > room) {
    const f = room / cost;
    extra = Math.floor(extra * f);
    attributed *= f;
    cost = room;
  }
  const price = SLOT[key(a.festival_id, a.slot_id)].price;
  run(
    "UPDATE accelerators SET extra=extra+?, attributed=attributed+?, cost_lei=cost_lei+?, contrib_lei=contrib_lei+? WHERE id=?",
    extra, attributed, cost, extra * contribPer(price), a.id,
  );
  if (!extra) return;
  run("INSERT INTO sales_log(festival_id,slot_id,qty,source,accel_id,at) VALUES(?,?,?,?,?,?)", a.festival_id, a.slot_id, extra, "accel", a.id, at);
  run("UPDATE slots SET base_sold=MIN(capacity, base_sold+?) WHERE festival_id=? AND id=?", extra, a.festival_id, a.slot_id);
}

// a few simulated crew members take each offer, so the phones, the league and the stage see real coins move
const FAN_NAMES = "Ada Bia Cezar Dani Eva Fabi Geo Ilie Jojo Kira Leo Mira Nae Oana Pia Rux Sami Tia Uli Vali Ema Tavi Rebeca Sorin Petra Iris".split(" ");
const rnd = (arr) => arr[Math.floor(Math.random() * arr.length)];
function simFan(ref, a, at) {
  const u = createUser({ name: rnd(FAN_NAMES) + " " + Math.floor(Math.random() * 90 + 10), lang: Math.random() < 0.75 ? "ro" : "en", utm_source: "crew_accel", ref: ref.code, is_seed: 2, at });
  const img = galleryPick(Math.floor(Math.random() * 12));
  run("UPDATE users SET avatar=?, avatar_fest=?, city=? WHERE id=?", img, img.includes("/nb-") ? "nibiru" : "bp", ref.city && Math.random() < 0.7 ? ref.city : pickCity(), u.id);
  try {
    checkout(getUser(u.id), { festival_id: a.festival_id, slot_id: a.slot_id }, { at, is_seed: 2 });
  } catch {}
}
function simCrew(at) {
  let fans = 0;
  for (const a of all("SELECT * FROM accelerators WHERE status='live'")) {
    if (fans >= 3 || Math.random() > 0.6) continue;
    // people who already took the offer keep going (a quest needs 3 friends), new ones join too
    const p =
      (Math.random() < 0.6 && one("SELECT u.* FROM accel_entries e JOIN users u ON u.id=e.user_id WHERE e.accel_id=? AND e.status='joined' AND u.is_seed IN (1,2) ORDER BY RANDOM() LIMIT 1", a.id)) ||
      one("SELECT * FROM users WHERE is_seed IN (1,2) AND city IS NOT NULL AND id!='host' ORDER BY RANDOM() LIMIT 1");
    if (!p) continue;
    if (!one("SELECT 1 FROM accel_entries WHERE accel_id=? AND user_id=?", a.id, p.id))
      run("INSERT INTO accel_entries(accel_id,user_id,status,progress,created_at) VALUES(?,?,'joined',0,?)", a.id, p.id, at - 1);
    if (a.kind === "ugc") {
      if (!p.social_handle) run("UPDATE users SET social_platform='instagram', social_handle=? WHERE id=?", (p.name || "crew").toLowerCase().normalize("NFD").replace(/[^a-z]/g, "") + "." + Math.floor(Math.random() * 90 + 10), p.id);
      const tag = SLOT[key(a.festival_id, a.slot_id)].tag;
      const post = submitPost(
        getUser(p.id),
        { platform: "instagram", kind: rnd(["story", "reel", "ugc"]), url: `https://www.instagram.com/reel/${p.code.replace("-", "")}${randCode(4)}/`, caption: `${a.title_ro} · cod ${p.code} ${tag} #reclamă`, festival_id: a.festival_id },
        { ok: true, rules: { url_ok: true, has_code: true, has_tag: true, has_disclosure: true }, ai: null, seeded: true },
        at,
      );
      onPost(getUser(p.id), post, at);
    } else {
      simFan(p, a, at);
      fans++;
    }
  }
}

export function step(n = 1) {
  n = Math.max(1, Math.min(12, Math.round(Number(n) || 1)));
  for (let i = 0; i < n; i++)
    tx(() => {
      shiftClock(TICK_H * HOUR);
      const at = now();
      runVerifier(at);
      organic(at);
      for (const a of all("SELECT * FROM accelerators WHERE status='live'")) applyEffect(a, at);
      simCrew(at);
      settle(at);
      const ended = evaluate(at);
      if (autopilot()) {
        rethink(ended, at);
        scan(at);
      }
    });
  emit("growth");
  return { now: now(), live: one("SELECT COUNT(*) n FROM accelerators WHERE status='live'").n };
}

// keep: a start while a run is going leaves it alone (the deck starts the market by itself when the radar slide opens)
export function setSim(on, { keep = false } = {}) {
  if (keep && on && state.sim) return simState();
  clearInterval(state.timer);
  state.timer = null;
  state.sim = !!on;
  if (state.sim) {
    state.steps = 0;
    const go = () => {
      try {
        step(1);
      } catch (e) {
        console.error("[growth] step:", e);
      }
      if (++state.steps >= SIM_STEPS) setSim(false);
    };
    go();
    if (state.sim) {
      state.timer = setInterval(go, SIM_MS);
      state.timer.unref?.();
    }
  }
  emit("growth");
  return simState();
}
const simState = () => ({ on: state.sim, steps: state.steps, max: SIM_STEPS, tick_h: TICK_H, every_ms: SIM_MS });
export function setAutopilot(on) {
  setSetting("growth_autopilot", !!on);
  emit("growth");
  return { autopilot: !!on };
}

// ---------- national league ----------
export function league(at = now()) {
  const acc = all("SELECT festival_id, slot_id, starts_at, COALESCE(ended_at, ends_at) e FROM accelerators");
  const pushed = (f, s, t) => acc.some((a) => a.festival_id === f && a.slot_id === s && t >= a.starts_at && t <= a.e);
  const X = Object.fromEntries(CITIES.map((c) => [c.id, { xp: 0, day: 0 }]));
  const add = (c, n, t) => {
    if (!X[c]) return;
    X[c].xp += n;
    if (t > at - DAY && t <= at) X[c].day += n;
  };
  // a friend who buys = 100 XP, doubled on a category an accelerator was pushing at the time
  for (const r of all("SELECT u.city c, r.festival_id f, r.slot_id s, r.converted_at t FROM referrals r JOIN users u ON u.id=r.referrer_id WHERE r.status='purchased' AND u.city IS NOT NULL"))
    add(r.c, pushed(r.f, r.s, r.t) ? 200 : 100, r.t);
  for (const r of all("SELECT u.city c, p.posted_at t FROM posts p JOIN users u ON u.id=p.user_id WHERE p.status IN ('live','verified') AND u.city IS NOT NULL")) add(r.c, 40, r.t);
  for (const r of all("SELECT u.city c, a.xp x, e.done_at t FROM accel_entries e JOIN users u ON u.id=e.user_id JOIN accelerators a ON a.id=e.accel_id WHERE e.status='done' AND u.city IS NOT NULL")) add(r.c, r.x, r.t);
  for (const r of all("SELECT city c, xp x, created_at t FROM league_bonus")) add(r.c, r.x, r.t);
  const members = Object.fromEntries(all("SELECT city c, COUNT(*) n FROM users WHERE city IS NOT NULL GROUP BY city").map((r) => [r.c, r.n]));
  return CITIES.map((c) => ({ id: c.id, ro: c.ro, en: c.en, lon: c.lon, lat: c.lat, xp: X[c.id].xp, day: X[c.id].day, members: members[c.id] || 0 }))
    .sort((a, b) => b.xp - a.xp)
    .map((c, i) => ({ ...c, rank: i + 1 }));
}

// ---------- read models ----------
// the two sides of a strategy move, with names (for the deck and the admin)
const side = (x) => x && { ...x, name_ro: slotName(x.f, x.s, "ro"), name_en: slotName(x.f, x.s, "en"), kind_ro: KINDS[x.kind]?.ro, kind_en: KINDS[x.kind]?.en };
function pub(a) {
  const s = SLOT[key(a.festival_id, a.slot_id)] || {};
  const o = a.origin ? JSON.parse(a.origin) : null;
  return {
    id: a.id, kind: a.kind, kind_ro: KINDS[a.kind]?.ro, kind_en: KINDS[a.kind]?.en, festival_id: a.festival_id, festival: s.festival, slot_id: a.slot_id,
    name_ro: slotName(a.festival_id, a.slot_id, "ro"), name_en: slotName(a.festival_id, a.slot_id, "en"), img: s.img, tag: s.tag,
    title_ro: a.title_ro, title_en: a.title_en, body_ro: a.body_ro, body_en: a.body_en, hook_ro: a.hook_ro, hook_en: a.hook_en,
    why_ro: a.why_ro, why_en: a.why_en, reward_ro: a.reward_ro, reward_en: a.reward_en,
    multiplier: a.multiplier, bonus: a.bonus, goal: a.goal, xp: a.xp, claims: a.claims, max_claims: a.max_claims,
    starts_at: a.starts_at, ends_at: a.ends_at, ended_at: a.ended_at, status: a.status, source: a.source, model: a.model,
    pace0: a.pace0, note_ro: a.note_ro, note_en: a.note_en, winner: a.winner, end_why: a.end_why || null,
    origin: o ? { type: o.type, ...side(o) } : null,
  };
}
function full(a) {
  const e = econ(a);
  return {
    ...pub(a), budget_lei: a.budget_lei, cost_lei: Math.round(a.cost_lei), contrib_lei: Math.round(a.contrib_lei), net_lei: Math.round(e.net), roi: e.roi,
    extra: a.extra, base_vel: a.base_vel, lift_est: a.lift_est, lift_obs: a.status === "live" ? e.lift : a.lift_obs, tried: a.tried,
    joined: one("SELECT COUNT(*) n FROM accel_entries WHERE accel_id=?", a.id).n,
  };
}
export const offers = () => all("SELECT * FROM accelerators WHERE status='live' ORDER BY starts_at DESC").map(pub);

export function growthState(at = now()) {
  const t = one("SELECT COALESCE(SUM(extra),0) extra, COALESCE(SUM(contrib_lei),0) contrib, COALESCE(SUM(cost_lei),0) cost, SUM(status='live') live, SUM(status='done') done, SUM(status='stopped') stopped, COUNT(*) n FROM accelerators");
  return {
    now: at, sim: simState(), autopilot: autopilot(), ai: aiEnabled(),
    radar: radar(at),
    accelerators: all("SELECT * FROM accelerators ORDER BY (status='live') DESC, starts_at DESC LIMIT 24").map(full),
    learned: learned(),
    decisions: all("SELECT id, kind, accel_id, festival_id, slot_id, ro, en, created_at FROM ai_decisions ORDER BY created_at DESC, id DESC LIMIT 30"),
    // the strategy moves: target met (110%), mechanic swapped on the same event, event rested and budget moved
    strategy: all("SELECT id, kind, ro, en, data, created_at FROM ai_decisions WHERE kind IN ('target','swap','move') ORDER BY created_at DESC, id DESC LIMIT 12").map((x) => {
      const d = x.data ? JSON.parse(x.data) : {};
      return { ...x, data: { ...d, from: side(d.from), to: side(d.to), failed_ro: d.failed?.map((k) => KINDS[k].ro) || null, failed_en: d.failed?.map((k) => KINDS[k].en) || null } };
    }),
    league: league(at),
    totals: { extra: t.extra, contrib: Math.round(t.contrib), cost: Math.round(t.cost), net: Math.round(t.contrib - t.cost), roi: t.cost ? (t.contrib - t.cost) / t.cost : 0, live: t.live || 0, done: t.done || 0, stopped: t.stopped || 0, n: t.n },
    rules: {
      target: TARGET, window_h: WINDOW_H, coin_lei: COIN_LEI, on_site_lei: ON_SITE_LEI, margin: MARGIN, base_share: BASE_SHARE, max_live: MAX_LIVE, cooldown_h: COOLDOWN_H,
      budget_share: BUDGET_SHARE, stop_after_h: STOP_AFTER_H, post_hold_days: POST_HOLD_DAYS, tick_h: TICK_H, kinds: KINDS,
      launch_below: LAUNCH_BELOW, target_pace: TARGET_PACE, weak_share: WEAK_SHARE, fail_window_h: FAIL_WINDOW_H, park_h: PARK_H,
    },
  };
}

// every phone sees the live offers (with its own progress) and its city in the league
profileHooks.push((u) => {
  const entries = Object.fromEntries(all("SELECT accel_id, status, progress FROM accel_entries WHERE user_id=?", u.id).map((e) => [e.accel_id, { status: e.status, progress: e.progress }]));
  const lg = league();
  const mine = lg.find((c) => c.id === u.city) || null;
  return {
    offers: offers().map((o) => ({ ...o, entry: entries[o.id] || null })),
    league: { city: u.city || null, mine, top: lg.slice(0, 8), cities: CITIES.map(({ id, ro, en }) => ({ id, ro, en })) },
  };
});

// ---------- demo data ----------
function lcg(seed) {
  let s = seed;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}
const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);

// seeded and simulated people play for a city (stable per person)
export function assignCities() {
  for (const u of all("SELECT id FROM users WHERE is_seed IN (1,2) AND city IS NULL AND id!='host'")) {
    const r = lcg(Math.abs(hash(u.id)) % 233280);
    r();
    run("UPDATE users SET city=? WHERE id=?", pickCity(r), u.id);
  }
}

// two weeks of organic sales (the pace the radar reads) and a strategy history, so the engine starts with something
// learned and the deck has real examples of every move:
//   · Flash 4× on Beach, Please! Day 4 ran out of budget after 22 h: a small win the bandit remembers
//   · the city battle on Day 2 didn't catch on → swapped for a UGC challenge on the same day (kept the event)
//   · at Rock Days neither the UGC challenge nor the battle caught on → Rock Days rested, the budget moved to Retrograde
//   · Crew Quest took Retrograde to 113% of its pace → target met, stopped, the budget went back to the pool
export function seedGrowth(T = now()) {
  const r = lcg(2027);
  const s6 = TICK_H * HOUR;
  for (let t = T - 14 * DAY + s6; t <= T; t += s6)
    for (const f of FESTIVALS)
      for (const s of f.slots) {
        const x = ((ORGANIC[key(f.id, s.id)] || 5) * TICK_H) / 24 * (0.75 + r() * 0.5);
        const qty = Math.floor(x) + (r() < x - Math.floor(x) ? 1 : 0);
        if (qty) run("INSERT INTO sales_log(festival_id,slot_id,qty,source,at) VALUES(?,?,?,?,?)", f.id, s.id, qty, "organic", t);
      }
  assignCities();
  const past = [
    { kind: "flash", f: "bp", s: "d4", start: T - 9 * DAY, hours: 22, status: "done", why: "budget", vel: 46, need: 68, pace: 0.68, extra: 26, claims: 21 },
    { kind: "battle", f: "bp", s: "d2", start: T - 6 * DAY, hours: 24, status: "stopped", why: "weak", vel: 41, need: 92, pace: 0.45, extra: 4, claims: 12 },
    { kind: "ugc", f: "bp", s: "d2", start: T - 5 * DAY, hours: 72, status: "done", why: "time", vel: 41, need: 88, pace: 0.47, extra: 74, claims: 33, via: { type: "swap", from: 1 } },
    { kind: "ugc", f: "nibiru", s: "rock", start: T - 4.5 * DAY, hours: 24, status: "stopped", why: "weak", vel: 6, need: 14, pace: 0.41, extra: 1, claims: 4 },
    { kind: "battle", f: "nibiru", s: "rock", start: T - 3.5 * DAY, hours: 24, status: "stopped", why: "weak", vel: 6, need: 14, pace: 0.43, extra: 1, claims: 7, via: { type: "swap", from: 3 } },
    { kind: "quest", f: "nibiru", s: "retro", start: T - 2.5 * DAY, hours: 42, status: "done", why: "target", vel: 7, need: 11, pace: 0.62, extra: 11, claims: 3, end_pace: 1.13, via: { type: "move", from: 4, failed: ["ugc", "battle"] } },
  ];
  const made = [];
  for (const p of past) {
    const k = KINDS[p.kind];
    const slot = SLOT[key(p.f, p.s)];
    const row = { festival_id: p.f, slot_id: p.s, festival: slot.festival, vel: p.vel, need: p.need, pace: p.pace, gap_day: Math.round((p.need - p.vel) * slot.price), start: START[key(p.f, p.s)] };
    const c = { ...rulesCopy(p.kind, row, k), ...rulesWhy(p.kind, row, { mean: PRIOR.lift, n: 0 }) };
    const days = p.hours / 24;
    const attributed = p.extra + BASE_SHARE * p.vel * days;
    const budget = budgetFor(p.kind, p.vel, slot.price, PRIOR.lift);
    const cost = Math.min(budget, attributed * k.cps + (k.fixed * p.hours) / k.hours);
    const contrib = p.extra * contribPer(slot.price);
    const id = "ACC-" + randCode(5);
    const end = p.start + p.hours * HOUR;
    const lift = p.extra / (p.vel * days);
    const roi = (contrib - cost) / cost;
    const note = noteFor(p.why, { extra: p.extra, net: contrib - cost, roi, lift, h: p.hours, cost, contrib, claims: p.claims, pace: p.end_pace, est: PRIOR.lift });
    const ctx = p.via && { ...p.via, from: made[p.via.from], lift: made[p.via.from].lift_obs, h: made[p.via.from].hours };
    run(
      `INSERT INTO accelerators(id,kind,festival_id,slot_id,status,title_ro,title_en,body_ro,body_en,hook_ro,hook_en,why_ro,why_en,reward_ro,reward_en,
        multiplier,bonus,goal,xp,max_claims,claims,budget_lei,cost_lei,contrib_lei,base_vel,pace0,extra,attributed,lift_est,lift_obs,roi,tried,source,model,note_ro,note_en,starts_at,ends_at,ended_at,is_seed,end_why,origin)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,'rules','rules-v1',?,?,?,?,?,1,?,?)`,
      id, p.kind, p.f, p.s, p.status, c.title_ro, c.title_en, c.body_ro, c.body_en, c.hook_ro, c.hook_en, c.why_ro, c.why_en, c.reward_ro, c.reward_en,
      k.mult, k.bonus, k.goal, k.xp, k.claims, p.claims, budget, cost, contrib, p.vel, row.pace, p.extra, attributed, PRIOR.lift, lift, roi, note[0], note[1], p.start, p.start + k.hours * HOUR, end,
      p.why, originOf(ctx),
    );
    const me = { id, festival_id: p.f, slot_id: p.s, kind: p.kind, lift_est: PRIOR.lift, lift_obs: lift, hours: p.hours };
    made.push(me);
    if (ctx) {
      const dest = { row, kind: p.kind, budget };
      const [ro, en] = strategyText(ctx, dest);
      decide(ctx.type, me, ro, en, p.start, strategyData(ctx, dest));
    } else decide("launch", me, `Lansez ${c.title_ro}: ${pc(row.pace)} din ritm, ~${lei(row.gap_day, "ro")}/zi lipsă.`, `Launching ${c.title_en}: ${pc(row.pace)} of pace, ~${lei(row.gap_day, "en")}/day missing.`, p.start);
    decide(p.status === "stopped" ? "stop" : "done", me, `${c.title_ro} · ${note[0]}`, `${c.title_en} · ${note[1]}`, end);
    const l = (PRIOR.lift * PRIOR.k + lift) / (PRIOR.k + 1);
    decide("learn", me, `Am învățat: ${k.ro} la ${slot.festival} aduce în medie +${pc(l)} (1 rulare).`, `Learned: ${k.en} at ${slot.festival} brings +${pc(l)} on average (1 run).`, end + 1);
    if (p.why === "target") {
      const t = { type: "target", from: me, pace: p.end_pace };
      const [ro, en] = strategyText(t, null);
      decide("target", me, ro, en, end + 2, strategyData(t, null));
    }
  }
}

// databases from before the radar get its history once; the simulation never survives a reset
export function ensureGrowth() {
  if (!one("SELECT 1 FROM sales_log LIMIT 1")) seedGrowth();
  else assignCities();
}
export function resetGrowth() {
  setSim(false);
}
