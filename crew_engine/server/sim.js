// Demo simulators for the admin console. Simulated people are flagged is_seed=2 (kept out of "room" stats).
import { all, run } from "./db.js";
import { createUser, saveAnswer, checkout, festivalsState, findByCode, getUser, AppError } from "./engine.js";
import { SEGMENTS } from "./catalog.js";
import { galleryPick } from "./avatar.js";
import { VOTE_W } from "./seed.js";
import { pickCity } from "./growth.js";

const NAMES = "Ada Bia Cezar Dani Eva Fabi Geo Ilie Jojo Kira Leo Mira Nae Oana Pia Rux Sami Tia Uli Vali".split(" ");
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const pickW = (entries) => {
  const tot = entries.reduce((a, [, w]) => a + w, 0);
  let x = Math.random() * tot;
  for (const [v, w] of entries) if ((x -= w) <= 0) return v;
  return entries[entries.length - 1][0];
};

function simulatePerson({ refCode, segment, buyRate, utm_source = "sim" }) {
  const u = createUser({ name: pick(NAMES) + " " + Math.floor(Math.random() * 90 + 10), lang: Math.random() < 0.7 ? "ro" : "en", segment, utm_source, ref: refCode, is_seed: 2 });
  const img = galleryPick(Math.floor(Math.random() * 12));
  run("UPDATE users SET avatar=?, avatar_fest=?, city=? WHERE id=?", img, img.includes("/nb-") ? "nibiru" : "bp", pickCity(), u.id);
  // simulated people answer in one of the two apps, with that app's crowd taste
  const fest = Math.random() < 0.55 ? "bp" : "nibiru";
  const [qa, aw] = VOTE_W[fest].artist;
  saveAnswer(u, qa, pickW(aw), undefined, fest);
  saveAnswer(u, "q_genre", pickW(VOTE_W[fest].genre), undefined, fest);
  if (Math.random() < buyRate) {
    const fest = festivalsState();
    const seg = SEGMENTS.find((s) => s.id === getUser(u.id).segment);
    const entries = fest.flatMap((f) => f.slots.filter((s) => s.left > 0).map((s) => [[f.id, s.id], (seg?.affinity === f.id ? 1.6 : 1) * (0.5 + s.multiplier)]));
    const [festival_id, slot_id] = pickW(entries);
    return { user: u, order: checkout(getUser(u.id), { festival_id, slot_id }, { is_seed: 2 }) };
  }
  return { user: u, order: null };
}

export function simulateFriends({ n = 3, referrer_code = "HACK", buy_rate = 0.8 }) {
  n = Math.max(1, Math.min(25, Number(n) || 3));
  const ref = findByCode(referrer_code);
  if (!ref) throw new AppError("invalid_code", 404);
  const out = [];
  for (let i = 0; i < n; i++) out.push(simulatePerson({ refCode: ref.code, buyRate: buy_rate }));
  return { created: out.length, bought: out.filter((x) => x.order).length, coins: out.reduce((a, x) => a + (x.order?.award?.coins || 0), 0) };
}

export function simulateAds({ segment, n = 10, referrer_code = "HACK" }) {
  if (!SEGMENTS.find((s) => s.id === segment)) throw new AppError("unknown_segment");
  n = Math.max(1, Math.min(40, Number(n) || 10));
  const share = all("SELECT share FROM segments WHERE id=?", segment)[0]?.share || 15;
  const out = [];
  for (let i = 0; i < n; i++) out.push(simulatePerson({ refCode: referrer_code, segment, buyRate: 0.25 + share / 200, utm_source: "meta_ads" }));
  return { created: out.length, bought: out.filter((x) => x.order).length };
}
