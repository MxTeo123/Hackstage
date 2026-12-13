// AI engine (OpenAI). Every call has a deterministic fallback, so the app keeps working offline.
import { FESTIVALS, festivalById, POST_HOLD_DAYS } from "./catalog.js";
import { festivalsState, topBoosts } from "./engine.js";
import { segmentsState } from "./stats.js";
import { all } from "./db.js";

export const aiEnabled = () => Boolean(process.env.OPENAI_API_KEY) && process.env.AI_DISABLED !== "1";
const models = () => [...new Set([process.env.OPENAI_MODEL || "gpt-5.4-mini", process.env.OPENAI_FALLBACK_MODEL || "gpt-4.1-mini"])];

async function chatJSON(system, user, { timeout = 45000, maxTokens = 2500 } = {}) {
  if (!aiEnabled()) throw new Error("ai_disabled");
  let last;
  for (const model of models()) {
    const t0 = Date.now();
    try {
      const r = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          response_format: { type: "json_object" },
          max_completion_tokens: maxTokens,
          messages: [
            { role: "system", content: system },
            { role: "user", content: typeof user === "string" ? user : JSON.stringify(user) },
          ],
        }),
        signal: AbortSignal.timeout(timeout),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error?.message || `HTTP ${r.status}`);
      const txt = j.choices?.[0]?.message?.content;
      if (!txt) throw new Error("empty_response");
      return { data: JSON.parse(txt), model: j.model || model, ms: Date.now() - t0 };
    } catch (e) {
      last = e;
      console.warn(`[ai] ${model} failed: ${e.message}`);
    }
  }
  throw last;
}

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const str = (x, n = 400) => (typeof x === "string" ? x.slice(0, n) : "");

// ---------- 1. Growth plan: where to push rewards and ads ----------
const PLAN_SYSTEM = `You are "Crew Engine", the internal growth AI for two Romanian festival brands: Beach, Please! (5-day beach festival, day tickets) and Nibiru (arena with 6 themed festivals).
The referral program pays "Crew Coins": 1 coin per invited friend who buys, multiplied by the boost of the slot (day/event) the friend buys. Boosts steer demand toward under-sold slots.
Your job: read the live snapshot and decide (1) which slots need sales most, (2) boost multipliers, (3) shop cost adjustments, (4) how to split the "refer-a-friend" ad budget across audience segments, with ad hooks, and (5) one creator mission for UGC posts.
Return ONLY a JSON object with exactly these keys:
{
 "headline_ro": string, "headline_en": string,
 "priorities": [{"festival_id": string, "slot_id": string, "score": 1-100, "why_ro": string, "why_en": string}],   // 3 to 5 items, highest need first
 "boosts": [{"festival_id": string, "slot_id": string, "multiplier": 1|2|3, "why_ro": string, "why_en": string}],  // at most 4 boosted slots; omit slots that need no boost
 "shop": [{"reward_id": string, "cost": integer, "why_ro": string, "why_en": string}],  // only rewards whose cost should change
 "ads": [{"segment_id": string, "share": integer, "channel": "meta"|"tiktok"|"google", "festival_id": string, "slot_id": string, "hook_ro": string, "hook_en": string}], // every segment once, shares sum to 100
 "creator_mission": {"title_ro": string, "title_en": string, "brief_ro": string, "brief_en": string},
 "risks_ro": [string], "risks_en": [string]
}
Hard rules: use only ids that appear in the snapshot. Multipliers are integers 1-3. A reward's new cost must be an integer between max(1, ceil(base_cost × 0.5)) and ceil(base_cost × 1.5). Ad shares are integers between 5 and 45 that sum to 100.
Cite concrete numbers from the snapshot in every "why". Romanian text must use correct diacritics. Keep each string under 180 characters; hooks under 90 characters.
Ethics: never target minors, never personalize by protected traits, no price discrimination on the base ticket, never promise profit. The ad platform adds the "Sponsored" label, so hooks must not start with "Ad:" or "Reclamă:".`;

export async function generatePlan(snapshot) {
  try {
    const { data, model, ms } = await chatJSON(PLAN_SYSTEM, { snapshot });
    return { plan: sanitizePlan(data, snapshot), model, ms, source: "openai" };
  } catch (e) {
    return { plan: rulesPlan(snapshot), model: "rules-v1", ms: 0, source: "rules", error: e.message };
  }
}

export function sanitizePlan(raw, snap) {
  const slots = new Map();
  for (const f of snap.festivals) for (const s of f.slots) slots.set(f.id + ":" + s.id, s);
  const rewards = new Map(snap.rewards.map((r) => [r.id, r]));
  const segs = snap.segments.map((s) => s.id);
  const fallback = rulesPlan(snap);
  const out = {
    headline_ro: str(raw.headline_ro, 220) || fallback.headline_ro,
    headline_en: str(raw.headline_en, 220) || fallback.headline_en,
    priorities: (Array.isArray(raw.priorities) ? raw.priorities : [])
      .filter((p) => slots.has(p.festival_id + ":" + p.slot_id))
      .slice(0, 5)
      .map((p) => ({ festival_id: p.festival_id, slot_id: p.slot_id, score: clamp(Math.round(+p.score || 50), 1, 100), why_ro: str(p.why_ro), why_en: str(p.why_en) })),
    boosts: (Array.isArray(raw.boosts) ? raw.boosts : [])
      .filter((b) => slots.has(b.festival_id + ":" + b.slot_id))
      .slice(0, 4)
      .map((b) => ({ festival_id: b.festival_id, slot_id: b.slot_id, multiplier: clamp(Math.round(+b.multiplier || 1), 1, 3), why_ro: str(b.why_ro), why_en: str(b.why_en) })),
    shop: (Array.isArray(raw.shop) ? raw.shop : [])
      .filter((s) => rewards.has(s.reward_id))
      .map((s) => {
        const base = rewards.get(s.reward_id).base_cost;
        return { reward_id: s.reward_id, cost: clamp(Math.round(+s.cost || base), Math.max(1, Math.ceil(base * 0.5)), Math.ceil(base * 1.5)), why_ro: str(s.why_ro), why_en: str(s.why_en) };
      }),
    ads: [],
    creator_mission: {
      title_ro: str(raw.creator_mission?.title_ro, 120) || fallback.creator_mission.title_ro,
      title_en: str(raw.creator_mission?.title_en, 120) || fallback.creator_mission.title_en,
      brief_ro: str(raw.creator_mission?.brief_ro, 400) || fallback.creator_mission.brief_ro,
      brief_en: str(raw.creator_mission?.brief_en, 400) || fallback.creator_mission.brief_en,
    },
    risks_ro: (Array.isArray(raw.risks_ro) ? raw.risks_ro : []).slice(0, 4).map((x) => str(x, 200)),
    risks_en: (Array.isArray(raw.risks_en) ? raw.risks_en : []).slice(0, 4).map((x) => str(x, 200)),
  };
  if (!out.priorities.length) out.priorities = fallback.priorities;
  // ads: one entry per segment, shares normalized to 100
  const bySeg = new Map();
  for (const a of Array.isArray(raw.ads) ? raw.ads : []) if (segs.includes(a.segment_id) && !bySeg.has(a.segment_id)) bySeg.set(a.segment_id, a);
  const ads = segs.map((id) => {
    const a = bySeg.get(id) || fallback.ads.find((x) => x.segment_id === id);
    const target = slots.has(a.festival_id + ":" + a.slot_id) ? a : fallback.ads.find((x) => x.segment_id === id);
    return { segment_id: id, share: clamp(Math.round(+a.share || 0), 5, 45), channel: ["meta", "tiktok", "google"].includes(a.channel) ? a.channel : "meta", festival_id: target.festival_id, slot_id: target.slot_id, hook_ro: str(a.hook_ro, 120) || target.hook_ro, hook_en: str(a.hook_en, 120) || target.hook_en };
  });
  out.ads = normalizeShares(ads);
  return out;
}

function normalizeShares(ads) {
  const sum = ads.reduce((a, x) => a + x.share, 0) || 1;
  let shares = ads.map((x) => Math.max(5, Math.round((x.share * 100) / sum)));
  let diff = 100 - shares.reduce((a, b) => a + b, 0);
  for (let k = 0; diff !== 0 && k < 1000; k++) {
    const i = diff > 0 ? shares.indexOf(Math.min(...shares)) : shares.indexOf(Math.max(...shares));
    shares[i] += diff > 0 ? 1 : -1;
    diff += diff > 0 ? -1 : 1;
  }
  return ads.map((x, i) => ({ ...x, share: shares[i] }));
}

// Deterministic plan used when OpenAI is unavailable.
export function rulesPlan(snap) {
  const slots = snap.festivals.flatMap((f) => f.slots.map((s) => ({ ...s, festival_id: f.id, festival: f.name, avg: f.avg_fill })));
  const need = [...slots].sort((a, b) => b.revenue_gap_lei - a.revenue_gap_lei);
  const maxGap = need[0]?.revenue_gap_lei || 1;
  const p = (x) => Math.round(x * 100) + "%";
  const priorities = need.slice(0, 4).map((s) => ({
    festival_id: s.festival_id, slot_id: s.id, score: Math.max(1, Math.round((s.revenue_gap_lei / maxGap) * 100)),
    why_ro: `${s.festival} ${s.label}: ${p(s.fill)} vândut vs media ${p(s.avg)}, ~${Math.round(s.revenue_gap_lei / 1000)}k lei de recuperat`,
    why_en: `${s.festival} ${s.label}: ${p(s.fill)} sold vs ${p(s.avg)} average, ~${Math.round(s.revenue_gap_lei / 1000)}k lei to recover`,
  }));
  const boosts = need
    .filter((s) => s.avg - s.fill > 0.12)
    .slice(0, 4)
    .map((s) => ({ festival_id: s.festival_id, slot_id: s.id, multiplier: s.avg - s.fill > 0.25 ? 3 : 2, why_ro: `Sub medie cu ${p(s.avg - s.fill)}`, why_en: `${p(s.avg - s.fill)} below average` }));
  const shop = snap.rewards
    .filter((r) => r.kind !== "ticket")
    .map((r) => (r.redemptions >= 3 ? { reward_id: r.id, cost: Math.min(Math.ceil(r.base_cost * 1.5), r.base_cost + 1), why_ro: `Cerere mare: ${r.redemptions} răscumpărări`, why_en: `High demand: ${r.redemptions} redemptions` } : null))
    .filter(Boolean);
  const top = need[0];
  const affinityNeed = { bp: 0, nibiru: 0 };
  for (const s of slots) affinityNeed[s.festival_id] += s.revenue_gap_lei;
  const scores = snap.segments.map((s) => (s.purchases / Math.max(1, s.spend_lei)) * (1 + affinityNeed[s.affinity] / Math.max(1, affinityNeed.bp + affinityNeed.nibiru)));
  const sum = scores.reduce((a, b) => a + b, 0) || 1;
  const ads = normalizeShares(
    snap.segments.map((s, i) => {
      const t = need.find((x) => x.festival_id === s.affinity) || top;
      return {
        segment_id: s.id, share: Math.round((scores[i] / sum) * 100), channel: s.id === "students" || s.id === "hiphop" ? "tiktok" : s.id === "premium" ? "google" : "meta",
        festival_id: t.festival_id, slot_id: t.id,
        hook_ro: `Adu-ți gașca la ${t.festival} ${t.label}. Fiecare prieten îți aduce coins`,
        hook_en: `Bring your crew to ${t.festival} ${t.label}. Every friend earns you coins`,
      };
    }),
  ).map((a) => ({ ...a, share: Math.min(45, a.share) }));
  return {
    headline_ro: top ? `Prioritate: ${top.festival} ${top.label}, ${p(top.fill)} vândut` : "Vânzări echilibrate",
    headline_en: top ? `Priority: ${top.festival} ${top.label}, ${p(top.fill)} sold` : "Sales are balanced",
    priorities,
    boosts,
    shop,
    ads: normalizeShares(ads),
    creator_mission: top
      ? { title_ro: `Story pentru ${top.festival} ${top.label}`, title_en: `Story for ${top.festival} ${top.label}`, brief_ro: `Filmează 10 secunde cu gașca, pune codul tău și tag ${festivalById(top.festival_id)?.tag}. Prietenii care aleg ${top.label} îți aduc coins în plus.`, brief_en: `Film 10 seconds with your crew, add your code and tag ${festivalById(top.festival_id)?.tag}. Friends who pick ${top.label} earn you extra coins.` }
      : { title_ro: "Story cu gașca", title_en: "Crew story", brief_ro: "Arată cu cine vii.", brief_en: "Show who you're coming with." },
    risks_ro: ["Boost-urile pot muta cererea fără să crească totalul. Compară cu un grup de control."],
    risks_en: ["Boosts can shift demand without growing the total. Compare against a control group."],
  };
}

// ---------- 2. Caption / UGC brief for a creator's post ----------
export async function generateCaption({ user, link, festival_id, kind, lang, votes }) {
  const f = festivalById(festival_id) || FESTIVALS[0];
  const boost = topBoosts(festivalsState()).find((b) => b.festival_id === f.id);
  const ctx = {
    lang, creator_name: user.name || "", code: user.code, link, festival: f.name, hashtag: f.tag, kind,
    boosted_slot: boost ? { label: lang === "en" ? boost.en : boost.ro, multiplier: boost.multiplier } : null,
    favourite_artist: votes.artist || null, favourite_genre: votes.genre || null, hold_days: POST_HOLD_DAYS,
  };
  const system = `You write short social posts for festival fans who invite friends with a personal referral code. Language: ${lang === "en" ? "English" : "Romanian with correct diacritics"}.
Return JSON: {"caption": string (max 260 chars, must contain the exact code and the link and the hashtag, plus the disclosure ${lang === "en" ? "#ad" : "#reclamă"}), "hook": string (on-screen text, max 40 chars), "shots": [3 short shot ideas for a ${kind === "story" ? "15s story" : "10-20s video"}], "hashtags": [3-5 hashtags]}.
Tone: Gen Z, energetic, authentic, no cringe, 1-2 emojis max. Mention the favourite artist or genre only if given. Never claim the creator works for the festival.`;
  try {
    const { data, model } = await chatJSON(system, ctx, { maxTokens: 700, timeout: 25000 });
    let caption = str(data.caption, 400);
    for (const must of [user.code, link, f.tag]) if (!caption.includes(must)) caption += " " + must;
    const disc = lang === "en" ? "#ad" : "#reclamă";
    if (!caption.includes(disc)) caption += " " + disc;
    return { caption, hook: str(data.hook, 60), shots: (data.shots || []).slice(0, 3).map((x) => str(x, 120)), hashtags: (data.hashtags || []).slice(0, 5).map((x) => str(x, 40)), source: "openai", model };
  } catch {
    const ro = `Vin la ${f.name}${boost ? ` (${boost.ro}, boost ${boost.multiplier}×)` : ""} și te vreau în gașcă 🔥 Intră cu codul meu ${user.code} și ai ${5}% la primul bilet: ${link} ${f.tag} #reclamă`;
    const en = `I'm going to ${f.name}${boost ? ` (${boost.en}, ${boost.multiplier}× boost)` : ""} and I want you in the crew 🔥 Use my code ${user.code} for 5% off your first ticket: ${link} ${f.tag} #ad`;
    return { caption: lang === "en" ? en : ro, hook: lang === "en" ? "Join my crew" : "Intră în gașca mea", shots: lang === "en" ? ["You + crew, 3s cheer", "Show the QR on screen", "Point to the code"] : ["Tu + gașca, 3s de hype", "Arată QR-ul pe ecran", "Arată codul"], hashtags: [f.tag, lang === "en" ? "#ad" : "#reclamă"], source: "rules" };
  }
}

// ---------- 3. Post compliance check (rules + AI) ----------
const URL_RULES = {
  instagram: /^https:\/\/(www\.)?instagram\.com\/(p|reel|reels|stories|tv)\/[A-Za-z0-9_.\-/]+/i,
  tiktok: /^https:\/\/(www\.|vm\.|vt\.)?tiktok\.com\/[A-Za-z0-9_.@\-/]+/i,
};
export async function checkPost({ platform, url, caption, code, festival_id, link, lang }) {
  const f = festivalById(festival_id) || FESTIVALS[0];
  const c = String(caption || "");
  const rules = {
    url_ok: (URL_RULES[platform] || URL_RULES.instagram).test(String(url || "")),
    has_code: c.toUpperCase().includes(code.toUpperCase()) || String(url).toUpperCase().includes(code.toUpperCase()),
    has_link: !!link && c.includes(link.replace(/^https?:\/\//, "").split("/")[0]),
    has_tag: c.toLowerCase().includes(f.tag.toLowerCase()),
    has_disclosure: /#(ad|reclam[aă]|publicitate|sponsorizat|colaborare)(?![\p{L}\p{N}_])/iu.test(c),
  };
  let ai = null;
  if (aiEnabled() && c.trim()) {
    try {
      const { data, model } = await chatJSON(
        `You moderate fan posts for a festival referral program (fans share a personal referral code; a promotional tone is expected and fine).
Set "safe": false ONLY for real brand-safety problems: hate, harassment, sexual content, drug promotion, violence, impersonating the festival, or misleading claims (e.g. "free tickets for everyone", fake prices). Missing hashtags, missing disclosure, local/IP or short links are NOT safety issues: the deterministic_checks already cover them, do not repeat them as issues.
"score" (0-100) rates how authentic and engaging the post is. Return JSON {"safe": boolean, "score": 0-100, "issues_ro": [string], "issues_en": [string], "summary_ro": string, "summary_en": string}. Max 3 short issues, Romanian with diacritics.`,
        { platform, festival: f.name, required_code: code, required_hashtag: f.tag, caption: c.slice(0, 1200), deterministic_checks: rules },
        { maxTokens: 500, timeout: 20000 },
      );
      ai = { safe: data.safe !== false, score: clamp(Math.round(+data.score || 0), 0, 100), issues_ro: (data.issues_ro || []).slice(0, 4).map((x) => str(x, 160)), issues_en: (data.issues_en || []).slice(0, 4).map((x) => str(x, 160)), summary_ro: str(data.summary_ro, 200), summary_en: str(data.summary_en, 200), model };
    } catch (e) {
      ai = null;
    }
  }
  // Required: real post URL, the code or link, an ad disclosure (incentivized post), and no AI safety flag. The hashtag is recommended.
  const ok = rules.url_ok && (rules.has_code || rules.has_link) && rules.has_disclosure && (ai ? ai.safe : true);
  return { ok, rules, ai, hold_days: POST_HOLD_DAYS };
}

// ---------- 4. Personal welcome line after the two questions ----------
export async function welcomeLine({ name, lang, artist, genre, rec, referrer, discount }) {
  const fallback =
    lang === "en"
      ? `${name ? name + ", " : ""}your vibe fits ${rec.festival} · ${rec.en}${rec.multiplier > 1 ? ` (now ${rec.multiplier}× coins)` : ""}. ${discount ? `${discount}% off your first ticket is waiting.` : ""}`
      : `${name ? name + ", " : ""}vibe-ul tău se potrivește cu ${rec.festival} · ${rec.ro}${rec.multiplier > 1 ? ` (acum ${rec.multiplier}× coins)` : ""}. ${discount ? `Ai ${discount}% la primul bilet.` : ""}`;
  if (!aiEnabled()) return { line: fallback.trim(), source: "rules" };
  try {
    const { data, model } = await chatJSON(
      `Write one hype welcome line (max 150 chars) for a festival fan who just joined a friend's crew. Language: ${lang === "en" ? "English" : "Romanian with correct diacritics"}. Use their choices. Return JSON {"line": string}. No hashtags, max 1 emoji.`,
      { name, invited_by: referrer, favourite_artist: artist, favourite_genre: genre, recommended: `${rec.festival} ${lang === "en" ? rec.en : rec.ro}`, boost_multiplier: rec.multiplier, first_ticket_discount_pct: discount },
      { maxTokens: 200, timeout: 12000 },
    );
    return { line: str(data.line, 200) || fallback, source: "openai", model };
  } catch {
    return { line: fallback.trim(), source: "rules" };
  }
}

// ---------- 5. Sales accelerator copy: the offer fans see when a category is not selling ----------
// The radar and the bandit already chose the category, the kind and every number. The model only writes the offer
// for the crowd that category draws, and explains the decision. Numbers it invents are not used.
export async function writeOffer(ctx) {
  const system = `You write in-app offers for "Crew Engine", the fan crew program of two Romanian festival brands (Beach, Please! and Nibiru).
The sales radar found a category (a festival day or a themed festival) that is not bringing in money fast enough, and the engine launched an accelerator: an offer or a challenge for fans who post and bring friends.
Write the offer for the people this category draws. Use ONLY the numbers in "facts" (multiplier, coins, hours, goal, budget, pace). Never invent prices, discounts or free tickets.
Return JSON: {"title_ro": string (max 48 chars), "title_en": string (max 48), "body_ro": string (max 190), "body_en": string (max 190), "hook_ro": string (max 70, push notification), "hook_en": string (max 70), "why_ro": string (max 190, why the AI launched it, citing pace and lei per day), "why_en": string (max 190)}.
Romanian must use correct diacritics. Tone: Gen Z, energetic, no cringe. No emoji: the apps and the screens draw their own icons. Never target minors, never claim the fan works for the festival.`;
  const { data, model } = await chatJSON(system, ctx, { maxTokens: 900, timeout: 20000 });
  const out = {};
  for (const [k, n] of [["title", 60], ["body", 240], ["hook", 90], ["why", 240]])
    for (const l of ["ro", "en"]) {
      const v = str(data[k + "_" + l], n).trim();
      if (v) out[k + "_" + l] = v;
    }
  return { copy: out, model };
}

export function segmentsForPrompt() {
  return segmentsState();
}
export function recentRuns(n = 8) {
  return all("SELECT * FROM ai_runs ORDER BY id DESC LIMIT ?", n).map((r) => ({ ...r, output: JSON.parse(r.output) }));
}
