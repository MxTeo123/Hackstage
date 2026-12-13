import { ROOT } from "./env.js";
import express from "express";
import cookieParser from "cookie-parser";
import crypto from "node:crypto";
import os from "node:os";
import fs from "node:fs";
import path from "node:path";
import { run } from "./db.js";
import { SEGMENTS, HOST, POST_HOLD_DAYS, FRIEND_PCT, CREATOR_TIERS, FESTIVAL_IDS } from "./catalog.js";
import {
  bus, AppError, DAY, now, loadClock, shiftClock, resetClock, clockOffset, createUser, attachReferral, updateUser, getUser,
  findByCode, display, profile, festivalsState, activeQuestions, saveAnswer, shopFor, checkout, redeem, linkSocial, submitPost,
  runVerifier, verifyPost, removePost, posCharge, topup, refundTicket, recommend, emit,
} from "./engine.js";
import { stageStats, overview, usersList, postsList, wristbandsList, ticketsList, pollResults, segmentsState } from "./stats.js";
import { aiEnabled, generateCaption, checkPost, welcomeLine, recentRuns } from "./ai.js";
import { runPlan, applyPlan, clearAi, setRewardCost, setSlotSold, setQuestion, randomQuestions } from "./plans.js";
import { simulateFriends, simulateAds } from "./sim.js";
import { seedAll } from "./seed.js";
import { all, getSetting, setSetting } from "./db.js";
import { avatarInfo, startAvatar, pickAvatar, deleteAvatar, purgeOrphans, recentAvatars, AVATAR_DIR, FILE_RE } from "./avatar.js";
import { linkDevice, onDevice, listAccounts, createDemo } from "./accounts.js";
import { deckLive } from "./deck.js";
import { growthState, offers, joinAccel, onPost, settle, setCity, step, setSim, setAutopilot, scan, launchOn, stopAccel, resetGrowth } from "./growth.js";
import { CITIES } from "./catalog.js";

const PORT = Number(process.env.PORT || 4180);
const ADMIN_PIN = process.env.ADMIN_PIN || "0000";
const LAN = Object.values(os.networkInterfaces()).flat().find((i) => i && i.family === "IPv4" && !i.internal)?.address;
const DIST = path.join(ROOT, "dist");

// SITE_DOMAINS="hackstage.example.com,…": the engine answers on <domain>, the festival apps on bp.<domain> and
// nibiru.<domain>. The crew cookie is set on <domain>, so one account works in all three. The domain is matched
// against the host the visitor typed (X-Forwarded-Host from Caddy or from an app's /crew proxy).
const SITE_DOMAINS = (process.env.SITE_DOMAINS || "").split(",").map((d) => d.trim().toLowerCase()).filter(Boolean);
function siteDomain(req) {
  const h = String(req.hostname || "").toLowerCase();
  return SITE_DOMAINS.find((d) => h === d || h.endsWith("." + d)) || null;
}
const cookieOpts = (req, extra = {}) => {
  const domain = siteDomain(req);
  return { httpOnly: true, sameSite: "lax", secure: req.secure, path: "/", ...(domain ? { domain } : {}), ...extra };
};
const clearOpts = (req) => {
  const domain = siteDomain(req);
  return { path: "/", ...(domain ? { domain } : {}) };
};

function baseUrl(req) {
  const site = siteDomain(req);
  if (site) return "https://" + site;
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, "");
  const host = req.get("host") || `localhost:${PORT}`;
  if (/^(localhost|127\.0\.0\.1|\[::1\])(:|$)/.test(host) && LAN) return `http://${LAN}:${host.split(":")[1] || PORT}`;
  return `${req.protocol}://${host}`;
}

// ---------- festival apps (Beach, Please! / Nibiru) that embed the crew through their /crew proxy ----------
const APP_PORTS = { bp: 4178, nibiru: 4179 };
const APP_ENV = { bp: process.env.BP_URL, nibiru: process.env.NIBIRU_URL };
function appUrl(req, k) {
  const site = siteDomain(req);
  if (site) return `https://${k}.${site}`;
  if (APP_ENV[k]) return APP_ENV[k].replace(/\/$/, "");
  // LAN default only when the page itself is opened on the LAN (not through a tunnel or a domain)
  if (!process.env.PUBLIC_URL && LAN && new URL(baseUrl(req)).hostname === LAN) return `http://${LAN}:${APP_PORTS[k]}`;
  return null;
}
const reach = new Map();
async function reachable(url) {
  const c = reach.get(url);
  if (c && Date.now() - c.at < 15000) return c.ok;
  let ok = false;
  try {
    ok = (await fetch(url + "/", { signal: AbortSignal.timeout(1200) })).ok;
  } catch {}
  reach.set(url, { ok, at: Date.now() });
  return ok;
}
const JOIN_TARGETS = ["auto", "crew", "bp", "nibiru"];
// Where the room QR leads: a festival app (if it is running) or the Crew Engine's own join page.
async function joinLink(req, code = HOST.code) {
  const want = getSetting("join_target") || "auto";
  for (const k of want === "auto" ? ["bp"] : want === "crew" ? [] : [want]) {
    const u = appUrl(req, k);
    if (u && (await reachable(u))) return { want, target: k, url: `${u}/?ref=${encodeURIComponent(code)}` };
  }
  return { want, target: "crew", url: `${baseUrl(req)}/j/${code}` };
}
// A festival app may pass its own invite link (it must contain the user's code); otherwise the Crew Engine link is used.
function shareLink(req, u) {
  const l = req.body?.link;
  if (typeof l === "string" && l.length <= 200 && /^https?:\/\/[^\s"'<>]+$/.test(l) && l.toUpperCase().includes(u.code.toUpperCase())) return l;
  return `${baseUrl(req)}/j/${u.code}`;
}

// tiny in-memory rate limiter
const buckets = new Map();
function allow(key, max, windowMs) {
  const t = Date.now();
  const recent = (buckets.get(key) || []).filter((x) => t - x < windowMs);
  if (recent.length >= max) return false;
  recent.push(t);
  buckets.set(key, recent);
  return true;
}
setInterval(() => buckets.clear(), 6 * 3600e3).unref();

const app = express();
app.set("trust proxy", true);
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

const api = express.Router();
// the selfie for the chibi avatar is the only large body (the client sends ≤1024 px JPEG, a few hundred KB)
const jsonSmall = express.json({ limit: "32kb" });
const jsonPhoto = express.json({ limit: "6mb" });
api.use((req, res, next) => (req.method === "POST" && req.path === "/avatar" ? jsonPhoto : jsonSmall)(req, res, next), cookieParser());
api.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (req.method !== "GET" && req.get("x-crew") !== "1") return res.status(403).json({ error: "csrf" });
  req.user = getUser(req.cookies[process.env.PITCH==="1"?"pitch_sid":"crew_sid"]||"") || null;
  next();
});
import {installPitch} from "./pitch.js";
if(process.env.PITCH==="1")installPitch(app,api,baseUrl);
// one random id per browser: the account switcher lists only accounts opened in this browser
const DEVICE = "crew_dev";
function deviceId(req, res) {
  let d = req.cookies?.[DEVICE];
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(d || "")) {
    d = crypto.randomBytes(16).toString("base64url");
    req.cookies[DEVICE] = d;
    res.cookie(DEVICE, d, cookieOpts(req, { maxAge: 365 * DAY }));
  }
  return d;
}
const setSession = (req, res, id) => {
  res.cookie(process.env.PITCH==="1"?"pitch_sid":"crew_sid", id, cookieOpts(req, { maxAge: 60 * DAY }));
  linkDevice(deviceId(req, res), id);
};
const needUser = (req) => {
  if (!req.user) throw new AppError("no_session", 401);
  return req.user;
};
const limit = (req, name, max, windowMs) => {
  const key = name + ":" + (req.user?.id || req.ip);
  if (!allow(key, max, windowMs)) throw new AppError("rate_limited", 429);
};

// ---------- public ----------
api.get("/config", async (req, res) => {
  const base = baseUrl(req);
  const join = await joinLink(req);
  res.json({
    base, hostCode: HOST.code, joinUrl: join.url, join, apps: { bp: appUrl(req, "bp"), nibiru: appUrl(req, "nibiru") }, ai: aiEnabled(), model: aiEnabled() ? process.env.OPENAI_MODEL || "gpt-5.4-mini" : null,
    festivals: festivalsState().map((f) => ({ id: f.id, name: f.name, color: f.color, logo: f.logo, hero: f.hero, tag: f.tag, place: f.place, slots: f.slots.map((s) => ({ id: s.id, ro: s.ro, en: s.en, price: s.price, img: s.img, multiplier: s.multiplier, fill: s.fill, left: s.left, reason_ro: s.reason_ro, reason_en: s.reason_en, source: s.boost_source })) })),
    questions: activeQuestions(),
    segments: SEGMENTS.map((s) => ({ id: s.id, ro: s.ro, en: s.en })),
    rules: { friendPct: FRIEND_PCT, tiers: CREATOR_TIERS, holdDays: POST_HOLD_DAYS },
    avatars: avatarInfo(),
    // live sales accelerators: offers and challenges the AI launched where a category is not selling
    offers: offers(),
    cities: CITIES.map(({ id, ro, en }) => ({ id, ro, en })),
    now: now(), clockOffset: clockOffset(),
  });
});

// AI Sales Radar: pace per category, accelerators, what the engine learned, the national league (stage, deck, apps)
api.get("/growth", (req, res) => res.json(growthState()));
// the deck starts / stops the simulated market without the PIN: a run is 40 steps of demo data, then it stops by itself
api.post("/growth/sim", (req, res) => {
  limit(req, "sim", 20, 60e3);
  res.json(setSim(!!req.body?.on, { keep: true }));
});
api.post("/accel/:id/join", (req, res) => {
  const u = needUser(req);
  limit(req, "accel", 30, 60e3);
  joinAccel(u, req.params.id);
  settle();
  res.json(profile(getUser(u.id)));
});
api.post("/city", (req, res) => {
  const u = needUser(req);
  setCity(u, req.body?.city);
  res.json(profile(getUser(u.id)));
});

// the web deck (/deck): live vote, newcomers and counters for the rewards bar
api.get("/deck", (req, res) => {
  const scope = req.query.scope === "all" ? "all" : "room";
  res.json({ ...deckLive(scope), apps: { bp: appUrl(req, "bp"), nibiru: appUrl(req, "nibiru") }, base: baseUrl(req), hostCode: HOST.code });
});

api.get("/invite/:code", (req, res) => {
  const u = findByCode(req.params.code);
  res.json(u ? { valid: true, name: display(u), code: u.code } : { valid: false });
});

api.post("/join", (req, res) => {
  limit(req, "join", 240, 60e3);
  const { code, name, lang, seg, utm_source, utm_campaign } = req.body || {};
  const segment = SEGMENTS.some((s) => s.id === seg) ? seg : null;
  let u = req.user;
  let referral = null;
  if (!u) {
    u = createUser({ name, lang, segment, utm_source, utm_campaign, ref: code });
    setSession(req, res, u.id);
    referral = u.referred_by ? { ok: true } : code ? { ok: false, reason: "invalid_code" } : null;
  } else {
    if (code) referral = attachReferral(u, code);
    if (segment && !u.segment) run("UPDATE users SET segment=? WHERE id=?", segment, u.id);
    if (name || lang) u = updateUser(u, { name: name || undefined, lang });
  }
  // an app passes its festival: it gets only the questions it asks, in its order (Nibiru: music style first)
  const fest = FESTIVAL_IDS.includes(req.body?.festival_id) ? req.body.festival_id : null;
  res.json({ referral, profile: profile(getUser(u.id)), questions: activeQuestions(fest) });
});

api.post("/start", (req, res) => {
  limit(req, "join", 240, 60e3);
  if (req.body?.fresh) keepCurrent(req, res);
  let u = req.body?.fresh ? null : req.user;
  if (!u) {
    u = createUser({ name: req.body?.name, lang: req.body?.lang });
    setSession(req, res, u.id);
  } else if (req.body?.name) u = updateUser(u, { name: req.body.name });
  res.json(profile(getUser(u.id)));
});

api.post("/logout", (req, res) => {
  res.clearCookie("crew_sid", clearOpts(req));
  res.json({ ok: true });
});

// ---------- accounts on this device & demo accounts ----------
// the account in use is remembered on the device before switching away from it
const keepCurrent = (req, res) => req.user && linkDevice(deviceId(req, res), req.user.id);
api.get("/accounts", (req, res) => {
  keepCurrent(req, res);
  res.json({ accounts: listAccounts(req.cookies[DEVICE], req.user) });
});
api.post("/accounts/switch", (req, res) => {
  const u = findByCode(req.body?.code);
  if (!u || !(u.id === req.user?.id || onDevice(req.cookies[DEVICE], u.id))) throw new AppError("not_your_account", 403);
  keepCurrent(req, res);
  setSession(req, res, u.id);
  res.json(profile(u));
});
api.post("/accounts/new", (req, res) => {
  keepCurrent(req, res);
  res.clearCookie("crew_sid", clearOpts(req));
  res.json({ ok: true });
});
api.post("/demo", (req, res) => {
  limit(req, "demo", 12, 3600e3);
  keepCurrent(req, res);
  const u = createDemo(req.body || {});
  setSession(req, res, u.id);
  res.json(profile(u));
});

// ---------- chibi avatar ----------
api.post("/avatar", (req, res) => {
  const u = needUser(req);
  limit(req, "avatar", 6, 3600e3);
  const b = req.body || {};
  res.json({ job: startAvatar(u, { photo: b.photo, festival_id: b.festival_id, consent: b.consent, style: b.style }) });
});
api.post("/avatar/pick", (req, res) => {
  const u = needUser(req);
  pickAvatar(u, req.body?.img);
  res.json(profile(getUser(u.id)));
});
api.delete("/avatar", (req, res) => {
  const u = needUser(req);
  deleteAvatar(u);
  res.json(profile(getUser(u.id)));
});

api.get("/me", (req, res) => res.json(req.user ? profile(req.user) : { user: null }));
api.patch("/me", (req, res) => res.json(profile(updateUser(needUser(req), req.body || {}))));

api.post("/answer", (req, res) => {
  const u = needUser(req);
  saveAnswer(u, req.body?.question_id, req.body?.option_id, undefined, req.body?.festival_id);
  res.json({ ok: true, recommendation: recommend(getUser(u.id)) });
});

api.get("/shop", (req, res) => res.json(shopFor(req.user)));
api.post("/checkout", (req, res) => {
  const u = needUser(req);
  limit(req, "checkout", 20, 60e3);
  const order = checkout(u, req.body || {});
  settle();
  res.json({ order, profile: profile(getUser(u.id)) });
});
api.post("/redeem", (req, res) => {
  const u = needUser(req);
  res.json({ redemption: redeem(u, req.body || {}), profile: profile(getUser(u.id)) });
});
api.post("/social/link", (req, res) => {
  const u = needUser(req);
  linkSocial(u, req.body || {});
  res.json(profile(getUser(u.id)));
});
api.post("/posts", async (req, res) => {
  const u = needUser(req);
  limit(req, "post", 12, 3600e3);
  if (!u.social_handle) throw new AppError("link_social_first");
  const b = req.body || {};
  const link = shareLink(req, u);
  const checks = await checkPost({ platform: b.platform || u.social_platform, url: b.url, caption: b.caption, code: u.code, festival_id: b.festival_id, link, lang: u.lang });
  const post = submitPost(getUser(u.id), b, checks);
  const accel = onPost(getUser(u.id), post);
  res.json({ post, accel, profile: profile(getUser(u.id)) });
});
api.post("/ai/caption", async (req, res) => {
  const u = needUser(req);
  limit(req, "caption", 10, 3600e3);
  const votes = {};
  for (const a of all("SELECT question_id, option_id FROM answers WHERE user_id=?", u.id)) {
    const q = activeQuestions().concat().find((x) => x.id === a.question_id);
    const opt = q?.options.find((o) => o.id === a.option_id);
    if (a.question_id.startsWith("q_artist")) votes.artist = opt?.en || a.option_id;
    if (a.question_id === "q_genre") votes.genre = opt?.en || a.option_id;
  }
  const b = req.body || {};
  res.json(await generateCaption({ user: u, link: shareLink(req, u), festival_id: b.festival_id, kind: b.kind || "story", lang: b.lang === "en" ? "en" : "ro", votes }));
});
api.post("/ai/welcome", async (req, res) => {
  const u = needUser(req);
  limit(req, "welcome", 4, 3600e3);
  const p = profile(u);
  const qs = activeQuestions();
  const label = (qid) => {
    const q = qs.find((x) => x.id === qid) || null;
    return q?.options.find((o) => o.id === p.answers[qid])?.en || null;
  };
  res.json(await welcomeLine({ name: u.name, lang: req.body?.lang === "en" ? "en" : "ro", artist: label("q_artist") || label("q_artist_nb"), genre: label("q_genre"), rec: p.recommendation, referrer: p.referrer?.name, discount: p.discount.pct }));
});

api.get("/stage", async (req, res) => {
  const join = await joinLink(req);
  res.json({ ...stageStats(req.query.scope === "all" ? "all" : "room"), joinUrl: join.url, joinTarget: join.target });
});

api.get("/stream", (req, res) => {
  res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" });
  res.flushHeaders();
  res.write(`data: ${JSON.stringify({ type: "hello", at: now() })}\n\n`);
  const send = (e) => res.write(`data: ${JSON.stringify(e)}\n\n`);
  bus.on("change", send);
  const ping = setInterval(() => res.write(": ping\n\n"), 20000);
  req.on("close", () => {
    bus.off("change", send);
    clearInterval(ping);
  });
});

// ---------- admin ----------
const admin = express.Router();
admin.use((req, res, next) => {
  const a = Buffer.from(String(req.get("x-admin-pin") || ""));
  const b = Buffer.from(ADMIN_PIN);
  if (a.length === b.length && crypto.timingSafeEqual(a, b)) return next();
  res.status(401).json({ error: "admin_pin" });
});
admin.get("/ping", (req, res) => res.json({ ok: true }));
admin.get("/overview", async (req, res) => res.json({ ...overview(), clockOffset: clockOffset(), ai: aiEnabled(), joinUrl: (await joinLink(req)).url, base: baseUrl(req) }));
admin.get("/join-target", async (req, res) => {
  const apps = {};
  for (const k of ["bp", "nibiru"]) {
    const url = appUrl(req, k);
    apps[k] = { url, ok: url ? await reachable(url) : false };
  }
  res.json({ ...(await joinLink(req)), apps, crew: `${baseUrl(req)}/j/${HOST.code}` });
});
admin.post("/join-target", async (req, res) => {
  const t = req.body?.target;
  if (!JOIN_TARGETS.includes(t)) throw new AppError("bad_target");
  setSetting("join_target", t);
  reach.clear();
  emit("config");
  res.json(await joinLink(req));
});
admin.get("/users", (req, res) => res.json(usersList()));
admin.get("/posts", (req, res) => res.json(postsList()));
admin.get("/tickets", (req, res) => res.json(ticketsList()));
admin.get("/wristbands", (req, res) => res.json(wristbandsList()));
admin.get("/rewards", (req, res) => res.json(all("SELECT * FROM rewards ORDER BY sort").map((r) => ({ ...r, segments: JSON.parse(r.segments || "[]"), redeemed: all("SELECT COUNT(*) n FROM redemptions WHERE reward_id=?", r.id)[0].n }))));
admin.get("/questions", (req, res) => {
  const f = FESTIVAL_IDS.includes(req.query.festival) ? req.query.festival : null;
  res.json({ room: pollResults("room", false, f), all: pollResults("all", false, f) });
});
admin.get("/segments", (req, res) => res.json(segmentsState()));
admin.get("/ai/runs", (req, res) => res.json(recentRuns(10)));
admin.get("/avatars", (req, res) => res.json({ ...avatarInfo(), jobs: recentAvatars(24) }));

admin.post("/posts/:id/verify", (req, res) => res.json(verifyPost(req.params.id)));
admin.post("/posts/:id/remove", (req, res) => res.json(removePost(req.params.id)));
admin.patch("/rewards/:id", (req, res) => res.json(setRewardCost(req.params.id, req.body || {})));
admin.patch("/questions/:id", (req, res) => res.json(setQuestion(req.params.id, !!req.body?.active)));
admin.post("/questions/random", (req, res) => res.json(randomQuestions()));
admin.post("/pos", (req, res) => res.json(posCharge(req.body || {})));
admin.post("/topup", (req, res) => res.json(topup(req.body?.wristband_id, req.body?.amount)));
admin.post("/ai/plan", async (req, res) => {
  if (!allow("plan", 20, 3600e3)) throw new AppError("rate_limited", 429);
  res.json(await runPlan());
});
admin.post("/ai/apply", (req, res) => res.json(applyPlan(Number(req.body?.id))));
admin.post("/ai/clear", (req, res) => res.json(clearAi()));
admin.get("/growth", (req, res) => res.json(growthState()));
admin.post("/growth/step", (req, res) => res.json(step(req.body?.n)));
admin.post("/growth/sim", (req, res) => res.json(setSim(!!req.body?.on)));
admin.post("/growth/autopilot", (req, res) => res.json(setAutopilot(!!req.body?.on)));
admin.post("/growth/scan", (req, res) => {
  const a = scan();
  res.json({ launched: a ? a.id : null, kind: a?.kind ?? null, title_ro: a?.title_ro ?? null, title_en: a?.title_en ?? null });
});
admin.post("/growth/launch", (req, res) => {
  const b = req.body || {};
  const a = launchOn(String(b.festival_id || ""), String(b.slot_id || ""), b.kind ? String(b.kind) : null);
  res.json({ launched: a.id, kind: a.kind, title_ro: a.title_ro, title_en: a.title_en });
});
admin.post("/growth/:id/stop", (req, res) => res.json(stopAccel(req.params.id)));
admin.post("/clock", (req, res) => {
  const days = Math.max(-30, Math.min(30, Number(req.body?.days) || 0));
  shiftClock(days * DAY);
  const verified = runVerifier();
  res.json({ clockOffset: clockOffset(), now: now(), verified });
});
admin.post("/clock/reset", (req, res) => {
  resetClock();
  res.json({ clockOffset: 0, now: now() });
});
admin.post("/sim/friends", (req, res) => res.json(simulateFriends(req.body || {})));
admin.post("/sim/ads", (req, res) => res.json(simulateAds(req.body || {})));
admin.post("/sim/market", (req, res) => res.json(setSlotSold(req.body?.festival_id, req.body?.slot_id, req.body?.delta)));
admin.post("/tickets/:id/refund", (req, res) => res.json(refundTicket(req.params.id)));
admin.post("/impersonate", (req, res) => {
  const u = req.body?.code ? findByCode(req.body.code) : getUser(req.body?.user_id);
  if (!u) throw new AppError("not_found", 404);
  setSession(req, res, u.id);
  res.json({ ok: true, code: u.code });
});
admin.post("/reset", (req, res) => {
  resetGrowth();
  seedAll({ force: true });
  purgeOrphans();
  loadClock();
  emit("reset");
  res.json({ ok: true });
});

api.use("/admin", admin);
api.use((req, res) => res.status(404).json({ error: "not_found" }));
app.use("/api", api);

// generated chibi avatars (data/avatars); the festival apps reach them through their /crew/img proxy
app.get("/img/u/:file", (req, res) => {
  if (!FILE_RE.test(req.params.file)) return res.sendStatus(404);
  res.sendFile(path.join(AVATAR_DIR, req.params.file), { maxAge: "30d", immutable: true }, (err) => err && !res.headersSent && res.sendStatus(404));
});

// ---------- static client ----------
if (fs.existsSync(DIST)) {
  // the presentation is its own page (deck.html), not part of the React app
  app.get(["/deck", "/deck/"], (req, res) => res.set("Cache-Control", "no-cache").sendFile(path.join(DIST, "deck.html")));
  app.use("/assets", express.static(path.join(DIST, "assets"), { immutable: true, maxAge: "1y" }));
  app.use(express.static(DIST, { index: false, maxAge: "1h" }));
  app.use((req, res, next) => (req.method === "GET" ? res.sendFile(path.join(DIST, "index.html")) : next()));
} else {
  app.get("/", (req, res) => res.type("text").send("Client not built. Run: npm run build"));
}

app.use((err, req, res, next) => {
  if (err instanceof AppError) return res.status(err.status).json({ error: err.code, ...err.extra });
  if (err?.type === "entity.parse.failed") return res.status(400).json({ error: "bad_json" });
  if (err?.type === "entity.too.large") return res.status(413).json({ error: "too_large" });
  console.error(err);
  res.status(500).json({ error: "server_error" });
});

// ---------- boot ----------
const seeded = seedAll();
loadClock();
runVerifier();
setInterval(() => {
  try {
    runVerifier();
  } catch (e) {
    console.error(e);
  }
}, 15000).unref();

app.listen(PORT, "0.0.0.0", () => {
  const lan = process.env.PUBLIC_URL || (LAN ? `http://${LAN}:${PORT}` : `http://localhost:${PORT}`);
  console.log(`\n  Crew Engine ${seeded ? "(fresh demo data)" : ""}`);
  console.log(`  Local     http://localhost:${PORT}`);
  console.log(`  Network   ${lan}`);
  console.log(`  Join QR   ${lan}/j/${HOST.code}`);
  console.log(`  Stage     ${lan}/stage`);
  console.log(`  Admin     ${lan}/admin   (PIN: ${process.env.ADMIN_PIN ? "from ADMIN_PIN" : ADMIN_PIN})`);
  console.log(`  AI        ${aiEnabled() ? "OpenAI " + (process.env.OPENAI_MODEL || "gpt-5.4-mini") : "rules only (set OPENAI_API_KEY)"}\n`);
});
