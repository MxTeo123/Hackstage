// Generates the ready-made chibi gallery (fictional characters, no real people) with the OpenAI image API.
// Usage: node --env-file=.env scripts/make-chibis.mjs [only-id ...]
// Output: public/img/chibi/<id>.webp (512 px, converted with cwebp) — used by people who skip the photo upload,
// by demo accounts and by the seeded crowd.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const KEY = process.env.OPENAI_API_KEY;
if (!KEY) throw new Error("OPENAI_API_KEY missing (run with --env-file=.env)");
const MODEL = process.env.OPENAI_IMAGE_MODEL || "gpt-image-2";
const OUT = path.join(import.meta.dirname, "..", "public", "img", "chibi");
fs.mkdirSync(OUT, { recursive: true });

const STYLE =
  "Cute 3D chibi character: big head, small body, glossy vinyl-toy figurine look, soft studio lighting, Pixar-like render, " +
  "head-and-shoulders portrait, centered, smiling and looking at the camera. Fictional person. No text, no letters, no logos, no watermark.";
const BG = {
  bp: "Background: a night beach festival on the Black Sea, huge stage with neon lime-green and magenta lights, confetti, blurred crowd bokeh.",
  nb: "Background: a futuristic arena festival at night, pink and violet lights, cosmic planets and lasers, blurred crowd bokeh.",
};
const PEOPLE = {
  "bp-1": "A young woman with long dark curly hair, a black bucket hat and an oversized lime-green tee.",
  "bp-2": "A young man with a short fade haircut and a trimmed beard, sunglasses pushed up on his head, a thin silver chain.",
  "bp-3": "A young woman with a platinum bob, freckles and a magenta crop top, glitter on her cheeks.",
  "bp-4": "A young man with shoulder-length locs, big headphones around his neck and a white tank top.",
  "bp-5": "A young woman wearing a pink hijab and a denim jacket, holding a lime-green glow stick.",
  "bp-6": "A young man with curly red hair and round glasses, a bright Hawaiian shirt.",
  "nb-1": "A young woman with long straight black hair and a holographic silver jacket.",
  "nb-2": "A young man with a blond quiff and a light denim jacket with pins.",
  "nb-3": "A young woman with box braids and star-shaped face glitter, a pink top.",
  "nb-4": "A young man with a buzz cut, round glasses and a violet varsity jacket.",
  "nb-5": "A young woman with wavy brown hair and a small flower crown, a white festival dress.",
  "nb-6": "A young person with a teal mullet, a nose ring and a black mesh top.",
};

const only = process.argv.slice(2);
const jobs = Object.entries(PEOPLE).filter(([id]) => !only.length || only.includes(id));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "chibi-"));

await Promise.all(
  jobs.map(async ([id, who]) => {
    const prompt = `${who} ${STYLE} ${BG[id.slice(0, 2)]}`;
    const r = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { Authorization: "Bearer " + KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ model: MODEL, prompt, size: "1024x1024", quality: "medium", n: 1 }),
    });
    const j = await r.json();
    const b64 = j.data?.[0]?.b64_json;
    if (!b64) return console.log(id, "ERR", j.error?.message || JSON.stringify(j).slice(0, 200));
    const png = path.join(tmp, id + ".png");
    fs.writeFileSync(png, Buffer.from(b64, "base64"));
    execFileSync("cwebp", ["-quiet", "-q", "82", "-resize", "512", "512", png, "-o", path.join(OUT, id + ".webp")]);
    console.log(id, "ok");
  }),
);
fs.rmSync(tmp, { recursive: true, force: true });
