// Keyframes for the two visual styles (chibi 3D and Corporate Memphis) with the OpenAI image API (no real people).
// Usage: node --env-file=.env scripts/make-style-art.mjs <out-dir> [step ...]
//   steps: base (memphis-hero, finale-chibi, ugc-chibi), memphis (finale-memphis, ugc-memphis), or any frame name
// The finale frames are 16:9 (last slide), the ugc frames 9:16 (the "Animate" mock in the apps).
// Each frame is animated with Higgsfield using the same picture as first and last frame, so the clip loops.
import fs from "node:fs";
import path from "node:path";

const KEY = process.env.OPENAI_API_KEY;
if (!KEY) throw new Error("OPENAI_API_KEY missing (run with --env-file=.env)");
const MODEL = process.env.OPENAI_IMAGE_MODEL || "gpt-image-2";
const OUT = path.resolve(process.argv[2] || "style-art");
const steps = process.argv.slice(3).length ? process.argv.slice(3) : ["base", "memphis"];
fs.mkdirSync(OUT, { recursive: true });
const ROOT = path.join(import.meta.dirname, "..");
const HERO = path.join(ROOT, "public/deck/hero.webp");

export const CHIBI = "Cute 3D chibi characters (big heads, small bodies), glossy vinyl-toy figurine look, Pixar-like render, vibrant, sharp.";
export const MEMPHIS =
  "Style: exaggerated Corporate Memphis flat vector characters (absurdly long noodle limbs, tiny heads, lavender/coral/teal skin) " +
  "blended with a polished explainer-animation look (soft gradients, glow, rim light, floating particles) and subtle paper grain; flat shapes, no outlines.";
const NO_TEXT = "No text, no letters, no logos, no watermark anywhere in the image.";
const SAME =
  "The main character is exactly the character from the reference image: same face, curly dark hair, skin tone and the black 'crew engine' t-shirt " +
  "(the word 'crew' in neon lime green, the word 'engine' in soft pink).";

const STAGE =
  "Behind them: a big festival stage with neon lime-green and magenta light beams, light haze and a sea of crowd silhouettes. " +
  "On the stage, two large square LED screens: one in the upper-left part of the image and one in the upper-right part, perfectly front-facing and flat with no perspective, " +
  "each about 40% of the image height, fully visible and not covered by anything, both showing plain solid white. The top centre of the image, between the screens, stays calm and dark.";
const MARKERS =
  "Above the head of each of the five characters hovers one small glowing sphere, like a video-game player marker, clearly attached to that person: " +
  "neon lime green above the main character, alternating soft pink and lime above the friends. There are no other glowing spheres.";

const FRAMES = {
  "memphis-hero": {
    size: "1024x1536",
    refs: [HERO],
    prompt:
      `Redraw the character from the reference image as ONE single full-body character, fully in this style, not realistic. ${MEMPHIS} ` +
      "Follow the style strictly: a tiny head, absurdly long bendy noodle arms and legs, smooth lavender skin, a simple dot-and-line face with a big grin. " +
      "Keep only his outfit and hair: a messy dark curly hair shape, a plain black oversized t-shirt, black shorts, white sneakers and a lime-green wristband. " +
      "Waving with one long arm, playful pose, front view, the whole body visible from head to toe. Dark charcoal background with soft gradients, a lime and pink rim light, " +
      "a soft glow and a few floating particles, subtle paper grain. " +
      NO_TEXT,
  },
  "finale-chibi": {
    size: "1536x1024",
    refs: [HERO],
    prompt:
      `${SAME} Wide, eye-level, locked-off static camera shot of an outdoor night music festival. ${CHIBI} ` +
      "In the lower half of the image, five characters stand side by side with clear space between them, seen from head to knees: the main character in the centre " +
      "and two friends on each side (different fictional young people with varied looks and outfits). All five are mid-dance, laughing, arms up. " +
      `${MARKERS} ${STAGE} No other text, letters, logos or watermark anywhere in the image.`,
  },
  "ugc-chibi": {
    size: "1024x1536",
    refs: [HERO],
    prompt:
      `${SAME} Vertical phone video frame, selfie-style medium shot at a night music festival. ${CHIBI} ` +
      "The main character is in the upper two thirds of the frame, from the waist up, looking into the camera with a big smile, one arm raised and cheering, as if he films himself. " +
      "Behind him two chibi friends cheer, smaller and softly out of focus, in front of a festival stage with lime-green and magenta light beams and confetti. " +
      "The bottom third of the frame shows only the blurred crowd and confetti. No other text, letters, logos or watermark anywhere in the image.",
  },
  "finale-memphis": {
    size: "1536x1024",
    refs: ["memphis-hero", "finale-chibi"],
    prompt:
      "Image 1 is the main character. Image 2 is the layout to copy. Redraw the scene of image 2 with the same layout: five characters side by side at the same places " +
      "(the main character from image 1 in the centre, two friends on each side), mid-dance with arms up, a glowing marker sphere above each head, the festival stage with light beams " +
      `and the two plain solid white square screens at exactly the same places and sizes. ${MEMPHIS} Night festival palette with neon lime-green and magenta light. ${NO_TEXT}`,
  },
  "ugc-memphis": {
    size: "1024x1536",
    refs: ["memphis-hero", "ugc-chibi"],
    prompt:
      "Image 1 is the main character. Image 2 is the layout to copy. Redraw the scene of image 2 with the same layout: the main character from image 1 in the upper two thirds, " +
      "waist up, cheering at the camera like a selfie, two friends behind him, the festival stage with lime-green and magenta light beams and confetti, the bottom third only crowd and confetti. " +
      "Everyone is in the same flat Memphis style, the friends too: tiny heads, long noodle limbs, coral and teal skin, simple dot faces; nothing is 3D or realistic. " +
      `${MEMPHIS} ${NO_TEXT}`,
  },
};
const GROUPS = { base: ["memphis-hero", "finale-chibi", "ugc-chibi"], memphis: ["finale-memphis", "ugc-memphis"] };

async function edit(prompt, size, refs) {
  const fd = new FormData();
  fd.append("model", MODEL);
  fd.append("prompt", prompt);
  fd.append("size", size);
  fd.append("quality", "high");
  for (const p of refs) fd.append("image[]", new Blob([fs.readFileSync(p)], { type: p.endsWith(".webp") ? "image/webp" : "image/png" }), path.basename(p));
  for (let i = 0; i < 3; i++) {
    const r = await fetch("https://api.openai.com/v1/images/edits", { method: "POST", headers: { Authorization: "Bearer " + KEY }, body: fd, signal: AbortSignal.timeout(300e3) });
    const j = await r.json().catch(() => ({}));
    const b64 = j.data?.[0]?.b64_json;
    if (b64) return Buffer.from(b64, "base64");
    console.log(`  failed (${r.status}): ${j.error?.message || "no image"}`);
    if (r.status === 400) break;
  }
  return null;
}
const resolve = (r) => (r.includes("/") ? r : path.join(OUT, r + ".png"));
async function make(name) {
  const f = FRAMES[name];
  const buf = await edit(f.prompt, f.size, f.refs.map(resolve));
  if (!buf) return console.log(name, "ERR");
  fs.writeFileSync(path.join(OUT, name + ".png"), buf);
  console.log(name, "ok");
}
for (const g of ["base", "memphis"]) if (steps.includes(g)) await Promise.all(GROUPS[g].map(make));
await Promise.all(steps.filter((s) => FRAMES[s]).map(make));
