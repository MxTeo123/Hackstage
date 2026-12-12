// Forwards /crew/api/* and /crew/img/* to the Crew Engine (CREW_URL, default http://127.0.0.1:4180),
// so the browser stays on this origin. Same file in beach_please_clone and nibiru_clone.
const { Readable } = require("node:stream");

const CREW = (process.env.CREW_URL || "http://127.0.0.1:4180").replace(/\/$/, "");
const PASS = ["cookie", "content-type", "x-crew", "accept", "accept-language", "user-agent", "if-none-match", "if-modified-since"];
const DROP = new Set(["content-encoding", "content-length", "transfer-encoding", "connection", "keep-alive", "set-cookie"]);

module.exports = async function crewProxy(req, res) {
  if (!/^\/(api|img)\//.test(req.url)) return res.sendStatus(404);
  const ac = new AbortController();
  res.on("close", () => ac.abort());
  try {
    const headers = {};
    for (const h of PASS) if (req.headers[h]) headers[h] = req.headers[h];
    headers["x-forwarded-for"] = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "";
    // the engine needs the host the visitor typed (behind Caddy too) to set the shared crew cookie on the site domain
    headers["x-forwarded-proto"] = req.headers["x-forwarded-proto"] || req.protocol;
    headers["x-forwarded-host"] = req.headers["x-forwarded-host"] || req.headers.host || "";
    let body;
    if (!["GET", "HEAD"].includes(req.method)) {
      // the chibi selfie (/api/avatar) is the only large body; everything else stays small
      const max = req.method === "POST" && req.url.split("?")[0] === "/api/avatar" ? 6 * 1024 * 1024 : 64 * 1024;
      const chunks = [];
      let size = 0;
      for await (const c of req) {
        size += c.length;
        if (size > max) return res.status(413).json({ error: "too_large" });
        chunks.push(c);
      }
      body = Buffer.concat(chunks);
    }
    const r = await fetch(CREW + req.url, { method: req.method, headers, body, signal: ac.signal, redirect: "manual" });
    res.status(r.status);
    r.headers.forEach((v, k) => !DROP.has(k) && res.setHeader(k, v));
    const cookies = r.headers.getSetCookie();
    if (cookies.length) res.setHeader("set-cookie", cookies);
    if (!r.body) return res.end();
    Readable.fromWeb(r.body)
      .on("error", () => res.end())
      .pipe(res);
  } catch {
    if (ac.signal.aborted) return;
    if (!res.headersSent) res.status(502).json({ error: "crew_offline" });
    else res.end();
  }
};
