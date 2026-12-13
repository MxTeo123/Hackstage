// Seeds the catalog and a believable two-week history, built by running the real engine functions.
import { run, one, all, wipe, setSetting, getSetting, MIGRATED } from "./db.js";
import { FESTIVALS, REWARDS, QUESTIONS, SEGMENTS, HOST, GENRE_SEGMENT } from "./catalog.js";
import { galleryPick } from "./avatar.js";
import { seedGrowth, ensureGrowth } from "./growth.js";
import {
  createUser, checkout, saveAnswer, linkSocial, submitPost, runVerifier, redeem, posCharge,
  festivalsState, getUser, DAY, resetClock, now,
} from "./engine.js";

const NAMES = "Ana Bogdan Ioana Mihai Andreea Radu Elena Vlad Maria Alex Diana Cosmin Irina Tudor Bianca Matei Raluca Ștefan Larisa Darius Sara Luca Carla Victor Denisa Sebi Teodora Paul Miruna Robert Alina Eric Delia Andrei Iulia Mara David Roxana Gabi Sonia Rareș Lorena Horia Ilinca Toma Ema Filip Anca Ovidiu Medeea Cristi Nora".split(" ");

function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pickW = (r, entries) => {
  const tot = entries.reduce((a, [, w]) => a + w, 0);
  let x = r() * tot;
  for (const [v, w] of entries) if ((x -= w) <= 0) return v;
  return entries[entries.length - 1][0];
};
// demo votes: who the crowd wants next year, and the music each app's crowd leans to
export const VOTE_W = {
  bp: { artist: ["q_artist", [["kendrick", 27], ["drake", 24], ["tyler", 19], ["metro", 16], ["doechii", 14]]], genre: [["hiphop", 46], ["techno", 14], ["house", 13], ["pop", 15], ["other", 12]] },
  nibiru: { artist: ["q_artist_nb", [["fredagain", 25], ["badbunny", 22], ["peggygou", 19], ["imaginedragons", 17], ["straykids", 17]]], genre: [["hiphop", 12], ["techno", 29], ["house", 24], ["pop", 21], ["other", 14]] },
};
// 3 of 5 seeded people answered in the Beach, Please! app, 2 of 5 in Nibiru
const seedFest = (i) => (i % 5 < 3 ? "bp" : "nibiru");
// a festival's own question is only asked in that festival's app
const fits = (qid, fest) => {
  const f = QUESTIONS.find((q) => q.id === qid)?.festival;
  return !f || f === fest;
};
const OTHER_W = {
  q_artist_ro: [["rava", 22], ["puya", 26], ["deliric", 24], ["satra", 16], ["ukboys", 12]],
  q_nibiru: [["galaxia", 30], ["nebula", 22], ["rock", 14], ["kpop", 18], ["stardust", 16]],
  q_perk: [["food", 30], ["fastlane", 22], ["merch", 12], ["vip", 14], ["cross", 22]],
};

export function seedCatalog() {
  FESTIVALS.forEach((f) =>
    f.slots.forEach((s, i) =>
      run("INSERT OR REPLACE INTO slots(festival_id,id,ro,en,capacity,base_sold,price,img,sort) VALUES(?,?,?,?,?,?,?,?,?)", f.id, s.id, s.ro, s.en, s.capacity, s.base_sold, s.price, s.img, i),
    ),
  );
  REWARDS.forEach((r, i) =>
    run(
      "INSERT OR REPLACE INTO rewards(id,festival_id,scope,pay_from,kind,track,ro,en,dro,den,base_cost,cost,amount,pct,cap,category,segments,img,active,sort) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?)",
      r.id, r.festival_id, r.scope, r.pay_from || null, r.kind, r.track, r.ro, r.en, r.dro, r.den, r.base_cost, r.base_cost, r.amount || null, r.pct || null, r.cap || null, r.category || null, JSON.stringify(r.segments || []), r.img, i,
    ),
  );
  QUESTIONS.forEach((q) => run("INSERT OR REPLACE INTO questions(id,ro,en,options,active,sort,festival) VALUES(?,?,?,?,?,?,?)", q.id, q.ro, q.en, JSON.stringify(q.options), q.active, q.sort, q.festival));
  const share = Math.floor(100 / SEGMENTS.length);
  SEGMENTS.forEach((s, i) =>
    run(
      "INSERT OR REPLACE INTO segments(id,ro,en,affinity,prefers,spend,impressions,clicks,joins,purchases,share,channel) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
      s.id, s.ro, s.en, s.affinity, JSON.stringify(s.prefers), s.spend, s.impressions, s.clicks, s.joins, s.purchases, i === 0 ? 100 - share * (SEGMENTS.length - 1) : share, "meta",
    ),
  );
}

function pickSlot(r, fest) {
  // Buyers lean toward boosted slots (that is the point of the boosts) and their taste.
  const entries = fest.flatMap((f) => f.slots.filter((s) => s.left > 0).map((s) => [[f.id, s.id], (f.id === "bp" ? 1.4 : 1) * (0.6 + s.multiplier * 0.7)]));
  return pickW(r, entries);
}

export function seedHistory() {
  const r = rng(2026);
  const T0 = Date.now() - 14 * DAY;
  const host = createUser({ id: HOST.id, name: HOST.name, lang: "ro", is_seed: 1, at: T0 });
  run("UPDATE users SET code=? WHERE id=?", HOST.code, host.id);
  linkSocial(getUser(host.id), { platform: "instagram", handle: "hackstage.crew" }, T0);

  const users = [];
  const events = [];
  let t = T0 + DAY;
  NAMES.forEach((name, i) => {
    t += (12.5 * DAY) / NAMES.length;
    const at = Math.round(t + r() * 3600e3);
    events.push({ at, kind: "user", i, name });
  });
  events.push({ at: Date.now() - 2 * DAY - 3 * 3600e3, kind: "hostpost" });
  events.sort((a, b) => a.at - b.at);

  for (const ev of events) {
    runVerifier(ev.at);
    if (ev.kind === "hostpost") {
      submitPost(getUser("host"), { platform: "instagram", kind: "reel", url: "https://www.instagram.com/reel/HACKSTAGE26/", caption: `Intrați în crew-ul HackStage cu codul HACK și luați 5% la primul bilet #BeachPleaseCrew #reclamă`, festival_id: "bp" }, { ok: true, rules: { url_ok: true, has_code: true, has_tag: true, has_disclosure: true }, ai: null, seeded: true }, ev.at);
      continue;
    }
    const { i, name, at } = ev;
    const segment = pickW(r, [["hiphop", 30], ["ravers", 18], ["foodies", 12], ["squad", 18], ["students", 16], ["premium", 6]]);
    // first 6 are roots invited by HACK, the rest are invited by earlier users (preferring early adopters)
    let ref = null;
    if (i < 6) ref = "HACK";
    else if (r() < 0.86 && users.length) ref = users[Math.floor(Math.pow(r(), 1.8) * users.length)].code;
    const u = createUser({ name, lang: r() < 0.8 ? "ro" : "en", segment, utm_source: pickW(r, [["instagram", 5], ["tiktok", 4], ["meta_ads", 3], ["qr", 2]]), ref, is_seed: 1, at });
    users.push(getUser(u.id));
    if (r() < 0.92) {
      const fest = seedFest(i);
      const [qa, aw] = VOTE_W[fest].artist;
      saveAnswer(u, qa, pickW(r, aw), at + 60e3, fest);
      saveAnswer(u, "q_genre", pickW(r, VOTE_W[fest].genre), at + 90e3, fest);
      for (const [q, w] of Object.entries(OTHER_W)) if (r() < 0.6 && fits(q, fest)) saveAnswer(u, q, pickW(r, w), at + 120e3, fest);
    }
    // creators: some link Instagram/TikTok and post before buying
    if (i < 14 && r() < 0.7) {
      const platform = r() < 0.7 ? "instagram" : "tiktok";
      linkSocial(getUser(u.id), { platform, handle: name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "") + "." + Math.floor(r() * 90 + 10) }, at + 1800e3);
      const postAt = at + 3600e3;
      const url = platform === "instagram" ? `https://www.instagram.com/reel/${u.code.replace("-", "")}/` : `https://www.tiktok.com/@${name.toLowerCase()}/video/${Math.floor(r() * 1e12)}`;
      submitPost(getUser(u.id), { platform, kind: pickW(r, [["story", 3], ["reel", 3], ["ugc", 2], ["post", 1]]), url, caption: `Hai în gașca mea la festival! Cod ${u.code} #BeachPleaseCrew #reclamă`, festival_id: r() < 0.6 ? "bp" : "nibiru" }, { ok: true, rules: { url_ok: true, has_code: true, has_tag: true, has_disclosure: true }, ai: null, seeded: true }, postAt);
    }
    // ~62% buy; creators with friends buy later so their tier discount can apply
    if (r() < 0.62) {
      const buyAt = Math.min(Date.now() - 600e3, at + Math.round(r() * 2.5 * DAY) + 3600e3);
      runVerifier(buyAt);
      const [festival_id, slot_id] = pickSlot(r, festivalsState());
      try {
        checkout(getUser(u.id), { festival_id, slot_id, qty: r() < 0.25 ? 2 : 1 }, { at: buyAt, is_seed: 1 });
      } catch {}
    }
  }
  runVerifier(Date.now());

  // Some holders spend coins in the shop, and some wristbands are used at food trucks.
  for (const u of all("SELECT u.* FROM users u WHERE u.is_seed=1 AND u.id!='host'")) {
    const fresh = getUser(u.id);
    for (const reward_id of ["bp_food30", "nb_beer", "bp_merch30", "nb_hype"]) {
      try {
        if (r() < 0.5) redeem(fresh, { reward_id }, Date.now() - Math.round((0.5 + r() * 5) * DAY));
      } catch {}
    }
  }
  const wbs = all("SELECT w.id FROM wristbands w JOIN users u ON u.id=w.user_id WHERE u.is_seed=1 LIMIT 12");
  for (const w of wbs) {
    try {
      posCharge({ wristband_id: w.id, vendor: pickW(r, [["Burger Bros", 3], ["Pizza Lab", 2], ["Smoothie Bar", 1], ["Merch Stand", 1]]), category: r() < 0.8 ? "food" : "merch", amount: Math.round(25 + r() * 60) }, Date.now() - Math.round((0.1 + r() * 4) * DAY));
    } catch {}
  }
  // history was generated phase by phase; renumber the feed so it reads in time order
  run("CREATE TEMP TABLE act_sorted AS SELECT type,user_id,ro,en,is_seed,created_at FROM activity ORDER BY created_at, id");
  run("DELETE FROM activity");
  run("INSERT INTO activity(type,user_id,ro,en,is_seed,created_at) SELECT type,user_id,ro,en,is_seed,created_at FROM act_sorted ORDER BY rowid");
  run("DROP TABLE act_sorted");
}

// every seeded and simulated person gets a chibi from the ready-made gallery (stable per person)
export function seedAvatars() {
  const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);
  for (const u of all("SELECT id FROM users WHERE is_seed IN (1,2) AND avatar IS NULL")) {
    const img = galleryPick(u.id === HOST.id ? 1 : Math.abs(hash(u.id)));
    run("UPDATE users SET avatar=?, avatar_fest=? WHERE id=?", img, img.includes("/nb-") ? "nibiru" : "bp", u.id);
  }
}

// question texts, options and festivals follow the catalog on every boot; the active flags set in admin stay
export function syncQuestions() {
  for (const q of QUESTIONS)
    run(
      "INSERT INTO questions(id,ro,en,options,active,sort,festival) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET ro=excluded.ro, en=excluded.en, options=excluded.options, sort=excluded.sort, festival=excluded.festival",
      q.id, q.ro, q.en, JSON.stringify(q.options), q.active, q.sort, q.festival,
    );
}

// A database from before per-festival votes: demo and simulated people get fresh answers to the new questions
// (written directly, so no "voted" lines flood the live feed); people from the room keep theirs, counted for Beach, Please!.
export function migrateAnswers() {
  const people = all("SELECT DISTINCT u.id, u.created_at FROM users u JOIN answers a ON a.user_id=u.id WHERE u.is_seed IN (1,2) ORDER BY u.created_at");
  people.forEach((p, i) => {
    const r = rng(i + 77);
    const fest = seedFest(i);
    const [qa, aw] = VOTE_W[fest].artist;
    const genre = pickW(r, VOTE_W[fest].genre);
    const seed = one("SELECT is_seed FROM users WHERE id=?", p.id).is_seed;
    run("DELETE FROM answers WHERE user_id=? AND question_id IN ('q_artist','q_genre','q_artist_nb')", p.id);
    run("INSERT INTO answers(user_id,question_id,option_id,is_seed,created_at,festival_id) VALUES(?,?,?,?,?,?)", p.id, qa, pickW(r, aw), seed, p.created_at + 60e3, fest);
    run("INSERT INTO answers(user_id,question_id,option_id,is_seed,created_at,festival_id) VALUES(?,?,?,?,?,?)", p.id, "q_genre", genre, seed, p.created_at + 90e3, fest);
    run("DELETE FROM answers WHERE user_id=? AND question_id IN (SELECT id FROM questions WHERE festival IS NOT NULL AND festival!=?)", p.id, fest);
    run("UPDATE answers SET festival_id=? WHERE user_id=? AND festival_id IS NULL", fest, p.id);
    run("UPDATE users SET taste=?, segment=COALESCE(segment, ?) WHERE id=?", genre, GENRE_SEGMENT[genre] || null, p.id);
  });
  run("UPDATE answers SET festival_id='bp' WHERE festival_id IS NULL");
  return people.length;
}

export function seedAll({ force = false } = {}) {
  if (!force && getSetting("seeded_at")) {
    syncQuestions();
    if (MIGRATED.answers) migrateAnswers();
    seedAvatars();
    ensureGrowth();
    return false;
  }
  wipe();
  resetClock();
  seedCatalog();
  seedHistory();
  seedAvatars();
  seedGrowth();
  setSetting("seeded_at", Date.now());
  return true;
}
