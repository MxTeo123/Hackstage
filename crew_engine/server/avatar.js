// AI chibi avatars: the visitor uploads a selfie, accepts the terms, and gets a 3D chibi of themselves
// at Beach, Please! or Nibiru. It becomes their profile picture and the hero of their story card.
//
// Providers, first one configured wins:
//   higgsfield  HF_API_KEY_ID + HF_API_KEY_SECRET (or HF_CREDENTIALS="id:secret"); model HF_MODEL (default alibaba/qwen-image-3/edit)
//   openai      OPENAI_API_KEY; model OPENAI_IMAGE_MODEL (default gpt-image-2, then gpt-image-1)
//   mock        AVATAR_PROVIDER=mock (tests): returns a gallery chibi after a short delay
// AVATAR_PROVIDER=higgsfield|openai|none forces one. Nobody configured → only the ready-made gallery.
//
// Privacy: the selfie is never written to disk here. It lives in memory for the length of the job and is sent only to the
// provider. On Higgsfield the request asks for the shortest retention (1 h) and is deleted as soon as the result is saved.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ROOT } from "./env.js";
import { one, all, run, tx } from "./db.js";
import { AppError, newId, emit, activity, display, getUser } from "./engine.js";

export const CONSENT_VERSION = "2026-12-12";
const dbFile = process.env.DB_FILE || path.join(ROOT, "data", "crew.sqlite");
export const AVATAR_DIR =
  process.env.AVATAR_DIR || (dbFile === ":memory:" ? path.join(os.tmpdir(), "crew-avatars") : path.join(path.dirname(dbFile), "avatars"));
fs.mkdirSync(AVATAR_DIR, { recursive: true });
// Jobs from a previous run can never finish (the selfie lived only in that process's memory): close them so no
// phone keeps waiting on a spinner after a restart.
run("UPDATE avatars SET status='failed', error='interrupted', done_at=? WHERE status IN ('queued','working')", Date.now());

// ---------- ready-made gallery (public/img/chibi, fictional characters) ----------
export const GALLERY = {
  bp: ["bp-1", "bp-2", "bp-3", "bp-4", "bp-5", "bp-6"].map((id) => `/img/chibi/${id}.webp`),
  nibiru: ["nb-1", "nb-2", "nb-3", "nb-4", "nb-5", "nb-6"].map((id) => `/img/chibi/${id}.webp`),
};
const ALL_GALLERY = [...GALLERY.bp, ...GALLERY.nibiru];
export const isGallery = (p) => ALL_GALLERY.includes(p);
export const galleryPick = (i) => ALL_GALLERY[((i % ALL_GALLERY.length) + ALL_GALLERY.length) % ALL_GALLERY.length];
export const FILE_RE = /^[A-Za-z0-9_-]{6,24}\.(png|jpg|webp)$/;

// ---------- providers ----------
function hfCreds() {
  const c = process.env.HF_CREDENTIALS;
  if (c && c.includes(":")) return c;
  if (process.env.HF_API_KEY_ID && process.env.HF_API_KEY_SECRET) return `${process.env.HF_API_KEY_ID}:${process.env.HF_API_KEY_SECRET}`;
  return null;
}
const openaiOk = () => Boolean(process.env.OPENAI_API_KEY) && process.env.AI_DISABLED !== "1";
export function avatarProvider() {
  const f = process.env.AVATAR_PROVIDER;
  if (f === "mock") return "mock";
  if (f === "none") return null;
  if (f === "higgsfield") return hfCreds() ? "higgsfield" : null;
  if (f === "openai") return openaiOk() ? "openai" : null;
  if (hfCreds()) return "higgsfield";
  if (openaiOk()) return "openai";
  return null;
}
const hfModel = () => process.env.HF_MODEL || "alibaba/qwen-image-3/edit";
const oaModels = () => [...new Set([process.env.OPENAI_IMAGE_MODEL || "gpt-image-2", "gpt-image-1"])];
export function avatarInfo() {
  const provider = avatarProvider();
  return {
    provider,
    model: provider === "higgsfield" ? hfModel() : provider === "openai" ? oaModels()[0] : provider === "mock" ? "mock" : null,
    higgsfield: Boolean(hfCreds()),
    consent: CONSENT_VERSION,
    gallery: GALLERY,
  };
}

const SCENE = {
  bp: "Background: Beach, Please! festival at night on the Black Sea beach, a huge stage with neon lime-green and magenta lights, confetti and a blurred crowd. Give them a lime-green festival wristband.",
  nibiru: "Background: Nibiru Arena festival at night, pink and violet lights, cosmic planets and lasers, a blurred crowd. Give them a pink festival wristband.",
};
// the visitor picks the look: a 3D chibi or a flat Corporate Memphis character (same scene, same rules)
export const STYLES = ["chibi", "memphis"];
const LOOK = {
  chibi:
    "Turn the person in this photo into a cute 3D chibi character: big head, small body, glossy vinyl-toy figurine look, soft studio lighting, Pixar-like render. " +
    "Keep what makes them recognisable: face shape, skin tone, hairstyle and hair colour, facial hair, glasses and accessories. ",
  memphis:
    "Turn the person in this photo into an exaggerated Corporate Memphis flat vector character (absurdly long noodle limbs, tiny head, lavender, coral or teal skin) " +
    "blended with a polished explainer-animation look (soft gradients, glow, rim light, floating particles) and subtle paper grain; flat shapes, no outlines. " +
    "Keep what makes them recognisable: hairstyle and hair colour, facial hair, glasses, accessories and the colours of their clothes. ",
};
const prompt = (fid, style) =>
  (LOOK[style] || LOOK.chibi) +
  "Head-and-shoulders portrait, centered, smiling, looking at the camera, wearing a festival outfit. " +
  SCENE[fid] +
  " No text, no letters, no logos, no watermark.";

// ---------- input check: a real JPEG/PNG/WebP, 2 KB – 4 MB ----------
export function parsePhoto(dataUrl) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ""));
  if (!m) throw new AppError("bad_photo");
  const buf = Buffer.from(m[2], "base64");
  if (buf.length < 2000 || buf.length > 4 * 1024 * 1024) throw new AppError("bad_photo_size");
  const ok =
    m[1] === "image/jpeg"
      ? buf[0] === 0xff && buf[1] === 0xd8
      : m[1] === "image/png"
        ? buf.subarray(1, 4).toString() === "PNG"
        : buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP";
  if (!ok) throw new AppError("bad_photo");
  return { buf, mime: m[1] };
}

// ---------- jobs ----------
const MAX_PARALLEL = Number(process.env.AVATAR_PARALLEL || 3);
let active = 0;
const queue = [];
function pump() {
  while (active < MAX_PARALLEL && queue.length) {
    const fn = queue.shift();
    active++;
    fn().finally(() => {
      active--;
      pump();
    });
  }
}
const publicJob = (j) => (j ? { id: j.id, status: j.status, festival_id: j.festival_id, provider: j.provider, error: j.error, created_at: j.created_at, done_at: j.done_at } : null);
export const lastJob = (uid) => publicJob(one("SELECT * FROM avatars WHERE user_id=? ORDER BY created_at DESC LIMIT 1", uid));

export function startAvatar(u, { photo, festival_id, consent, style }) {
  if (consent !== CONSENT_VERSION) throw new AppError("consent_required");
  const provider = avatarProvider();
  if (!provider) throw new AppError("avatar_unavailable", 503);
  const fid = festival_id === "nibiru" ? "nibiru" : "bp";
  const { buf, mime } = parsePhoto(photo);
  const t = Date.now();
  if (one("SELECT 1 FROM avatars WHERE user_id=? AND status IN ('queued','working') AND created_at > ?", u.id, t - 10 * 60e3)) throw new AppError("avatar_busy", 409);
  if (one("SELECT COUNT(*) n FROM avatars WHERE user_id=? AND created_at > ?", u.id, t - 864e5).n >= Number(process.env.AVATAR_USER_DAILY || 5))
    throw new AppError("avatar_limit", 429);
  if (one("SELECT COUNT(*) n FROM avatars WHERE created_at > ?", t - 864e5).n >= Number(process.env.AVATAR_DAILY_CAP || 300)) throw new AppError("avatar_cap", 429);
  const job = { id: newId(9), user_id: u.id, festival_id: fid, provider, status: "queued", created_at: t, style: STYLES.includes(style) ? style : "chibi" };
  tx(() => {
    run("INSERT INTO avatars(id,user_id,festival_id,provider,status,created_at) VALUES(?,?,?,?,?,?)", job.id, u.id, fid, provider, "queued", t);
    run("UPDATE users SET consent_at=? WHERE id=?", t, u.id);
  });
  queue.push(() => runJob(job, buf, mime));
  pump();
  return publicJob(job);
}

async function runJob(job, buf, mime) {
  run("UPDATE avatars SET status='working', started_at=? WHERE id=?", Date.now(), job.id);
  try {
    const out = job.provider === "higgsfield" ? await viaHiggsfield(buf, mime, job) : job.provider === "openai" ? await viaOpenAI(buf, mime, job) : await viaMock(job);
    const file = `${job.id}.${out.ext}`;
    fs.writeFileSync(path.join(AVATAR_DIR, file), out.bytes);
    const url = `/img/u/${file}`;
    const u = getUser(job.user_id);
    if (!u) return fs.rmSync(path.join(AVATAR_DIR, file), { force: true });
    tx(() => {
      run("UPDATE avatars SET status='done', file=?, model=?, done_at=? WHERE id=?", file, out.model, Date.now(), job.id);
      dropFile(u.avatar);
      run("UPDATE users SET avatar=?, avatar_fest=? WHERE id=?", url, job.festival_id, u.id);
      const fest = job.festival_id === "nibiru" ? "Nibiru" : "Beach, Please!";
      activity("avatar", u.id, `${display(u)} și-a făcut chibi-ul de ${fest}`, `${display(u)} made their ${fest} chibi`, u.is_seed);
    });
    emit("avatar");
  } catch (e) {
    const code = e instanceof AppError ? e.code : String(e.message || e).slice(0, 160);
    console.warn(`[avatar] ${job.provider} job ${job.id} failed: ${code}`);
    run("UPDATE avatars SET status='failed', error=?, done_at=? WHERE id=?", code, Date.now(), job.id);
    emit("avatar");
  } finally {
    buf.fill(0);
  }
}

function dropFile(url) {
  const m = /^\/img\/u\/(.+)$/.exec(url || "");
  if (m && FILE_RE.test(m[1])) fs.rmSync(path.join(AVATAR_DIR, m[1]), { force: true });
}

export function pickAvatar(u, img) {
  if (!isGallery(img)) throw new AppError("bad_avatar");
  dropFile(u.avatar);
  run("UPDATE users SET avatar=?, avatar_fest=? WHERE id=?", img, img.includes("/nb-") ? "nibiru" : "bp", u.id);
  emit("avatar");
}
export function deleteAvatar(u) {
  dropFile(u.avatar);
  run("UPDATE users SET avatar=NULL, avatar_fest=NULL WHERE id=?", u.id);
  for (const a of all("SELECT file FROM avatars WHERE user_id=? AND file IS NOT NULL", u.id)) if (FILE_RE.test(a.file)) fs.rmSync(path.join(AVATAR_DIR, a.file), { force: true });
  run("UPDATE avatars SET file=NULL WHERE user_id=?", u.id);
  emit("avatar");
}
// files of users that no longer exist (after a demo reset)
export function purgeOrphans() {
  const keep = new Set(all("SELECT avatar FROM users WHERE avatar LIKE '/img/u/%'").map((r) => r.avatar.slice(7)));
  for (const f of fs.readdirSync(AVATAR_DIR)) if (FILE_RE.test(f) && !keep.has(f)) fs.rmSync(path.join(AVATAR_DIR, f), { force: true });
}
export const recentAvatars = (n = 24) =>
  all("SELECT a.*, u.name, u.code, u.avatar FROM avatars a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.created_at DESC LIMIT ?", n).map((a) => ({
    ...publicJob(a),
    model: a.model,
    name: a.name || a.code,
    img: a.status === "done" && a.file ? `/img/u/${a.file}` : null,
    ms: a.done_at && a.started_at ? a.done_at - a.started_at : null,
  }));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const extOf = (type) => (/png/.test(type) ? "png" : /webp/.test(type) ? "webp" : "jpg");
const extOfMime = (m) => (m === "image/png" ? "png" : m === "image/webp" ? "webp" : "jpg");

// ---------- Higgsfield (https://docs.higgsfield.ai) ----------
const HF = "https://api.higgsfield.ai";
async function hfJson(r) {
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`hf_http_${r.status}${j.detail ? ": " + String(j.detail).slice(0, 80) : j.code ? ": " + j.code : ""}`);
  return j;
}
async function viaHiggsfield(buf, mime, job) {
  const auth = { Authorization: `Key ${hfCreds()}` };
  // 1. temporary upload → public URL the model can read
  const up = await hfJson(
    await fetch(`${HF}/files/generate-upload-url`, {
      method: "POST",
      headers: { ...auth, "Content-Type": "application/json" },
      body: JSON.stringify({ content_type: mime }),
      signal: AbortSignal.timeout(20000),
    }),
  );
  const put = await fetch(up.upload_url, { method: "PUT", headers: up.upload_headers || { "Content-Type": mime }, body: buf, signal: AbortSignal.timeout(60000) });
  if (!put.ok) throw new Error(`hf_upload_${put.status}`);
  // 2. submit the edit
  const model = hfModel();
  const sub = await hfJson(
    await fetch(`${HF}/${model}`, {
      method: "POST",
      headers: { ...auth, "Content-Type": "application/json", "Idempotency-Key": job.id, "Hf-Expires-After": "3600" },
      body: JSON.stringify({ prompt: prompt(job.festival_id, job.style), image_urls: [up.public_url], resolution: "1k", aspect_ratio: "1:1" }),
      signal: AbortSignal.timeout(30000),
    }),
  );
  run("UPDATE avatars SET ext_id=?, model=? WHERE id=?", sub.request_id, model, job.id);
  const statusUrl = sub.status_url || `${HF}/requests/${sub.request_id}/status`;
  // 3. poll: 2 s growing to 10 s, up to 4 minutes
  let wait = 2000;
  const deadline = Date.now() + 240e3;
  let st;
  for (;;) {
    await sleep(wait + Math.random() * 400);
    wait = Math.min(10000, wait * 1.5);
    const r = await fetch(statusUrl, { headers: auth, signal: AbortSignal.timeout(20000) }).catch(() => null);
    if (!r) continue;
    if (r.status === 401 || r.status === 404) throw new Error(`hf_status_${r.status}`);
    if (!r.ok) continue;
    st = await r.json();
    if (st.status === "completed") break;
    if (["failed", "nsfw", "canceled"].includes(st.status)) throw new Error(`hf_${st.status}`);
    if (Date.now() > deadline) {
      fetch(`${HF}/requests/${sub.request_id}/cancel`, { method: "POST", headers: auth }).catch(() => {});
      throw new Error("hf_timeout");
    }
  }
  const url = st.images?.[0]?.url;
  if (!url) throw new Error("hf_no_image");
  const img = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!img.ok) throw new Error(`hf_download_${img.status}`);
  const bytes = Buffer.from(await img.arrayBuffer());
  // 4. we keep our copy; remove theirs now
  fetch(`${HF}/requests/${sub.request_id}`, { method: "DELETE", headers: auth }).catch(() => {});
  return { bytes, ext: extOf(img.headers.get("content-type") || url), model };
}

// ---------- OpenAI image edit ----------
async function viaOpenAI(buf, mime, job) {
  let last;
  for (const model of oaModels()) {
    for (const small of [true, false]) {
      const fd = new FormData();
      fd.append("model", model);
      fd.append("prompt", prompt(job.festival_id, job.style));
      fd.append("size", "1024x1024");
      fd.append("quality", "medium");
      if (small) {
        fd.append("output_format", "webp");
        fd.append("output_compression", "85");
      }
      fd.append("image", new Blob([buf], { type: mime }), "photo." + extOfMime(mime));
      try {
        const r = await fetch("https://api.openai.com/v1/images/edits", {
          method: "POST",
          headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
          body: fd,
          signal: AbortSignal.timeout(180e3),
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw Object.assign(new Error(j.error?.message || `HTTP ${r.status}`), { param: j.error?.param, status: r.status });
        const b64 = j.data?.[0]?.b64_json;
        if (!b64) throw new Error("openai_no_image");
        run("UPDATE avatars SET model=? WHERE id=?", model, job.id);
        return { bytes: Buffer.from(b64, "base64"), ext: small ? "webp" : "png", model };
      } catch (e) {
        last = e;
        console.warn(`[avatar] openai ${model}${small ? " webp" : ""}: ${e.message}`);
        if (e.status === 400 && /moderation|safety/i.test(e.message)) throw new Error("openai_safety");
        // only retry without output_format when that parameter was the problem
        if (!(small && e.status === 400 && /output_(format|compression)/.test(e.param || e.message))) break;
      }
    }
  }
  throw last;
}

// ---------- mock (tests) ----------
async function viaMock(job) {
  await sleep(150);
  const src = path.join(ROOT, "public", GALLERY[job.festival_id][0]);
  return { bytes: fs.readFileSync(src), ext: "webp", model: "mock" };
}
