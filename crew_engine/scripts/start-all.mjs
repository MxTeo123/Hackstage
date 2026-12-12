// Starts the whole demo: Crew Engine (4180) + Beach, Please! app (4178) + Nibiru app (4179).
// The two festival apps reach the engine through their /crew proxy (CREW_URL).
// Usage: npm run all            (builds a UI only if its dist/ is missing)
//        npm run all -- --build (rebuilds all three UIs first)
// Ctrl+C stops all three.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const ENGINE_PORT = Number(process.env.PORT || 4180);
const CREW_URL = `http://127.0.0.1:${ENGINE_PORT}`;
const rebuild = process.argv.includes("--build");

const apps = [
  { name: "crew  ", dir: "crew_engine", file: "server/index.js", env: { PORT: String(ENGINE_PORT) }, color: 36 },
  { name: "bp    ", dir: "beach_please_clone", file: "server.js", env: { PORT: "4178", CREW_URL }, color: 32 },
  { name: "nibiru", dir: "nibiru_clone", file: "server.js", env: { PORT: "4179", CREW_URL }, color: 35 },
];

for (const a of apps) {
  const cwd = path.join(ROOT, a.dir);
  if (!fs.existsSync(cwd)) {
    console.error(`Missing folder ${cwd}`);
    process.exit(1);
  }
  if (!fs.existsSync(path.join(cwd, "node_modules"))) {
    console.error(`Run "npm ci" in ${a.dir} first.`);
    process.exit(1);
  }
  if (rebuild || !fs.existsSync(path.join(cwd, "dist", "index.html"))) {
    console.log(`building ${a.dir} ...`);
    const r = spawnSync(process.execPath, [path.join(cwd, "node_modules", "vite", "bin", "vite.js"), "build"], { cwd, stdio: "inherit" });
    if (r.status !== 0) process.exit(r.status ?? 1);
  }
}

const procs = [];
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const p of procs) p.kill("SIGTERM");
  setTimeout(() => process.exit(code), 500);
}

for (const a of apps) {
  const p = spawn(process.execPath, [a.file], { cwd: path.join(ROOT, a.dir), env: { ...process.env, ...a.env }, stdio: ["ignore", "pipe", "pipe"] });
  const tag = `\x1b[${a.color}m${a.name}\x1b[0m │ `;
  const pipe = (stream, out) => {
    let buf = "";
    stream.on("data", (d) => {
      buf += d;
      const lines = buf.split("\n");
      buf = lines.pop();
      for (const l of lines) out.write(tag + l + "\n");
    });
  };
  pipe(p.stdout, process.stdout);
  pipe(p.stderr, process.stderr);
  p.on("exit", (code) => {
    if (stopping) return;
    console.error(`${tag}stopped (exit ${code}); stopping the others`);
    stop(code || 1);
  });
  procs.push(p);
}

process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));

const lan = Object.values(os.networkInterfaces())
  .flat()
  .find((i) => i && i.family === "IPv4" && !i.internal)?.address;
const host = lan || "localhost";
setTimeout(() => {
  if (stopping) return;
  console.log(`
  Beach, Please!  http://${host}:4178/
  Nibiru          http://${host}:4179/
  Crew Engine     http://${host}:${ENGINE_PORT}/   (stage: /stage · admin: /admin)
  Ctrl+C stops all three.
`);
}, 1500);
