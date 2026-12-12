// Generates the still frames for the web deck and the UGC mock with the OpenAI image API (no real people).
// Usage: node --env-file=.env scripts/make-deck-art.mjs <out-dir> [step ...]
//   steps: hero, frames, swaps (default: all three, in that order)
// hero      → hero.png: the Crew Engine mascot (reference for every other frame)
// frames    → final.png (16:9, last slide video keyframe), ugc.png (9:16, UGC mock keyframe = template "stage"),
//             tpl-gate.png, tpl-sunrise.png (9:16 UGC templates)
// swaps     → swap-ugc.png, swap-gate.png, swap-sunrise.png: the same templates with another main character
// The videos are animated from these frames with Higgsfield; the deck uses the frames as they are.
import fs from "node:fs";
import path from "node:path";

const KEY = process.env.OPENAI_API_KEY;
if (!KEY) throw new Error("OPENAI_API_KEY missing (run with --env-file=.env)");
const MODEL = process.env.OPENAI_IMAGE_MODEL || "gpt-image-2";
const OUT = path.resolve(process.argv[2] || "deck-art");
const steps = process.argv.slice(3).length ? process.argv.slice(3) : ["hero", "frames", "swaps"];
fs.mkdirSync(OUT, { recursive: true });
const ROOT = path.join(import.meta.dirname, "..");

const RENDER = "Cute 3D chibi characters (big heads, small bodies), glossy vinyl-toy figurine look, Pixar-like render, vibrant, sharp.";
const SAME = "The main character is exactly the character from the reference image: same face, curly dark hair, skin tone and the black 'crew engine' t-shirt (the word 'crew' in neon lime green, the word 'engine' in soft pink).";
const CLEAN = "No other text, letters, logos or watermark anywhere in the image.";

const HERO =
  "Single full-body image of ONE cute 3D chibi character, glossy vinyl-toy figurine look, Pixar-like render, big head and small body. " +
  "A fictional young man (about 22) with messy dark curly hair, warm light-brown skin, big friendly eyes and a confident grin. " +
  "He wears a black oversized t-shirt with the words 'crew engine' printed across the chest in bold rounded lowercase sans-serif letters: " +
  "the word 'crew' in neon lime green (#E4FF66) and the word 'engine' in soft pink (#F29BD4). Black shorts, white sneakers, a lime-green festival wristband. " +
  "Standing, waving at the camera, front view, the whole body visible from head to toe. Plain dark charcoal studio background, soft rim light in lime and pink. " +
  CLEAN;

const FRAMES = {
  final: {
    size: "1536x1024",
    quality: "high",
    prompt:
      `${SAME} Wide, eye-level, locked-off static camera shot of an outdoor night music festival. ${RENDER} ` +
      "Center foreground: the main character dances joyfully with both arms up. Around him five chibi friends (different fictional young people with varied looks and outfits) " +
      "dance, laugh and celebrate with him. Above the head of each friend floats one small glowing dot, alternating neon lime green and soft pink, and a bigger glowing lime dot floats above the main character. " +
      "Behind them, a big festival stage with neon lime-green and magenta lights, light haze, confetti and a sea of chibi crowd silhouettes. " +
      "On the stage there are two large square LED screens, one on the left side of the stage and one on the right side, both perfectly front-facing and flat with no perspective, " +
      "each about one third of the image height, in the upper half of the image, fully visible and not covered by anything, both showing plain solid white. " +
      CLEAN,
  },
  // second try: "player marker" makes the model put the dots above the heads (final.png left them on the stage)
  final2: {
    size: "1536x1024",
    quality: "high",
    prompt:
      `${SAME} Wide, eye-level, locked-off static camera shot of an outdoor night music festival. ${RENDER} ` +
      "Center foreground: the main character dances joyfully with both arms up. Around him five chibi friends (different fictional young people with varied looks and outfits) dance, laugh and celebrate with him. " +
      "IMPORTANT: every one of the six characters has a small glowing sphere hovering just above the top of their head, like a video-game player marker: a neon lime-green sphere above the main character " +
      "and soft pink or lime spheres above each friend, each sphere clearly attached to one person, about the size of a fist, with a soft glow. There are no other glowing spheres in the image. " +
      "Behind them, a big festival stage with lime-green and magenta light beams, light haze, confetti and a sea of chibi crowd silhouettes. " +
      "On the stage there are two large square LED screens, one on the left side of the stage and one on the right side, both perfectly front-facing and flat with no perspective, " +
      "each about one third of the image height, in the upper half of the image, fully visible and not covered by anything, both showing plain solid white. " +
      CLEAN,
  },
  ugc: {
    size: "1024x1536",
    quality: "high",
    prompt:
      `${SAME} Vertical UGC-style selfie frame, shot from the main character's own phone at arm's length, slightly high angle: he grins and points at the camera, ` +
      "in the front row of a night beach festival by the sea, three chibi friends cheering behind him with arms up, a huge stage with neon lime-green and magenta lights, confetti, sand and sea. " +
      `${RENDER} Keep the top 15% and the bottom 20% of the frame calm (sky and crowd) for captions. ` +
      CLEAN,
  },
  "tpl-gate": {
    size: "1024x1536",
    quality: "medium",
    prompt:
      `${SAME} Vertical UGC-style frame at the entrance gate of a summer festival at golden hour: the main character shows his festival wristband to the camera with a big smile, ` +
      "three chibi friends behind him in the queue, excited, festival flags and an arch made of light bulbs. " +
      `${RENDER} Keep the top 15% and the bottom 20% of the frame calm for captions. ` +
      CLEAN,
  },
  "tpl-sunrise": {
    size: "1024x1536",
    quality: "medium",
    prompt:
      `${SAME} Vertical UGC-style frame on the beach at sunrise after the festival: the main character sits on the sand with three chibi friends leaning on each other, tired and happy, ` +
      "pastel pink and lime sky over the sea, confetti in the sand, festival wristbands on their wrists. " +
      `${RENDER} Keep the top 15% and the bottom 20% of the frame calm for captions. ` +
      CLEAN,
  },
};

const SWAP = (what) =>
  `Keep image 1 exactly as it is: the same composition, camera angle, background, lighting, friends and ${what}. ` +
  "Replace only the main character in the foreground with the character from image 2: same face, hair, skin tone and outfit as image 2, in the same pose and at the same size as the character being replaced. " +
  `${RENDER} ${CLEAN}`;
const SWAPS = {
  "swap-ugc": { from: "ugc", what: "stage lights" },
  "swap-gate": { from: "tpl-gate", what: "festival gate" },
  "swap-sunrise": { from: "tpl-sunrise", what: "sunrise beach" },
};
const OTHER = path.join(ROOT, "public", "img", "chibi", "bp-3.webp");

async function call(kind, body) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch("https://api.openai.com/v1/images/" + kind, {
      method: "POST",
      headers: { Authorization: "Bearer " + KEY, ...(kind === "generations" ? { "Content-Type": "application/json" } : {}) },
      body: kind === "generations" ? JSON.stringify(body) : body,
      signal: AbortSignal.timeout(300e3),
    });
    const j = await r.json().catch(() => ({}));
    const b64 = j.data?.[0]?.b64_json;
    if (b64) return Buffer.from(b64, "base64");
    console.log(`  ${kind} failed (${r.status}): ${j.error?.message || "no image"}`);
    if (r.status === 400) break;
  }
  return null;
}
const file = (name, type = "image/png") => new Blob([fs.readFileSync(name)], { type });
function form(prompt, size, quality, images) {
  const fd = new FormData();
  fd.append("model", MODEL);
  fd.append("prompt", prompt);
  fd.append("size", size);
  fd.append("quality", quality);
  for (const [p, type] of images) fd.append("image[]", file(p, type), path.basename(p));
  return fd;
}
const save = (name, buf) => {
  if (!buf) return console.log(name, "ERR");
  fs.writeFileSync(path.join(OUT, name + ".png"), buf);
  console.log(name, "ok");
};

if (steps.includes("hero")) save("hero", await call("generations", { model: MODEL, prompt: HERO, size: "1024x1536", quality: "high", n: 1 }));
const hero = path.join(OUT, "hero.png");
// a frame name as a step (e.g. "final2") makes only that frame
const only = Object.keys(FRAMES).filter((k) => steps.includes(k));
if (only.length) await Promise.all(only.map(async (name) => save(name, await call("edits", form(FRAMES[name].prompt, FRAMES[name].size, FRAMES[name].quality, [[hero, "image/png"]])))));
if (steps.includes("frames"))
  await Promise.all(Object.entries(FRAMES).filter(([k]) => k !== "final2").map(async ([name, f]) => save(name, await call("edits", form(f.prompt, f.size, f.quality, [[hero, "image/png"]])))));
// the first final.png put the glowing dots on the stage: this pass moves one above every head
if (steps.includes("dots"))
  save(
    "final-dots",
    await call(
      "edits",
      form(
        "Keep this image exactly as it is (same characters, poses, stage, white screens, lights, camera). Add one small glowing dot floating just above the head of each of the six characters in the foreground, " +
          "like a softly glowing light orb a hand's width above the hair: neon lime green above the boy in the middle with the 'crew engine' t-shirt (a little bigger than the others), " +
          "alternating soft pink and lime above the five friends. Remove the big glowing orbs floating in the stage area. The two screens stay plain solid white. " +
          CLEAN,
        "1536x1024",
        "high",
        [[path.join(OUT, "final.png"), "image/png"]],
      ),
    ),
  );
if (steps.includes("swaps"))
  await Promise.all(
    Object.entries(SWAPS).map(async ([name, s]) =>
      save(name, await call("edits", form(SWAP(s.what), FRAMES[s.from].size, "medium", [[path.join(OUT, s.from + ".png"), "image/png"], [OTHER, "image/webp"]]))),
    ),
  );
