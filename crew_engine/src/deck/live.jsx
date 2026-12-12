// Live pieces of the deck: themed QR codes, the room vote, people joining and the rewards bar.
import React, { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import { GOALS } from "./text.js";

// ---------- data: /api/deck, reloaded on every engine event (SSE), with a slow poll as a fallback ----------
export function useDeckData(scope, on = true) {
  const [data, setData] = useState(null);
  useEffect(() => {
    if (!on) return;
    let alive = true;
    let timer = null;
    let last = 0;
    const load = async () => {
      last = Date.now();
      try {
        const r = await fetch("/api/deck?scope=" + scope, { cache: "no-store" });
        if (r.ok && alive) setData(await r.json());
      } catch {}
    };
    // events come in bursts (a join writes several rows): reload at most every 700 ms
    const soon = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        load();
      }, Math.max(0, 700 - (Date.now() - last)));
    };
    load();
    let es = null;
    try {
      es = new EventSource("/api/stream");
      es.onmessage = soon;
    } catch {}
    const poll = setInterval(load, 5000);
    return () => {
      alive = false;
      clearTimeout(timer);
      clearInterval(poll);
      es?.close();
    };
  }, [scope, on]);
  return data;
}

// ---------- QR code drawn as rounded modules, with an optional logo in the middle ----------
// ec: error correction (default H with a logo, else Q). gap: space between modules, 0 = touching (scans best from far away).
export function QRArt({ text, size = 300, fg = "#0b0b10", bg = "#ffffff", logo = null, logoBg = "#101015", pad = 2, ec = null, gap = 0.06, className = "" }) {
  const level = ec || (logo ? "H" : "Q");
  const qr = useMemo(() => (text ? QRCode.create(text, { errorCorrectionLevel: level }) : null), [text, level]);
  if (!qr) return <div className={"qa " + className} style={{ width: size, height: size }} />;
  const n = qr.modules.size;
  const bits = qr.modules.data;
  const total = n + pad * 2;
  // a centred square for the logo (H level recovers up to 30% of the code; this hides about 6%)
  let h = logo ? Math.round(n * 0.25) : 0;
  if (h && h % 2 !== n % 2) h++;
  const h0 = (n - h) / 2;
  const inHole = (x, y) => h && x >= h0 && x < h0 + h && y >= h0 && y < h0 + h;
  const eye = (x, y) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  const cells = [];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) if (bits[y * n + x] && !eye(x, y) && !inHole(x, y)) cells.push(<rect key={x + "," + y} x={x + gap} y={y + gap} width={1 - 2 * gap} height={1 - 2 * gap} rx={0.34 - gap * 2} />);
  const eyes = [
    [0, 0],
    [n - 7, 0],
    [0, n - 7],
  ].map(([x, y]) => (
    <g key={x + "e" + y}>
      <rect x={x} y={y} width={7} height={7} rx={2.1} fill={fg} />
      <rect x={x + 1} y={y + 1} width={5} height={5} rx={1.5} fill={bg} />
      <rect x={x + 2} y={y + 2} width={3} height={3} rx={0.95} fill={fg} />
    </g>
  ));
  return (
    <svg className={"qa " + className} viewBox={`0 0 ${total} ${total}`} width={size} height={size} role="img" aria-label={"QR: " + text}>
      <rect width={total} height={total} fill={bg} rx={total * 0.04} />
      <g transform={`translate(${pad} ${pad})`}>
        <g fill={fg}>{cells}</g>
        {eyes}
        {logo && (
          <g>
            <rect x={h0 + 0.5} y={h0 + 0.5} width={h - 1} height={h - 1} rx={(h - 1) * 0.24} fill={logoBg} />
            <image href={logo} x={h0 + 1.3} y={h0 + 1.3} width={h - 2.6} height={h - 2.6} preserveAspectRatio="xMidYMid meet" />
          </g>
        )}
      </g>
    </svg>
  );
}

// ---------- small helpers ----------
const initials = (s) =>
  String(s || "?")
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
function goalsFromUrl() {
  const q = new URLSearchParams(location.search).get("goals");
  const ns = (q || "")
    .split(",")
    .map(Number)
    .filter((n) => n > 0);
  if (ns.length !== GOALS.length) return GOALS;
  return GOALS.map((g, i) => ({ ...g, n: ns[i] }));
}
// the bar is split in equal segments, one per reward, so the first rewards are not squeezed at the left
function barPos(v, goals) {
  let prev = 0;
  for (let i = 0; i < goals.length; i++) {
    const g = goals[i].n;
    if (v < g) return (i + (v - prev) / (g - prev)) / goals.length;
    prev = g;
  }
  return 1;
}
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- vote bars for one festival ----------
function Votes({ fid, info, T, lang, logo }) {
  const L = (o) => o?.[lang] ?? o?.ro ?? "";
  const qs = (info?.polls || []).slice(0, 2);
  return (
    <div className={"lv-votes " + fid}>
      <header>
        <img src={logo} alt="" />
        <span>
          <b>{info?.votes ?? 0}</b> {T.votes} · <b>{info?.voters ?? 0}</b> {T.voters}
        </span>
      </header>
      {qs.map((q) => {
        const top = Math.max(1, ...q.options.map((o) => o.n));
        return (
          <section key={q.id}>
            <h4>{L(q)}</h4>
            <ol>
              {q.options.map((o) => {
                const lead = q.total > 0 && o.n === top;
                return (
                  <li key={o.id} className={lead ? "lead" : ""}>
                    <img src={o.img} alt="" loading="lazy" />
                    <span className="nm">{L(o)}</span>
                    <span className="bar">
                      <i style={{ width: (q.total ? (o.n / q.total) * 100 : 0) + "%" }} />
                    </span>
                    <span className="ct">{q.total ? Math.round((o.n / q.total) * 100) + "%" : "–"}</span>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

// ---------- the people who just came in ----------
function Crowd({ people, T, seen }) {
  const list = (people || []).slice(0, 15);
  if (!list.length) return <p className="lv-empty">{T.empty}</p>;
  return (
    <ul className="lv-crowd">
      {list.map((p, i) => {
        const fresh = !seen.has(p.k);
        return (
          <li key={p.k} className={(fresh ? "fresh " : "") + (p.fest || "")} style={{ "--i": i }}>
            <span className="av">{p.avatar ? <img src={p.avatar} alt="" /> : <b>{initials(p.name)}</b>}</span>
            <small>{p.name}</small>
          </li>
        );
      })}
    </ul>
  );
}

// ---------- confetti burst from a point (rewards bar milestones) ----------
function Burst({ x }) {
  const bits = useMemo(
    () =>
      Array.from({ length: 46 }, (_, i) => {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.4;
        const v = 140 + Math.random() * 260;
        return { x: Math.cos(a) * v, y: Math.sin(a) * v, r: (Math.random() - 0.5) * 720, c: i % 3, s: 7 + Math.random() * 9, d: Math.random() * 0.12 };
      }),
    [],
  );
  return (
    <div className="lv-burst" style={{ left: x * 100 + "%" }} aria-hidden="true">
      <i className="ring" />
      <i className="ring r2" />
      {bits.map((b, i) => (
        <i key={i} className={"bit c" + b.c} style={{ "--x": b.x + "px", "--y": b.y + "px", "--r": b.r + "deg", width: b.s, height: b.s * 0.5, animationDelay: b.d + "s" }} />
      ))}
    </div>
  );
}

// ---------- rewards bar: fills with the votes, celebrates every reward it passes ----------
function RewardsBar({ votes, T, lang, onUnlock }) {
  const goals = useMemo(goalsFromUrl, []);
  const [shown, setShown] = useState(0);
  const [bursts, setBursts] = useState([]);
  const prev = useRef(null);
  // first paint: fill from zero; afterwards follow the live count
  useEffect(() => {
    const id = setTimeout(() => setShown(votes), prev.current === null ? 450 : 0);
    return () => clearTimeout(id);
  }, [votes]);
  useEffect(() => {
    if (prev.current !== null && votes > prev.current) {
      const crossed = goals.filter((g) => prev.current < g.n && votes >= g.n);
      for (const g of crossed) {
        const id = Math.random();
        setBursts((b) => [...b, { id, x: barPos(g.n, goals) }]);
        setTimeout(() => setBursts((b) => b.filter((z) => z.id !== id)), 2600);
        onUnlock?.(g);
      }
    }
    prev.current = votes;
  }, [votes, goals, onUnlock]);
  const pos = barPos(shown, goals);
  const next = goals.find((g) => votes < g.n);
  return (
    <div className="lv-bar">
      <div className="lv-bar-top">
        <b>{T.bar}</b>
        <span>{next ? T.next(next.n - votes, next[lang]) : T.all}</span>
      </div>
      <div className="track">
        <div className="fill" style={{ width: pos * 100 + "%" }}>
          <i className="sheen" />
          <i className="head" />
        </div>
        {goals.map((g, i) => {
          const hit = shown >= g.n;
          return (
            <div key={g.n} className={"goal" + (hit ? " hit" : "") + (i === goals.length - 1 ? " last" : "")} style={{ left: ((i + 1) / goals.length) * 100 + "%", "--i": i }}>
              <span className="dot">{hit ? "✓" : g.icon}</span>
              <span className="lbl">
                <b>{g.n}</b> {g[lang]}
              </span>
            </div>
          );
        })}
        {!calm() && bursts.map((b) => <Burst key={b.id} x={b.x} />)}
      </div>
    </div>
  );
}

// ---------- reset the room before the pitch (admin PIN; the same reset as /admin and /stage) ----------
function ResetRoom({ T, onClose, onDone }) {
  const [pin, setPin] = useState(() => localStorage.getItem("crew_admin_pin") || "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const go = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/admin/reset", { method: "POST", headers: { "content-type": "application/json", "x-crew": "1", "x-admin-pin": pin.trim() } });
      if (r.status === 401) throw new Error("pin");
      if (!r.ok) throw new Error("http");
      localStorage.setItem("crew_admin_pin", pin.trim());
      onDone();
    } catch (x) {
      setErr(x.message === "pin" ? T.pinBad : T.resetErr);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="lv-modal" onClick={(e) => e.target === e.currentTarget && !busy && onClose()} onKeyDown={(e) => (e.stopPropagation(), e.key === "Escape" && !busy && onClose())}>
      <form onSubmit={go}>
        <h3>{T.resetH}</h3>
        <p>{T.resetP}</p>
        <label>
          {T.pin}
          <input type="password" value={pin} onChange={(e) => setPin(e.target.value)} autoFocus autoComplete="off" />
        </label>
        {err && <em>{err}</em>}
        <div className="row">
          <button type="button" onClick={onClose} disabled={busy}>
            {T.cancel}
          </button>
          <button type="submit" className="go" disabled={busy || !pin.trim()}>
            ↺ {T.resetGo}
          </button>
        </div>
      </form>
    </div>
  );
}

// ---------- the live slide ----------
export function LiveSlide({ T, lang, active }) {
  const [scope, setScope] = useState(() => localStorage.getItem("deck_scope") || "room");
  const d = useDeckData(scope, active);
  const [unlock, setUnlock] = useState(null);
  const [ask, setAsk] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(false), 3000);
    return () => clearTimeout(t);
  }, [done]);
  const [pops, setPops] = useState([]);
  const seen = useRef(null);
  const [seenNow, setSeenNow] = useState(new Set());
  useEffect(() => {
    localStorage.setItem("deck_scope", scope);
    seen.current = null;
  }, [scope]);
  useEffect(() => {
    const k = (e) => {
      if (e.target.closest?.("input, textarea")) return;
      if (e.key === "r" || e.key === "R") setScope((s) => (s === "room" ? "all" : "room"));
    };
    if (!active) return;
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [active]);
  // newcomers: the first load is the baseline; anyone after that pops in and floats up from their festival's QR
  useEffect(() => {
    if (!d) return;
    const keys = new Set(d.recent.map((p) => p.k));
    if (seen.current === null) {
      seen.current = keys;
      setSeenNow(new Set(keys));
      return;
    }
    const fresh = d.recent.filter((p) => !seen.current.has(p.k));
    if (fresh.length) {
      setPops((x) => [...x, ...fresh.map((p) => ({ id: p.k + Math.random(), name: p.name, fest: p.fest || "bp", avatar: p.avatar }))].slice(-8));
      for (const p of fresh) seen.current.add(p.k);
      const t = setTimeout(() => setSeenNow(new Set(seen.current)), 2200);
      return () => clearTimeout(t);
    }
  }, [d]);
  useEffect(() => {
    if (!pops.length) return;
    const t = setTimeout(() => setPops((x) => x.slice(1)), 3200);
    return () => clearTimeout(t);
  }, [pops]);
  const onUnlock = useMemo(
    () => (g) => {
      setUnlock({ g, id: Math.random() });
    },
    [],
  );
  useEffect(() => {
    if (!unlock) return;
    const t = setTimeout(() => setUnlock(null), 3400);
    return () => clearTimeout(t);
  }, [unlock]);
  const apps = d?.apps || {};
  const code = d?.hostCode || "HACK";
  const link = (fid) => (apps[fid] ? `${apps[fid]}/?ref=${code}` : "");
  const card = (fid, name, logo, logoBg) => (
    <div className={"lv-qr " + fid}>
      <div className="qr-wrap">
        <QRArt text={link(fid)} size={292} logo={logo} logoBg={logoBg} />
        {pops
          .filter((p) => p.fest === fid)
          .map((p) => (
            <span key={p.id} className="lv-pop">
              <i>{p.avatar ? <img src={p.avatar} alt="" /> : initials(p.name)}</i> +1 {p.name}
            </span>
          ))}
      </div>
      <b>{name}</b>
      <small>{T.scan}</small>
      {apps[fid] && <small className="url">{apps[fid].replace(/^https?:\/\//, "")}</small>}
    </div>
  );
  return (
    <div className="lv">
      <header className="lv-head rv" style={{ "--d": 0 }}>
        <h2>{T.h}</h2>
        <span className="lv-pill">
          <i /> {T.live} · <b>{d?.people ?? 0}</b> {scope === "room" ? T.room : T.demo}
        </span>
        <button className="lv-reset" onClick={() => setAsk(true)} title={T.resetH}>
          ↺ {T.reset}
        </button>
      </header>
      <p className="lv-sub rv" style={{ "--d": 1 }}>
        {T.sub}
      </p>
      <div className="lv-grid">
        <div className="lv-left rv" style={{ "--d": 2 }}>
          <Votes fid="bp" info={d?.by?.bp} T={T} lang={lang} logo="/deck/bp-logo.webp" />
          <Votes fid="nibiru" info={d?.by?.nibiru} T={T} lang={lang} logo="/deck/nibiru-logo.webp" />
        </div>
        <div className="lv-right">
          <div className="rv rv-pop" style={{ "--d": 3 }}>
            {card("bp", "Beach, Please!", "/deck/bp-logo.webp", "#0b0b10")}
          </div>
          <div className="rv rv-pop" style={{ "--d": 4 }}>
            {card("nibiru", "Nibiru", "/deck/nibiru-logo.webp", "#2a1745")}
          </div>
        </div>
      </div>
      <div className="lv-bottom rv" style={{ "--d": 5 }}>
        <Crowd people={d?.recent} T={T} seen={seenNow} />
        <RewardsBar votes={d?.votes ?? 0} T={T} lang={lang} onUnlock={onUnlock} />
      </div>
      {ask && <ResetRoom T={T} onClose={() => setAsk(false)} onDone={() => (setAsk(false), setDone(true))} />}
      {done && <div className="lv-done">{T.resetDone}</div>}
      {unlock && (
        <div className="lv-unlock" key={unlock.id}>
          <span className="ic">{unlock.g.icon}</span>
          <div>
            <small>{T.unlocked}</small>
            <b>{unlock.g[lang]}</b>
          </div>
        </div>
      )}
    </div>
  );
}
