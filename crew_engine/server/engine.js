// Crew Engine core: referrals, the two crew tracks, coins, dynamic boosts, shop, wristbands.
import crypto from "node:crypto";
import { EventEmitter } from "node:events";
import { one, all, run, tx, getSetting, setSetting } from "./db.js";
import {
  FESTIVALS, CREATOR_TIERS, FRIEND_PCT, POST_HOLD_DAYS, NEXT_STEP, GENRE_SEGMENT, GENRE_FIT, festivalById, FESTIVAL_IDS, questionsFor,
} from "./catalog.js";

export const bus = new EventEmitter();
bus.setMaxListeners(0);
export const DAY = 86400000;
export const HOLD_MS = POST_HOLD_DAYS * DAY;

export class AppError extends Error {
  constructor(code, status = 400, extra = {}) {
    super(code);
    this.code = code;
    this.status = status;
    this.extra = extra;
  }
}

// ---------- demo clock (lets the presenter fast-forward the 7-day post window) ----------
let offset = 0;
export const loadClock = () => (offset = Number(getSetting("clock_offset", 0)) || 0);
export const now = () => Date.now() + offset;
export const clockOffset = () => offset;
export function shiftClock(ms) {
  offset = Math.max(0, offset + ms);
  setSetting("clock_offset", offset);
  emit("clock");
}
export function resetClock() {
  offset = 0;
  setSetting("clock_offset", 0);
  emit("clock");
}

// ---------- helpers ----------
export const newId = (n = 12) => crypto.randomBytes(n).toString("base64url");
const ALPH = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const randCode = (n) => Array.from(crypto.randomBytes(n), (b) => ALPH[b % ALPH.length]).join("");
const pct = (x) => Math.round(x * 100) + "%";
export const emit = (type, extra = {}) => bus.emit("change", { type, at: now(), ...extra });

function makeCode(name) {
  const base =
    (name || "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^A-Za-z]/g, "")
      .toUpperCase()
      .slice(0, 5) || "CREW";
  for (;;) {
    const c = base + "-" + randCode(3);
    if (!one("SELECT 1 FROM users WHERE code=?", c)) return c;
  }
}
export const display = (u) => (u ? u.name || u.code : "?");
export const getUser = (id) => (id ? one("SELECT * FROM users WHERE id=?", id) : null);
export const findByCode = (code) =>
  code ? one("SELECT * FROM users WHERE code=?", String(code).trim().toUpperCase().slice(0, 16)) : null;

export function activity(type, user_id, ro, en, is_seed = 0, at = now()) {
  run("INSERT INTO activity(type,user_id,ro,en,is_seed,created_at) VALUES(?,?,?,?,?,?)", type, user_id, ro, en, is_seed ? 1 : 0, at);
}

const hasPaidTicket = (uid) => !!one("SELECT 1 FROM tickets WHERE user_id=? AND status='paid' LIMIT 1", uid);
const hasVerifiedPost = (uid) => !!one("SELECT 1 FROM posts WHERE user_id=? AND status='verified' LIMIT 1", uid);

// ---------- users & referrals ----------
export function createUser({ name, lang, segment, utm_source, utm_campaign, ref, is_seed = 0, at = now(), id }) {
  return tx(() => {
    const clean = name ? String(name).trim().slice(0, 32) : null;
    const u = {
      id: id || newId(),
      code: makeCode(clean),
      name: clean,
      lang: lang === "en" ? "en" : "ro",
      segment: segment || null,
      utm_source: utm_source ? String(utm_source).slice(0, 40) : null,
      utm_campaign: utm_campaign ? String(utm_campaign).slice(0, 60) : null,
    };
    run(
      `INSERT INTO users(id,code,name,lang,segment,utm_source,utm_campaign,is_seed,created_at) VALUES(?,?,?,?,?,?,?,?,?)`,
      u.id, u.code, u.name, u.lang, u.segment, u.utm_source, u.utm_campaign, is_seed, at,
    );
    const user = getUser(u.id);
    let referral = null;
    if (ref) referral = attachReferral(user, ref, at);
    if (!referral?.ok)
      activity("join", user.id, `${display(user)} a intrat în Crew`, `${display(user)} joined the Crew`, is_seed, at);
    return getUser(u.id);
  });
}

export function attachReferral(user, code, at = now()) {
  const r = findByCode(code);
  if (!r) return { ok: false, reason: "invalid_code" };
  if (r.id === user.id) return { ok: false, reason: "self_referral" };
  if (user.referred_by) return { ok: false, reason: "already_referred" };
  if (hasPaidTicket(user.id)) return { ok: false, reason: "already_customer" };
  run("UPDATE users SET referred_by=? WHERE id=?", r.id, user.id);
  run("INSERT INTO referrals(referrer_id,referee_id,status,is_seed,created_at) VALUES(?,?,?,?,?)", r.id, user.id, "joined", user.is_seed, at);
  activity("scan", user.id, `${display(user)} a intrat în crew cu invitația de la ${display(r)}`, `${display(user)} joined via ${display(r)}'s code`, user.is_seed, at);
  emit("join");
  return { ok: true, referrer: { name: display(r), code: r.code } };
}

export function updateUser(u, { name, lang }) {
  if (name !== undefined) run("UPDATE users SET name=? WHERE id=?", String(name).trim().slice(0, 32) || null, u.id);
  if (lang === "ro" || lang === "en") run("UPDATE users SET lang=? WHERE id=?", lang, u.id);
  return getUser(u.id);
}

// ---------- festival needs & dynamic boosts ----------
export function festivalsState() {
  const at = now();
  const sold = {};
  for (const r of all("SELECT festival_id, slot_id, SUM(qty) n FROM tickets WHERE status='paid' GROUP BY festival_id, slot_id"))
    sold[r.festival_id + ":" + r.slot_id] = r.n;
  const boosts = {};
  for (const b of all("SELECT * FROM boosts")) boosts[b.festival_id + ":" + b.slot_id] = b;
  return FESTIVALS.map((f) => {
    const slots = all("SELECT * FROM slots WHERE festival_id=? ORDER BY sort", f.id).map((s) => {
      const n = s.base_sold + (sold[f.id + ":" + s.id] || 0);
      return { ...s, sold: n, fill: Math.min(1, n / s.capacity), left: Math.max(0, s.capacity - n), live: sold[f.id + ":" + s.id] || 0 };
    });
    const avg = slots.reduce((a, s) => a + s.fill, 0) / (slots.length || 1);
    for (const s of slots) {
      const gap = avg - s.fill;
      s.rule_multiplier = gap > 0.25 ? 3 : gap > 0.12 ? 2 : 1;
      s.gap = gap;
      s.revenue_gap = Math.round(Math.max(0, gap) * s.capacity * s.price);
      const b = boosts[f.id + ":" + s.id];
      if (b && (!b.expires_at || b.expires_at > at)) {
        s.multiplier = b.multiplier;
        s.boost_source = b.source;
        s.reason_ro = b.ro;
        s.reason_en = b.en;
        s.boost_expires = b.expires_at;
      } else {
        s.multiplier = s.rule_multiplier;
        s.boost_source = "rules";
        s.reason_ro = s.multiplier > 1 ? `Vândut ${pct(s.fill)} față de media de ${pct(avg)}` : null;
        s.reason_en = s.multiplier > 1 ? `${pct(s.fill)} sold vs ${pct(avg)} average` : null;
      }
    }
    const { slots: _ignored, ...meta } = f;
    return { ...meta, avg_fill: avg, slots };
  });
}
export function slotState(festival_id, slot_id) {
  const f = festivalsState().find((x) => x.id === festival_id);
  const s = f?.slots.find((x) => x.id === slot_id);
  return s ? { f, s } : null;
}

// ---------- crew status ----------
function creatorProgress(uid) {
  const n = one("SELECT COUNT(*) n FROM referrals WHERE referrer_id=? AND status='purchased' AND track='creator'", uid).n;
  let tierPct = 0;
  for (const t of CREATOR_TIERS) if (n >= t.n) tierPct = t.pct;
  const next = CREATOR_TIERS.find((t) => t.n > n) || null;
  return { n, tierPct, next };
}
export function firstDiscount(u) {
  if (hasPaidTicket(u.id)) return { pct: 0, kind: null };
  const opts = [];
  if (u.referred_by) opts.push({ pct: FRIEND_PCT, kind: "friend" });
  const c = creatorProgress(u.id);
  if (c.tierPct && hasVerifiedPost(u.id)) opts.push({ pct: c.tierPct, kind: "creator_tier" });
  return opts.sort((a, b) => b.pct - a.pct)[0] || { pct: 0, kind: null };
}

export function balances(uid) {
  const b = { available: { bp: 0, nibiru: 0 }, pending: { bp: 0, nibiru: 0 }, earned: 0, spent: 0 };
  for (const r of all("SELECT festival_id f, status, SUM(delta) s, SUM(CASE WHEN delta>0 THEN delta ELSE 0 END) p, SUM(CASE WHEN delta<0 THEN -delta ELSE 0 END) m FROM ledger WHERE user_id=? AND status!='void' GROUP BY festival_id, status", uid)) {
    if (!(r.f in b.available)) continue;
    if (r.status === "pending") b.pending[r.f] += r.s;
    else b.available[r.f] += r.s;
    b.earned += r.p;
    b.spent += r.m;
  }
  b.available.total = b.available.bp + b.available.nibiru;
  b.pending.total = b.pending.bp + b.pending.nibiru;
  return b;
}

// ---------- recommendation (taste × festival needs) ----------
export function recommend(u, fest = festivalsState()) {
  const taste = u.taste;
  const fit = GENRE_FIT[taste] || null;
  const pickTop = (f) => [...f.slots].filter((s) => s.left > 0).sort((a, b) => b.multiplier - a.multiplier || a.fill - b.fill)[0];
  let f, s;
  if (fit) {
    f = fest.find((x) => x.id === fit.festival_id);
    s = fit.slot_id ? f.slots.find((x) => x.id === fit.slot_id) : pickTop(f);
  } else {
    const pool = fest.flatMap((x) => x.slots.map((y) => ({ f: x, s: y })));
    const top = pool.filter((x) => x.s.left > 0).sort((a, b) => b.s.multiplier - a.s.multiplier || a.s.fill - b.s.fill)[0];
    f = top.f;
    s = top.s;
  }
  return { festival_id: f.id, festival: f.name, slot_id: s.id, ro: s.ro, en: s.en, multiplier: s.multiplier, price: s.price, img: s.img, by_taste: !!fit };
}

// ---------- wristbands (cashless) ----------
export function ensureWristband(uid, festival_id, at = now()) {
  let wb = one("SELECT * FROM wristbands WHERE user_id=? AND festival_id=?", uid, festival_id);
  if (wb) return wb;
  const id = "WB-" + crypto.randomBytes(3).toString("hex").toUpperCase();
  run("INSERT INTO wristbands(id,user_id,festival_id,balance,created_at) VALUES(?,?,?,?,?)", id, uid, festival_id, 100, at);
  wb = one("SELECT * FROM wristbands WHERE id=?", id);
  // load vouchers bought before the wristband existed
  for (const r of all("SELECT r.*, w.kind, w.amount, w.pct, w.cap, w.category FROM redemptions r JOIN rewards w ON w.id=r.reward_id WHERE r.user_id=? AND r.wristband_id IS NULL AND r.status='active' AND (w.festival_id=? OR w.festival_id='all') AND w.kind IN ('food','merch','credit')", uid, festival_id))
    loadWristband(wb, r, r, at);
  return one("SELECT * FROM wristbands WHERE id=?", id);
}
function loadWristband(wb, item, redemption, at) {
  if (item.kind === "credit") {
    run("UPDATE wristbands SET balance=balance+? WHERE id=?", item.amount, wb.id);
    run("INSERT INTO wb_items(wristband_id,kind,ro,en,amount,category,used_at,redemption_id,created_at) VALUES(?,?,?,?,?,?,?,?,?)", wb.id, "credit", redemption.ro, redemption.en, item.amount, "any", at, redemption.id, at);
  } else {
    run("INSERT INTO wb_items(wristband_id,kind,ro,en,pct,amount,cap,category,redemption_id,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)", wb.id, item.kind, redemption.ro, redemption.en, item.pct || null, item.amount || null, item.cap || null, item.category || item.kind, redemption.id, at);
  }
  run("UPDATE redemptions SET wristband_id=? WHERE id=?", wb.id, redemption.id);
}
const wristbandFor = (uid, festival_id) =>
  festival_id === "all"
    ? one("SELECT * FROM wristbands WHERE user_id=? ORDER BY created_at LIMIT 1", uid)
    : one("SELECT * FROM wristbands WHERE user_id=? AND festival_id=?", uid, festival_id);

// ---------- checkout & referral award ----------
export function checkout(u, { festival_id, slot_id, qty = 1 }, { at = now(), is_seed = u.is_seed, source = "checkout" } = {}) {
  qty = Math.max(1, Math.min(4, Number(qty) || 1));
  const st = slotState(festival_id, slot_id);
  if (!st) throw new AppError("unknown_slot", 404);
  if (st.s.left < qty) throw new AppError("sold_out", 409);
  return tx(() => {
    u = getUser(u.id);
    const first = !hasPaidTicket(u.id);
    const d = first ? firstDiscount(u) : { pct: 0, kind: null };
    const subtotal = st.s.price * qty;
    const discount = Math.round((subtotal * d.pct) / 100);
    const t = { id: newId(9), total: subtotal - discount };
    run(
      "INSERT INTO tickets(id,user_id,festival_id,slot_id,qty,price,discount_pct,discount_kind,total,source,status,is_seed,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
      t.id, u.id, festival_id, slot_id, qty, st.s.price, d.pct, d.kind, t.total, source, "paid", is_seed, at,
    );
    const wb = ensureWristband(u.id, festival_id, at);
    activity("purchase", u.id, `${display(u)} și-a luat bilet: ${st.f.name} · ${st.s.ro}`, `${display(u)} bought a ticket: ${st.f.name} · ${st.s.en}`, is_seed, at);
    const award = first && u.referred_by ? awardReferral(u, t.id, festival_id, st.s, at) : null;
    emit("purchase", { festival_id, slot_id });
    return { ticket_id: t.id, festival: st.f.name, slot_ro: st.s.ro, slot_en: st.s.en, qty, price: st.s.price, subtotal, discount, discount_pct: d.pct, discount_kind: d.kind, total: t.total, wristband: wb.id, award };
  });
}

function awardReferral(referee, ticket_id, festival_id, slot, at) {
  const ref = one("SELECT * FROM referrals WHERE referee_id=?", referee.id);
  if (!ref || ref.status !== "joined") return null;
  const referrer = getUser(ref.referrer_id);
  if (!referrer) return null;
  const track = hasPaidTicket(referrer.id) ? "holder" : "creator";
  const mult = slot.multiplier || 1;
  const coins = mult;
  run("UPDATE referrals SET status='purchased', festival_id=?, slot_id=?, ticket_id=?, coins=?, multiplier=?, track=?, converted_at=? WHERE id=?", festival_id, slot.id, ticket_id, coins, mult, track, at, ref.id);
  const status = track === "holder" || hasVerifiedPost(referrer.id) ? "available" : "pending";
  run("INSERT INTO ledger(user_id,festival_id,delta,status,reason,ref,is_seed,created_at) VALUES(?,?,?,?,?,?,?,?)", referrer.id, festival_id, coins, status, "referral", "ref:" + ref.id, referee.is_seed, at);
  const boostTxt = mult > 1 ? ` (boost ${mult}×)` : "";
  activity("reward", referrer.id, `${display(referrer)} +${coins} Crew Coins${boostTxt} de la ${display(referee)}`, `${display(referrer)} +${coins} Crew Coins${boostTxt} from ${display(referee)}`, referee.is_seed, at);
  let perks = [];
  if (track === "holder") perks = issueNextStep(referrer, at);
  else {
    const c = creatorProgress(referrer.id);
    const tier = CREATOR_TIERS.find((t) => t.n === c.n);
    if (tier) activity("tier", referrer.id, `${display(referrer)} a ajuns la ${tier.pct}% reducere (${c.n} prieteni)`, `${display(referrer)} reached ${tier.pct}% off (${c.n} friends)`, referee.is_seed, at);
  }
  return { referrer: display(referrer), coins, multiplier: mult, track, status, perks };
}

function issueNextStep(user, at) {
  const n = one("SELECT COUNT(*) n FROM referrals WHERE referrer_id=? AND status='purchased' AND track='holder'", user.id).n;
  const issued = [];
  for (const p of NEXT_STEP) {
    if (n < p.n) continue;
    if (one("SELECT 1 FROM redemptions WHERE user_id=? AND reward_id=? AND source='nextstep'", user.id, p.id)) continue;
    const red = { id: newId(9), ro: p.ro, en: p.en };
    const last = one("SELECT festival_id FROM tickets WHERE user_id=? AND status='paid' ORDER BY created_at DESC LIMIT 1", user.id);
    run("INSERT INTO redemptions(id,user_id,reward_id,ro,en,cost,festival_id,voucher,status,source,is_seed,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)", red.id, user.id, p.id, p.ro, p.en, 0, last?.festival_id || null, "NXT-" + randCode(6), "active", "nextstep", user.is_seed, at);
    if ((p.kind === "food" || p.kind === "merch") && last) {
      const wb = ensureWristband(user.id, last.festival_id, at);
      loadWristband(wb, p, red, at);
    }
    activity("nextstep", user.id, `${display(user)} a deblocat Next Step: ${p.ro}`, `${display(user)} unlocked Next Step: ${p.en}`, user.is_seed, at);
    issued.push({ ro: p.ro, en: p.en });
  }
  return issued;
}

// ---------- social posts (creator proof) ----------
export function linkSocial(u, { platform, handle }, at = now()) {
  const p = ["instagram", "tiktok"].includes(platform) ? platform : "instagram";
  const h = String(handle || "").trim().replace(/^@/, "");
  if (!/^[A-Za-z0-9._]{2,30}$/.test(h)) throw new AppError("invalid_handle");
  run("UPDATE users SET social_platform=?, social_handle=?, social_linked_at=? WHERE id=?", p, h, at, u.id);
  activity("social", u.id, `${display(u)} și-a conectat contul de ${p}`, `${display(u)} linked their ${p} account`, u.is_seed, at);
  emit("social");
  return getUser(u.id);
}

export function submitPost(u, { platform, kind, url, caption, festival_id }, checks, at = now()) {
  if (!u.social_handle) throw new AppError("link_social_first");
  const post = {
    id: newId(9),
    platform: ["instagram", "tiktok"].includes(platform) ? platform : u.social_platform || "instagram",
    kind: ["story", "reel", "post", "ugc"].includes(kind) ? kind : "story",
    url: String(url || "").slice(0, 300),
    caption: String(caption || "").slice(0, 1200),
    festival_id: festivalById(festival_id) ? festival_id : "bp",
    status: checks.ok ? "live" : "rejected",
  };
  run("INSERT INTO posts(id,user_id,platform,kind,url,caption,festival_id,status,checks,posted_at,is_seed) VALUES(?,?,?,?,?,?,?,?,?,?,?)", post.id, u.id, post.platform, post.kind, post.url, post.caption, post.festival_id, post.status, JSON.stringify(checks), at, u.is_seed);
  if (checks.ok) activity("post", u.id, `${display(u)} a publicat un ${post.kind} cu codul ${u.code}`, `${display(u)} posted a ${post.kind} with code ${u.code}`, u.is_seed, at);
  emit("post");
  return { ...post, posted_at: at, unlock_at: at + HOLD_MS, checks };
}

function unlockPending(uid) {
  return run("UPDATE ledger SET status='available' WHERE user_id=? AND status='pending'", uid).changes;
}
export function runVerifier(at = now()) {
  const due = all("SELECT * FROM posts WHERE status='live' AND posted_at <= ?", at - HOLD_MS);
  for (const p of due) verifyPost(p.id, at, "auto");
  return due.length;
}
export function verifyPost(post_id, at = now(), how = "manual") {
  return tx(() => {
    const p = one("SELECT * FROM posts WHERE id=?", post_id);
    if (!p) throw new AppError("not_found", 404);
    if (p.status === "verified") return p;
    run("UPDATE posts SET status='verified', verified_at=? WHERE id=?", at, p.id);
    const n = unlockPending(p.user_id);
    const u = getUser(p.user_id);
    const why = how === "auto" ? `${POST_HOLD_DAYS} zile live` : "aprobat manual";
    const whyEn = how === "auto" ? `${POST_HOLD_DAYS} days live` : "approved manually";
    activity("verified", u.id, `Postare verificată: ${display(u)} (${why}). ${n ? "Coins deblocate!" : ""}`, `${display(u)}'s post verified (${whyEn}). ${n ? "Coins unlocked!" : ""}`, u.is_seed, at);
    emit("verify");
    return one("SELECT * FROM posts WHERE id=?", p.id);
  });
}
export function removePost(post_id, at = now()) {
  const p = one("SELECT * FROM posts WHERE id=?", post_id);
  if (!p) throw new AppError("not_found", 404);
  if (p.status === "verified") throw new AppError("already_verified", 409);
  run("UPDATE posts SET status='removed', removed_at=? WHERE id=?", at, p.id);
  const u = getUser(p.user_id);
  activity("removed", u.id, `Postarea de la ${display(u)} a dispărut înainte de 7 zile, coins rămân blocate`, `${display(u)}'s post went down before 7 days, coins stay locked`, u.is_seed, at);
  emit("post");
  return one("SELECT * FROM posts WHERE id=?", p.id);
}

// ---------- shop ----------
export function shopFor(u, fest = festivalsState()) {
  const holder = u ? hasPaidTicket(u.id) : false;
  const track = holder ? "holder" : "creator";
  const bal = u ? balances(u.id) : null;
  const redeemed = {};
  for (const r of all("SELECT reward_id, COUNT(*) n FROM redemptions GROUP BY reward_id")) redeemed[r.reward_id] = r.n;
  const items = all("SELECT * FROM rewards WHERE active=1 ORDER BY sort").map((r) => {
    const segments = JSON.parse(r.segments || "[]");
    let options = null;
    let cost = r.cost;
    if (r.kind === "ticket") {
      const f = fest.find((x) => x.id === r.festival_id);
      options = f.slots.map((s) => ({ slot_id: s.id, ro: s.ro, en: s.en, multiplier: s.multiplier, cost: Math.max(2, r.cost - (s.multiplier - 1)), sold_out: s.left <= 0 }));
      cost = Math.min(...options.map((o) => o.cost));
    }
    const pay_from = r.scope === "festival" ? [r.festival_id] : r.scope === "cross" ? [r.pay_from] : ["bp", "nibiru"];
    const spendable = bal ? pay_from.reduce((a, f) => a + bal.available[f], 0) : 0;
    const eligible = r.track === "both" || r.track === track;
    return {
      ...r, segments, options, cost, pay_from, spendable, eligible,
      affordable: eligible && spendable >= cost,
      match: !!(u?.segment && segments.includes(u.segment)),
      dynamic: (options || []).some((o) => o.multiplier > 1) || r.cost !== r.base_cost,
      redeemed: redeemed[r.id] || 0,
    };
  });
  items.sort((a, b) => b.eligible - a.eligible || b.match - a.match || b.dynamic - a.dynamic || a.sort - b.sort);
  return { track, items };
}

function spend(uid, origins, cost, ref, at, is_seed) {
  const bal = balances(uid);
  const total = origins.reduce((a, f) => a + bal.available[f], 0);
  if (total < cost) throw new AppError("insufficient_coins", 402, { have: total, need: cost });
  let left = cost;
  for (const f of [...origins].sort((a, b) => bal.available[b] - bal.available[a])) {
    const take = Math.min(left, bal.available[f]);
    if (take <= 0) continue;
    run("INSERT INTO ledger(user_id,festival_id,delta,status,reason,ref,is_seed,created_at) VALUES(?,?,?,?,?,?,?,?)", uid, f, -take, "spent", "redeem", ref, is_seed, at);
    left -= take;
    if (!left) break;
  }
}

export function redeem(u, { reward_id, slot_id }, at = now()) {
  return tx(() => {
    u = getUser(u.id);
    const fest = festivalsState();
    const item = shopFor(u, fest).items.find((x) => x.id === reward_id);
    if (!item) throw new AppError("unknown_reward", 404);
    if (!item.eligible) throw new AppError("wrong_track", 403, { track: item.track });
    let cost = item.cost;
    let slot = null;
    if (item.kind === "ticket") {
      slot = item.options.find((o) => o.slot_id === slot_id);
      if (!slot) throw new AppError("choose_slot");
      if (slot.sold_out) throw new AppError("sold_out", 409);
      cost = slot.cost;
    }
    const red = { id: newId(9), voucher: "CRW-" + randCode(6) };
    spend(u.id, item.pay_from, cost, "redeem:" + red.id, at, u.is_seed);
    const ro = item.ro + (slot ? " · " + slot.ro : "");
    const en = item.en + (slot ? " · " + slot.en : "");
    const festival_id = item.festival_id;
    run("INSERT INTO redemptions(id,user_id,reward_id,ro,en,cost,festival_id,slot_id,voucher,status,source,is_seed,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)", red.id, u.id, item.id, ro, en, cost, festival_id, slot?.slot_id || null, red.voucher, "active", "shop", u.is_seed, at);
    let wristband = null;
    if (item.kind === "ticket") {
      const st = slotState(festival_id, slot.slot_id);
      run("INSERT INTO tickets(id,user_id,festival_id,slot_id,qty,price,discount_pct,discount_kind,total,source,status,is_seed,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)", newId(9), u.id, festival_id, slot.slot_id, 1, st.s.price, 100, "coins", 0, "reward", "paid", u.is_seed, at);
      wristband = ensureWristband(u.id, festival_id, at).id;
      run("UPDATE redemptions SET status='used', wristband_id=? WHERE id=?", wristband, red.id);
    } else if (["food", "merch", "credit"].includes(item.kind)) {
      const wb = wristbandFor(u.id, festival_id);
      if (wb) {
        loadWristband(wb, item, { id: red.id, ro, en }, at);
        wristband = wb.id;
      }
    }
    activity("redeem", u.id, `${display(u)} a folosit ${cost} coins: ${ro}`, `${display(u)} spent ${cost} coins: ${en}`, u.is_seed, at);
    emit("redeem");
    return { id: red.id, voucher: red.voucher, ro, en, cost, wristband, balances: balances(u.id) };
  });
}

// ---------- POS (cashless wristband) ----------
export function posCharge({ wristband_id, vendor, category, amount }, at = now()) {
  amount = Math.round(Number(amount));
  if (!(amount > 0 && amount <= 2000)) throw new AppError("invalid_amount");
  category = ["food", "merch", "drinks"].includes(category) ? category : "food";
  const cat = category === "drinks" ? "food" : category;
  return tx(() => {
    const wb = one("SELECT * FROM wristbands WHERE id=?", String(wristband_id || "").toUpperCase());
    if (!wb) throw new AppError("unknown_wristband", 404);
    const items = all("SELECT * FROM wb_items WHERE wristband_id=? AND used_at IS NULL AND kind IN ('food','merch') AND category=?", wb.id, cat);
    let best = null;
    let discount = 0;
    for (const it of items) {
      const d = it.pct ? Math.min(Math.round((amount * it.pct) / 100), it.cap || Infinity) : Math.min(it.amount || 0, amount);
      if (d > discount) [best, discount] = [it, d];
    }
    const charged = amount - discount;
    if (wb.balance < charged) throw new AppError("insufficient_balance", 402, { balance: wb.balance, need: charged });
    run("UPDATE wristbands SET balance=balance-? WHERE id=?", charged, wb.id);
    if (best) run("UPDATE wb_items SET used_at=? WHERE id=?", at, best.id);
    if (best?.redemption_id) run("UPDATE redemptions SET status='used' WHERE id=?", best.redemption_id);
    run("INSERT INTO pos_tx(wristband_id,vendor,category,amount,discount,charged,item_id,created_at) VALUES(?,?,?,?,?,?,?,?)", wb.id, String(vendor || "Food truck").slice(0, 40), category, amount, discount, charged, best?.id || null, at);
    const u = getUser(wb.user_id);
    activity("pos", u?.id, `Brățara ${wb.id}: ${amount} lei la ${vendor || "food truck"}${discount ? `, −${discount} lei din cupon` : ""}`, `Wristband ${wb.id}: ${amount} lei at ${vendor || "food truck"}${discount ? `, −${discount} lei coupon` : ""}`, u?.is_seed || 0, at);
    emit("pos");
    return { wristband: wb.id, amount, discount, charged, coupon: best ? { ro: best.ro, en: best.en } : null, balance: wb.balance - charged };
  });
}
export function topup(wristband_id, amount) {
  amount = Math.round(Number(amount));
  if (!(amount > 0 && amount <= 1000)) throw new AppError("invalid_amount");
  const r = run("UPDATE wristbands SET balance=balance+? WHERE id=?", amount, String(wristband_id).toUpperCase());
  if (!r.changes) throw new AppError("unknown_wristband", 404);
  emit("pos");
  return one("SELECT * FROM wristbands WHERE id=?", String(wristband_id).toUpperCase());
}

// ---------- refunds ----------
export function refundTicket(ticket_id, at = now()) {
  return tx(() => {
    const t = one("SELECT * FROM tickets WHERE id=?", ticket_id);
    if (!t) throw new AppError("not_found", 404);
    if (t.status !== "paid") throw new AppError("not_paid", 409);
    run("UPDATE tickets SET status='refunded' WHERE id=?", t.id);
    const ref = one("SELECT * FROM referrals WHERE ticket_id=?", t.id);
    if (ref) {
      run("UPDATE referrals SET status='refunded' WHERE id=?", ref.id);
      run("UPDATE ledger SET status='void' WHERE ref=? AND delta>0", "ref:" + ref.id);
    }
    const u = getUser(t.user_id);
    activity("refund", u.id, `Rambursare pentru ${display(u)}. Reward-ul invitatorului e anulat`, `Refund for ${display(u)}. Inviter's reward voided`, u.is_seed, at);
    emit("refund");
    return { ok: true, voided_referral: !!ref };
  });
}

// ---------- answers ----------
// active questions; with a festival, only the ones that app asks, in the order it asks them
export function activeQuestions(festival = null) {
  const qs = all("SELECT * FROM questions WHERE active=1 ORDER BY sort").map((q) => ({ ...q, options: JSON.parse(q.options) }));
  return festival ? questionsFor(qs, festival) : qs;
}
// festival_id: the app the answer was given in (a festival's own question always counts for that festival)
export function saveAnswer(u, question_id, option_id, at = now(), festival_id = null) {
  const qn = one("SELECT * FROM questions WHERE id=?", question_id);
  if (!qn) throw new AppError("unknown_question", 404);
  const opt = JSON.parse(qn.options).find((o) => o.id === option_id);
  if (!opt) throw new AppError("unknown_option");
  const fest = qn.festival || (FESTIVAL_IDS.includes(festival_id) ? festival_id : null);
  const prev = one("SELECT option_id FROM answers WHERE user_id=? AND question_id=?", u.id, question_id);
  run("INSERT INTO answers(user_id,question_id,option_id,is_seed,created_at,festival_id) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,question_id) DO UPDATE SET option_id=excluded.option_id, created_at=excluded.created_at, festival_id=COALESCE(excluded.festival_id, answers.festival_id)", u.id, question_id, option_id, u.is_seed, at, fest);
  if (question_id === "q_genre") run("UPDATE users SET taste=?, segment=COALESCE(segment, ?) WHERE id=?", option_id, GENRE_SEGMENT[option_id] || null, u.id);
  if (!prev) activity("vote", u.id, `${display(u)} a votat ${opt.ro}`, `${display(u)} voted ${opt.en}`, u.is_seed, at);
  emit("vote", { question_id });
  return { question_id, option_id };
}

// ---------- profile ----------
// other modules add their part of the profile here (growth.js: live offers, the city league)
export const profileHooks = [];
export function profile(u) {
  u = getUser(u.id);
  const fest = festivalsState();
  const tickets = all("SELECT * FROM tickets WHERE user_id=? ORDER BY created_at DESC", u.id).map((t) => {
    const f = fest.find((x) => x.id === t.festival_id);
    const s = f?.slots.find((x) => x.id === t.slot_id);
    return { ...t, festival: f?.name, slot_ro: s?.ro, slot_en: s?.en, img: s?.img };
  });
  const holder = tickets.some((t) => t.status === "paid");
  const friends = all(
    `SELECT r.*, u.name, u.code, u.avatar, (SELECT COUNT(*) FROM answers a WHERE a.user_id=r.referee_id) answered
     FROM referrals r JOIN users u ON u.id=r.referee_id WHERE r.referrer_id=? ORDER BY r.created_at DESC LIMIT 60`, u.id,
  ).map((r) => ({ name: r.name || r.code, avatar: r.avatar, status: r.status, answered: r.answered > 0, coins: r.coins, multiplier: r.multiplier, track: r.track, festival_id: r.festival_id, slot_id: r.slot_id, created_at: r.created_at, converted_at: r.converted_at }));
  const posts = all("SELECT * FROM posts WHERE user_id=? ORDER BY posted_at DESC", u.id).map((p) => ({ ...p, checks: JSON.parse(p.checks || "{}"), unlock_at: p.posted_at + HOLD_MS }));
  const c = creatorProgress(u.id);
  const nsN = one("SELECT COUNT(*) n FROM referrals WHERE referrer_id=? AND status='purchased' AND track='holder'", u.id).n;
  const wristbands = all("SELECT * FROM wristbands WHERE user_id=?", u.id).map((w) => ({
    ...w,
    festival: festivalById(w.festival_id)?.name,
    items: all("SELECT * FROM wb_items WHERE wristband_id=? ORDER BY created_at DESC", w.id),
    tx: all("SELECT * FROM pos_tx WHERE wristband_id=? ORDER BY created_at DESC LIMIT 10", w.id),
  }));
  const referrer = getUser(u.referred_by);
  const answers = Object.fromEntries(all("SELECT question_id, option_id FROM answers WHERE user_id=?", u.id).map((a) => [a.question_id, a.option_id]));
  return {
    user: { code: u.code, name: u.name, lang: u.lang, segment: u.segment, taste: u.taste, city: u.city || null, social_platform: u.social_platform, social_handle: u.social_handle, avatar: u.avatar, avatar_fest: u.avatar_fest, is_demo: !!u.is_demo, created_at: u.created_at },
    avatar_job: one("SELECT id, status, festival_id, provider, error, created_at, done_at FROM avatars WHERE user_id=? ORDER BY created_at DESC LIMIT 1", u.id) || null,
    track: holder ? "holder" : "creator",
    referrer: referrer ? { name: display(referrer), code: referrer.code, avatar: referrer.avatar } : null,
    tickets,
    friends,
    creator: { ...c, tiers: CREATOR_TIERS, unlocked: hasVerifiedPost(u.id), hold_days: POST_HOLD_DAYS },
    nextstep: { n: nsN, perks: NEXT_STEP.map((p) => ({ ...p, reached: nsN >= p.n })) },
    posts,
    balances: balances(u.id),
    wristbands,
    redemptions: all("SELECT * FROM redemptions WHERE user_id=? ORDER BY created_at DESC", u.id),
    answers,
    discount: firstDiscount(u),
    recommendation: recommend(u, fest),
    boosts: topBoosts(fest),
    now: now(),
    ...Object.assign({}, ...profileHooks.map((h) => h(u))),
  };
}

export function topBoosts(fest = festivalsState()) {
  return fest
    .flatMap((f) => f.slots.filter((s) => s.multiplier > 1).map((s) => ({ festival_id: f.id, festival: f.name, slot_id: s.id, ro: s.ro, en: s.en, multiplier: s.multiplier, source: s.boost_source, reason_ro: s.reason_ro, reason_en: s.reason_en, fill: s.fill })))
    .sort((a, b) => b.multiplier - a.multiplier || a.fill - b.fill);
}
