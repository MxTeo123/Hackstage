import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Crown } from "lucide-react";

export function useSize() {
  const ref = useRef(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

const niceMax = (v) => {
  if (v <= 4) return 4;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
};

export function Legend({ items }) {
  return (
    <div className="legend">
      {items.map((s) => (
        <span key={s.id || s.label}>
          <i style={{ background: s.color }} />
          {s.label}
        </span>
      ))}
    </div>
  );
}

// ---------- line chart with crosshair tooltip ----------
export function LineChart({ series, x, fmtX = (v) => v, height = 220, yLabel = "" }) {
  const [ref, w] = useSize();
  const [hover, setHover] = useState(null);
  const pad = { l: 34, r: 16, t: 12, b: 26 };
  const W = Math.max(200, w);
  const max = niceMax(Math.max(1, ...series.flatMap((s) => s.values)));
  const n = x.length;
  const X = (i) => pad.l + (i * (W - pad.l - pad.r)) / Math.max(1, n - 1);
  const Y = (v) => pad.t + (1 - v / max) * (height - pad.t - pad.b);
  const ticks = [0, max / 2, max];
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left - pad.l) / (W - pad.l - pad.r)) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, i)));
  };
  return (
    <div className="chart" ref={ref}>
      <Legend items={series} />
      {w > 0 && (
        <svg width={W} height={height} onMouseMove={onMove} onMouseLeave={() => setHover(null)} role="img" aria-label={yLabel}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={W - pad.r} y1={Y(t)} y2={Y(t)} className="grid" />
              <text x={pad.l - 8} y={Y(t) + 4} textAnchor="end" className="tick">
                {t}
              </text>
            </g>
          ))}
          {x.map((v, i) =>
            i % Math.ceil(n / 7) === 0 || i === n - 1 ? (
              <text key={i} x={X(i)} y={height - 6} textAnchor="middle" className="tick">
                {fmtX(v)}
              </text>
            ) : null,
          )}
          {series.map((s) => (
            <g key={s.id}>
              <path d={`M${X(0)},${Y(0)} ` + s.values.map((v, i) => `L${X(i)},${Y(v)}`).join(" ") + ` L${X(n - 1)},${Y(0)} Z`} fill={s.color} opacity="0.1" />
              <polyline points={s.values.map((v, i) => `${X(i)},${Y(v)}`).join(" ")} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
              <circle cx={X(n - 1)} cy={Y(s.values[n - 1])} r="4.5" fill={s.color} stroke="var(--surface)" strokeWidth="2" />
            </g>
          ))}
          {hover !== null && (
            <g>
              <line x1={X(hover)} x2={X(hover)} y1={pad.t} y2={height - pad.b} className="cross" />
              {series.map((s) => (
                <circle key={s.id} cx={X(hover)} cy={Y(s.values[hover])} r="5" fill={s.color} stroke="var(--surface)" strokeWidth="2" />
              ))}
            </g>
          )}
        </svg>
      )}
      {hover !== null && (
        <div className="tip" style={{ left: Math.min(W - 150, X(hover) + 12), top: 30 }}>
          <b>{fmtX(x[hover])}</b>
          {series.map((s) => (
            <div key={s.id}>
              <i style={{ background: s.color }} /> {s.label}: <b>{s.values[hover]}</b>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- horizontal bar list (single series) ----------
export function BarList({ items, color = "#338ced", fmt = (v) => v, max: maxIn, tipFmt }) {
  const max = maxIn || Math.max(1, ...items.map((i) => i.value));
  const [hover, setHover] = useState(null);
  return (
    <div className="barlist">
      {items.map((it) => (
        <div key={it.id} className="barrow" onMouseEnter={() => setHover(it.id)} onMouseLeave={() => setHover(null)}>
          <div className="barlabel">
            {it.img && <img src={it.img} alt="" />}
            <span>{it.label}</span>
            {it.badge}
          </div>
          <div className="bartrack">
            <i style={{ width: Math.max(0.5, (it.value / max) * 100) + "%", background: it.color || color }} />
            <b>{it.display ?? fmt(it.value)}</b>
          </div>
          {hover === it.id && tipFmt && <div className="tip inline">{tipFmt(it)}</div>}
        </div>
      ))}
    </div>
  );
}

// ---------- slot fill meter ----------
export function Meter({ value, color = "#338ced", track = "rgba(51,140,237,.18)", marker }) {
  return (
    <div className="meter" style={{ background: track }}>
      <i style={{ width: Math.min(100, value * 100) + "%", background: color }} />
      {marker !== undefined && <u style={{ left: marker * 100 + "%" }} title="avg" />}
    </div>
  );
}

// ---------- funnel (ordinal blue ramp) ----------
const RAMP = ["#6aabf1", "#338ced", "#2370cd", "#1b64be"];
export function Funnel({ steps, label = (s) => s.label }) {
  const max = Math.max(1, steps[0]?.n || 1);
  return (
    <div className="funnel">
      {steps.map((s, i) => (
        <div key={s.id} className="fstep">
          <div className="fhead">
            <span>{label(s)}</span>
            <b>{s.n}</b>
          </div>
          <div className="ftrack">
            <i style={{ width: Math.max(1, (s.n / max) * 100) + "%", background: RAMP[i % RAMP.length] }} />
          </div>
          {i > 0 && <small>{steps[i - 1].n ? Math.round((s.n / steps[i - 1].n) * 100) : 0}% din pasul anterior · of previous</small>}
        </div>
      ))}
    </div>
  );
}

// ---------- tall segmented bar (one whole split in parts) ----------
export function SegmentedBar({ parts, fmt = (v) => v + "%" }) {
  const total = parts.reduce((a, p) => a + p.value, 0) || 1;
  const [hover, setHover] = useState(null);
  return (
    <div className="segbar-wrap">
      <div className="segbar" role="img" aria-label={parts.map((p) => `${p.label} ${fmt(p.value)}`).join(", ")}>
        {parts.map((p) =>
          p.value > 0 ? (
            <div key={p.id} style={{ flexGrow: p.value, background: p.color }} onMouseEnter={() => setHover(p)} onMouseLeave={() => setHover(null)} tabIndex={0} onFocus={() => setHover(p)} onBlur={() => setHover(null)}>
              {p.value / total > 0.08 && <span>{fmt(p.value)}</span>}
            </div>
          ) : null,
        )}
      </div>
      {hover && (
        <div className="tip inline">
          <i style={{ background: hover.color }} /> {hover.label}: <b>{fmt(hover.value)}</b>
          {hover.sub ? <> · {hover.sub}</> : null}
        </div>
      )}
      <Legend items={parts} />
    </div>
  );
}

// ---------- stat tile ----------
export function Stat({ label, value, sub, hero, icon }) {
  return (
    <div className={"stat " + (hero ? "stat-hero" : "")}>
      <div className="stat-l">
        {icon}
        {label}
      </div>
      <div className="stat-v">{value}</div>
      {sub && <div className="stat-s">{sub}</div>}
    </div>
  );
}

// ---------- referral network (force layout, warm-started) ----------
const KIND_COLOR = { holder: "#338ced", creator: "#e76624", friend: "#00a888" };
const positions = new Map();
export function Network({ nodes, edges, height = 520, labels }) {
  const [ref, w] = useSize();
  const [hover, setHover] = useState(null);
  const W = Math.max(300, w);
  const layout = useMemo(() => {
    if (!nodes.length) return [];
    const cx = W / 2, cy = height / 2;
    const P = nodes.map((n) => {
      const p = positions.get(n.k);
      return p ? { x: p.x * (W / p.W), y: p.y, vx: 0, vy: 0 } : { x: cx + (Math.random() - 0.5) * W * 0.6, y: cy + (Math.random() - 0.5) * height * 0.6, vx: 0, vy: 0 };
    });
    const iters = 260;
    const k = Math.sqrt((W * height) / (nodes.length + 1)) * 0.55;
    for (let it = 0; it < iters; it++) {
      const temp = 1 - it / iters;
      for (let i = 0; i < P.length; i++) {
        for (let j = i + 1; j < P.length; j++) {
          let dx = P[i].x - P[j].x, dy = P[i].y - P[j].y;
          let d2 = dx * dx + dy * dy + 0.01;
          const f = (k * k) / d2;
          P[i].vx += dx * f * 0.02; P[i].vy += dy * f * 0.02;
          P[j].vx -= dx * f * 0.02; P[j].vy -= dy * f * 0.02;
        }
      }
      for (const e of edges) {
        const a = P[e.s], b = P[e.t];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.sqrt(dx * dx + dy * dy) + 0.01;
        const f = (d - k * 0.7) * 0.02;
        a.vx += (dx / d) * f * d * 0.05; a.vy += (dy / d) * f * d * 0.05;
        b.vx -= (dx / d) * f * d * 0.05; b.vy -= (dy / d) * f * d * 0.05;
      }
      for (const p of P) {
        p.vx += (cx - p.x) * 0.004; p.vy += (cy - p.y) * 0.006;
        const sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
        const lim = 18 * temp + 0.5;
        if (sp > lim) { p.vx = (p.vx / sp) * lim; p.vy = (p.vy / sp) * lim; }
        p.x = Math.max(16, Math.min(W - 16, p.x + p.vx));
        p.y = Math.max(16, Math.min(height - 16, p.y + p.vy));
        p.vx *= 0.6; p.vy *= 0.6;
      }
    }
    nodes.forEach((n, i) => positions.set(n.k, { x: P[i].x, y: P[i].y, W }));
    return P;
  }, [nodes, edges, W, height]);
  const deg = useMemo(() => {
    const d = new Array(nodes.length).fill(0);
    edges.forEach((e) => d[e.s]++);
    return d;
  }, [nodes, edges]);
  return (
    <div className="chart network" ref={ref} style={{ height }}>
      {w > 0 && layout.length > 0 && (
        <svg width={W} height={height}>
          <defs>
            <clipPath id="avclip" clipPathUnits="objectBoundingBox">
              <circle cx="0.5" cy="0.5" r="0.5" />
            </clipPath>
          </defs>
          {edges.map((e, i) => {
            const a = layout[e.s], b = layout[e.t];
            return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={"edge " + (e.bought ? "bought" : "")} />;
          })}
          {nodes.map((n, i) => {
            // people with a chibi show it in the node (the host, the room and anyone who brought 2+ friends)
            const av = n.avatar && (n.host || n.room || deg[i] >= 2);
            const r = av ? (n.host ? 24 : Math.max(12, 7 + Math.min(10, deg[i] * 1.6))) : n.host ? 16 : 5 + Math.min(9, deg[i] * 1.6);
            const color = n.host ? "#ffcc33" : KIND_COLOR[n.kind];
            return (
              <g key={n.k} className={"node " + (n.room ? "room" : "") + (av ? " av" : "")} style={{ transform: `translate(${layout[i].x}px,${layout[i].y}px)` }} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                <circle r={r + 6} fill="transparent" />
                <circle r={r} fill={color} stroke="var(--bg)" strokeWidth="2" />
                {av && (
                  <>
                    <image href={n.avatar} x={-r + 2.5} y={-r + 2.5} width={2 * r - 5} height={2 * r - 5} clipPath="url(#avclip)" preserveAspectRatio="xMidYMid slice" />
                    <circle r={r - 1.5} fill="none" stroke={color} strokeWidth="3" />
                  </>
                )}
                {(n.host || deg[i] >= 3) && (
                  <text y={-r - 6} textAnchor="middle" className="nlabel">
                    {n.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      {hover !== null && layout[hover] && (
        <div className="tip" style={{ left: Math.min(W - 160, layout[hover].x + 14), top: layout[hover].y + 10 }}>
          {nodes[hover].avatar && <img className="tip-av" src={nodes[hover].avatar} alt="" />}
          <b>{nodes[hover].label}</b>
          <div>
            {labels?.[nodes[hover].kind] || nodes[hover].kind} · {deg[hover]} →
          </div>
        </div>
      )}
      {labels && <Legend items={[{ id: "h", label: labels.host, color: "#ffcc33" }, ...["holder", "creator", "friend"].map((k) => ({ id: k, label: labels[k], color: KIND_COLOR[k] }))]} />}
    </div>
  );
}

// ---------- photo poll results (stage) ----------
export function PollCards({ q, lang, big }) {
  const lead = Math.max(...q.options.map((o) => o.n));
  return (
    <div className={"pollcards " + (big ? "big" : "")}>
      {q.options.map((o) => {
        const isLead = lead > 0 && o.n === lead;
        return (
          <div key={o.id} className={"pollcard " + (isLead ? "lead" : "")}>
            <img src={o.img} alt="" />
            <div className="pollfill" style={{ height: Math.max(3, o.share * 100) + "%" }} />
            {isLead && (
              <span className="crown">
                <Crown size={big ? 26 : 16} />
              </span>
            )}
            <div className="pollmeta">
              <b>{Math.round(o.share * 100)}%</b>
              <span>{o[lang] || o.ro}</span>
              <small>
                {o.n} {lang === "ro" ? (o.n === 1 ? "vot" : "voturi") : o.n === 1 ? "vote" : "votes"}
              </small>
            </div>
          </div>
        );
      })}
    </div>
  );
}
