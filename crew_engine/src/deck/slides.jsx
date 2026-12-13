// The slides. Each gets { T (this slide's words), all (every word), lang, active } and lays itself out on a
// 1920×1080 canvas. Elements with class "rv" enter one after another (--d = order) when the slide comes in.
import React, { useEffect, useRef, useState } from "react";
import { LiveSlide, QRArt, useDeckData } from "./live.jsx";
import { LINKEDIN } from "./text.js";
import { Engine, RadarSlide, StrategySlide, LeagueSlide, Anywhere } from "./growth.jsx";

const R = ({ d = 0, as: Tag = "div", className = "", children, ...p }) => (
  <Tag className={"rv " + className} style={{ "--d": d, ...(p.style || {}) }} {...p}>
    {children}
  </Tag>
);

// floating crew dots: the motif that links the title, the network and the closing video
export function Dots({ n = 26, seed = 1 }) {
  const dots = useRef(null);
  if (!dots.current) {
    let s = seed * 9301;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    dots.current = Array.from({ length: n }, (_, i) => ({ x: rnd() * 100, y: rnd() * 100, r: 6 + rnd() * 16, c: i % 3, t: 7 + rnd() * 9, dl: -rnd() * 10 }));
  }
  return (
    <div className="dk-dots" aria-hidden="true">
      {dots.current.map((d, i) => (
        <i key={i} className={"c" + d.c} style={{ left: d.x + "%", top: d.y + "%", width: d.r, height: d.r, animationDuration: d.t + "s", animationDelay: d.dl + "s" }} />
      ))}
    </div>
  );
}

// the project mark (the engine's "C" with its dot), in the deck's lime → pink
export function Mark({ size = 64, id = "mk" }) {
  return (
    <svg className="mark" width={size} height={size} viewBox="12 11 41 42" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d8ff47" />
          <stop offset="1" stopColor="#ff9ad6" />
        </linearGradient>
      </defs>
      <path className="arc" d="M44 20a16 16 0 1 0 0 24" pathLength="100" fill="none" stroke={`url(#${id})`} strokeWidth="8" strokeLinecap="round" />
      <circle className="dot" cx="46" cy="32" r="5" fill="#fff" />
    </svg>
  );
}

// counts up to a number when the slide comes in
function Count({ to, from = 0, ms = 1100, delay = 0, fmt = (v) => v }) {
  const [v, setV] = useState(from);
  useEffect(() => {
    let raf;
    const t0 = performance.now() + delay;
    const step = (t) => {
      const k = Math.min(1, Math.max(0, (t - t0) / ms));
      setV(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, from, ms, delay]);
  return <>{fmt(v)}</>;
}

// ---------- 0 · intro: the stars, our team name and who we are ----------
const TEAM = [["soft", "lime"], ["and", "dim"], ["kraff", "pink"]];
function Intro() {
  let d = 0;
  return (
    <div className="s-intro">
      <h1 className="big">
        {TEAM.map(([w, c], j) => (
          <React.Fragment key={w}>
            {j > 0 && " "}
            {w.split("").map((ch, i) => (
              <span key={i} className={"ch " + c} style={{ "--d": d++ }}>
                {ch}
              </span>
            ))}
          </React.Fragment>
        ))}
      </h1>
      <R d={9} className="names">
        <span>Ay Ali Alexandru</span>
        <i />
        <span>Matei Teodor</span>
      </R>
    </div>
  );
}

// ---------- 1 · title: the logo draws itself, then the name, then what it is ----------
function Title({ T }) {
  return (
    <div className="s-title">
      <h1 className="big">
        <Mark size={176} id="mk-title" />
        {"crew".split("").map((c, i) => (
          <span key={i} className="ch lime" style={{ "--d": i }}>
            {c}
          </span>
        ))}{" "}
        {"engine".split("").map((c, i) => (
          <span key={i} className="ch pink" style={{ "--d": i + 5 }}>
            {c}
          </span>
        ))}
      </h1>
      <p className="tsub">
        <span className="lime">{T.sub[0]}</span> <span className="pink">{T.sub[1]}</span>
      </p>
    </div>
  );
}

// ---------- 2 · alone ----------
function Alone({ T }) {
  return (
    <div className="s-alone">
      <R d={0} as="img" className="doodle sad float" src="/deck/sad.webp" alt="" />
      <h2 className="huge">
        <R d={1} as="span" className="pink">
          {T.a}
        </R>{" "}
        <R d={2} as="span" className="lime">
          {T.b}
        </R>
      </h2>
    </div>
  );
}

// ---------- 3 · revolut ----------
function Revolut({ T }) {
  return (
    <div className="s-revolut">
      <h2 className="huge lime">
        <R d={0} as="span">
          {T.a}
        </R>
        <br />
        <R d={1} as="span">
          {T.b}
        </R>
      </h2>
      <R d={2} as="img" className="doodle rev float" src="/deck/revolut.webp" alt="" />
    </div>
  );
}

// ---------- 4 · 71% ----------
function Question({ T }) {
  return (
    <div className="s-question">
      <R d={0} as="h3" className="kick">
        <span className="pink">{T.a}</span> <span className="lime">{T.b}</span>
      </R>
      <R d={1} className="stat lime">
        <Count to={71} delay={350} />%
      </R>
      <R d={2} as="b" className="src">
        {T.src}
      </R>
      <R d={3} as="p" className="body">
        {T.body}
      </R>
      <R d={2} as="img" className="doodle walk" src="/deck/friends.webp" alt="" />
    </div>
  );
}

// ---------- 5 · got a ticket? ----------
function Ticket({ T }) {
  return (
    <div className="s-ticket">
      <div className="txt">
        <R d={0} as="h2" className="huge pink">
          {T.h}
        </R>
        <R d={1} as="p" className="lead">
          {T.body}
        </R>
      </div>
      <R d={2} as="img" className="doodle tk float" src="/deck/ticket.webp" alt="" />
    </div>
  );
}

// ---------- 6 · the alternative ----------
function Alt({ T }) {
  return (
    <div className="s-alt">
      <R d={0} as="h2" className="h1 pink">
        {T.h}
      </R>
      <div className="cols">
        {T.cols.map((c, i) => (
          <R d={1 + i} key={c.name} className="col">
            <h4 className="pink">{c.name}</h4>
            <strong className="lime">{c.stat}</strong>
            <p className="lime">{c.what}</p>
            <small className="pink">{c.who}</small>
          </R>
        ))}
      </div>
      <R d={4} as="img" className="doodle choice float" src="/deck/choice.webp" alt="" />
    </div>
  );
}

// ---------- 7 · positioning ----------
function Position({ T }) {
  return (
    <div className="s-pos">
      <R d={0} as="h2" className="h1 pink">
        {T.h}
      </R>
      <R d={1} as="table" className="cmp">
        <thead>
          <tr>
            {T.head.map((h, i) => (
              <th key={i} className={i === 4 ? "ce" : ""}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {T.rows.map((r, i) => (
            <tr key={i} style={{ "--r": i }}>
              <td>{r[0]}</td>
              {[1, 2, 3].map((j) => (
                <td key={j} className="c">
                  {r[j] ? T.yes : <span className="no">—</span>}
                </td>
              ))}
              <td className="ce c">
                <span className="yes">{T.yes}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </R>
    </div>
  );
}

// ---------- 8 · highview ----------
function High({ T }) {
  const img = ["/deck/ana-post.webp", "/deck/vlad-buy.webp", "/deck/ana-gift.webp"];
  return (
    <div className="s-high">
      <R d={0} as="h3" className="kick pink">
        {T.h}
      </R>
      <div className="steps">
        {T.steps.map((s, i) => (
          <React.Fragment key={i}>
            <R d={1 + i * 2} className="step">
              <img src={img[i]} alt="" />
              <h4 className={i === 1 ? "lime" : "pink"}>{s.h}</h4>
              <p>{s.p}</p>
              <div className="plus">
                {s.plus.map((x) => (
                  <b key={x} className="lime">
                    {x}
                  </b>
                ))}
              </div>
            </R>
            {i < 2 && (
              <R d={2 + i * 2} className="arrow">
                <svg viewBox="0 0 100 30" width="100" height="30">
                  <path d="M4 15 H90 M76 4 L92 15 L76 26" fill="none" stroke="#F9F8FD" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </R>
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

// ---------- 9 · before / after network ----------
const K = 1.2; // the original slide was drawn at 1600 px wide
const p = (x, y) => [x * K, y * K];
const BEFORE = [
  ["Vlad", ...p(98, 408)],
  ["Ali", ...p(255, 408)],
  ["Ana", ...p(411, 408)],
];
const AFTER = {
  top: [
    ["Vlad", ...p(647, 408), true],
    ["Ali", ...p(1001, 408)],
    ["Ana", ...p(1350, 408), true],
  ],
  mid: [
    ["Radu", ...p(573, 604), 0],
    ["Daria", ...p(776, 604), 0],
    ["Teo", ...p(1001, 604), 1],
    ["Mara", ...p(1164, 604), 2],
    ["Dan", ...p(1349, 604), 2, true],
  ],
  low: [
    ["Mia", ...p(516, 797), 0],
    ["Doru", ...p(631, 797), 0],
    ["Luca", ...p(776, 797), 1],
    ["Iris", ...p(943, 797), 2],
    ["Paul", ...p(1058, 797), 2],
    ["Eva", ...p(1164, 797), 3],
    ["Alex", ...p(1292, 797), 4],
    ["Ioana", ...p(1407, 797), 4],
  ],
};
const NR = 45 * K;
function Fan(parent, kids, ybar) {
  // elbow connector: down from the parent, across, then down into each child
  const [px, py] = [parent[1], parent[2] + NR];
  const xs = kids.map((k) => k[1]);
  const lo = Math.min(px, ...xs);
  const hi = Math.max(px, ...xs);
  let d = `M${px} ${py} V${ybar} M${lo} ${ybar} H${hi}`;
  for (const k of kids) d += ` M${k[1]} ${ybar} V${k[2] - NR - 4}`;
  return d;
}
function Tree({ T }) {
  const logoY = 330;
  const node = (n, i, cls, d) => (
    <g key={n[0] + i} className={"nd " + cls} style={{ "--d": d }}>
      <circle cx={n[1]} cy={n[2]} r={NR} />
      <text x={n[1]} y={n[2] + 9}>
        {n[0]}
      </text>
    </g>
  );
  const nib = (n, d) => (
    <g key={"nb" + n[0]} className="nib" style={{ "--d": d }}>
      <path d={`M${n[1] + NR + 4} ${n[2]} H${n[1] + NR + 34}`} stroke="#FF9AD6" strokeWidth="3" />
      <path d={`M${n[1] + NR + 28} ${n[2] - 6} L${n[1] + NR + 38} ${n[2]} L${n[1] + NR + 28} ${n[2] + 6}`} fill="#FF9AD6" />
      <image href="/deck/nibiru-logo.webp" x={n[1] + NR + 40} y={n[2] - 22} width={180} height={44} />
    </g>
  );
  const parentsMid = AFTER.top;
  return (
    <div className="s-tree">
      <R d={0} as="h3" className="kick abs" style={{ left: 56, top: 60 }}>
        <span className="pink">{T.before}</span> <span className="lime">{T.ce}</span>
      </R>
      <R d={4} as="h3" className="kick abs" style={{ left: 946, top: 60 }}>
        <span className="pink">{T.after}</span> <span className="lime">{T.ce}</span>
      </R>
      <svg className="tree" viewBox="0 0 1920 1080" width="1920" height="1080">
        <image className="lg" style={{ "--d": 1 }} href="/deck/bp-logo.webp" x={255 * K - 120} y={150 * K} width={240} height={150} />
        <path className="ln grey" style={{ "--d": 2 }} d={Fan([0, 255 * K, logoY - NR], BEFORE, 320 * K)} />
        {BEFORE.map((n, i) => node(n, i, "white", 3 + i * 0.3))}

        <image className="lg" style={{ "--d": 5 }} href="/deck/bp-logo.webp" x={1000 * K - 120} y={150 * K} width={240} height={150} />
        <path className="ln grey" style={{ "--d": 6 }} d={Fan([0, 1000 * K, logoY - NR], AFTER.top, 320 * K)} />
        {AFTER.top.map((n, i) => node(n, i, "white", 7 + i * 0.3))}
        {AFTER.top.filter((n) => n[3]).map((n) => nib(n, 8.5))}
        {[0, 1, 2].map((pi) => (
          <path key={"m" + pi} className="ln lime" style={{ "--d": 9 }} d={Fan(parentsMid[pi], AFTER.mid.filter((m) => m[3] === pi), 505 * K)} />
        ))}
        {AFTER.mid.map((n, i) => node(n, i, "lime", 10 + i * 0.25))}
        {AFTER.mid.filter((n) => n[4]).map((n) => nib(n, 11.5))}
        {[0, 1, 2, 3, 4].map((pi) => (
          <path key={"l" + pi} className="ln lime" style={{ "--d": 12 }} d={Fan(AFTER.mid[pi], AFTER.low.filter((m) => m[3] === pi), 700 * K)} />
        ))}
        {AFTER.low.map((n, i) => node(n, i, "lime", 13 + i * 0.2))}
      </svg>
      <R d={14} as="h2" className="tag lime">
        {T.tag.map((l) => (
          <span key={l}>{l}</span>
        ))}
      </R>
    </div>
  );
}

// ---------- 10 · the flows ----------
function Flows({ T }) {
  const icons = ["/deck/icon11.svg", "/deck/icon12.svg", "/deck/icon14.svg"];
  return (
    <div className="s-flows">
      <R d={0} as="h3" className="kick">
        {T.h} <i className="wave" style={{ WebkitMaskImage: "url(/deck/icon13.svg)", maskImage: "url(/deck/icon13.svg)" }} />
      </R>
      <div className="cards">
        {T.cards.map((c, i) => (
          <R d={1 + i} key={i} className={"card " + (i === 1 ? "pink" : "lime")}>
            <h4 className="pink">{c.h}</h4>
            <p>{c.p}</p>
            <i className="ic" style={{ WebkitMaskImage: `url(${icons[i]})`, maskImage: `url(${icons[i]})` }} />
          </R>
        ))}
      </div>
    </div>
  );
}

// ---------- 11 · the money ----------
function Money({ T }) {
  return (
    <div className="s-money">
      <R d={0} as="img" className="doodle ana" src="/deck/ana-post.webp" alt="" />
      <div className="prices">
        {T.steps.map((s, i) => (
          <React.Fragment key={i}>
            {i > 0 && (
              <R d={i * 2} as="span" className="arr">
                →
              </R>
            )}
            <R d={1 + i * 2} className={"price" + (i === 3 ? " best" : "")}>
              <small className={i === 0 ? "grey" : "pink"}>
                {s.l}
                {s.s && <em>{s.s}</em>}
              </small>
              <strong>
                {T.cur[0]}
                {i === 0 ? s.v : <Count from={T.steps[i - 1].v} to={s.v} delay={300 + i * 420} ms={700} />}
                {T.cur[1]}
              </strong>
            </R>
          </React.Fragment>
        ))}
      </div>
      <div className="left">
        <R d={8} as="h3" className="pink">
          {T.day}
        </R>
        <R d={9} as="p">
          {T.dayP}
        </R>
        <R d={10} as="h3" className="lime">
          {T.fan}
        </R>
        <R d={11} as="p">
          {T.fanP}
        </R>
      </div>
      <R d={9} as="table" className="money-t">
        <thead>
          <tr>
            {T.head.map((h, i) => (
              <th key={i} className={["", "pink", "lime"][i]}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {T.rows.map((r, i) => (
            <tr key={i} className={i === 3 ? "tot" : ""} style={{ "--r": i }}>
              <td>{r[0]}</td>
              <td className="pink">{r[1]}</td>
              <td className="lime">{r[2]}</td>
            </tr>
          ))}
        </tbody>
      </R>
    </div>
  );
}

// ---------- 12 · live vote (live.jsx) ----------
function Live({ T, lang, active }) {
  return <LiveSlide T={T} lang={lang} active={active} />;
}

// ---------- 13 · reach: one simple ad widens the net (a quick slide that moves on by itself) ----------
// The room in the middle, their friends around it, then the ad reaches fans with the same taste (the audiences from Admin › Marketing & Ads).
const REACH_MS = 6500; // time on screen before it goes to the AI slide (only when arriving forwards)
const RC = { x: 960, y: 600 };
const RINGS = [
  { rx: 270, ry: 150, n: 8, t: 1.0 },
  { rx: 530, ry: 275, n: 18, t: 2.0 },
  { rx: 800, ry: 385, n: 36, t: 3.0 },
];
const LBL_A = -28; // degrees: each ring's label sits here, so no node is drawn there
const SEG_A = [205, 150, 112, 30]; // ring 3: where the audiences show
const ROOM = ["/img/chibi/bp-1.webp", "/img/chibi/nb-3.webp", "/img/chibi/bp-4.webp", "/img/chibi/nb-1.webp", "/img/chibi/bp-2.webp", "/img/chibi/nb-5.webp", "/img/chibi/bp-6.webp"];
const onRing = (g, a, k = 1) => ({ x: RC.x + Math.cos((a * Math.PI) / 180) * g.rx * k, y: RC.y + Math.sin((a * Math.PI) / 180) * g.ry * k });
function reachNet() {
  let s = 7;
  const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const gap = (a, b, w) => Math.abs(((a - b + 540) % 360) - 180) < w;
  const rings = RINGS.map((g, ri) => {
    const out = [];
    for (let k = 0; k < g.n; k++) {
      const a = (k / g.n) * 360 + (ri === 0 ? 22.5 : ri * 11) + (ri ? (rnd() - 0.5) * 8 : 0);
      if (gap(a, LBL_A, ri === 2 ? 9 : 16) || (ri === 2 && SEG_A.some((b) => gap(a, b, 9)))) continue;
      const p = onRing(g, a, ri ? 1 + (rnd() - 0.5) * 0.14 : 1);
      out.push({ ...p, c: k % 2, d: g.t + ((((a % 360) + 360) % 360) / 360) * 0.45 });
    }
    return out;
  });
  // every node hangs off the nearest node of the ring inside it; the room hangs off the ad
  const near = (list, p) => list.reduce((b, q) => (Math.hypot(q.x - p.x, q.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? q : b));
  const links = rings.flatMap((ring, ri) => ring.map((p) => ({ ri, from: ri === 0 ? RC : near(rings[ri - 1], p), to: p })));
  // the people the ad can still reach, past the last ring
  const halo = Array.from({ length: 90 }, () => ({ ...onRing(RINGS[2], rnd() * 360, 0.95 + rnd() * 0.55), r: 2 + rnd() * 3.5, d: 3.7 + rnd() * 1.2 })).filter((p) => p.x > 30 && p.x < 1890 && p.y > 200 && p.y < 1000);
  return { rings, links, halo };
}
const NET = reachNet();
function Reach({ T, active, dir, next }) {
  const nx = useRef(next);
  nx.current = next;
  useEffect(() => {
    if (!active || dir < 0) return;
    const id = setTimeout(() => nx.current?.(), REACH_MS);
    return () => clearTimeout(id);
  }, [active, dir]);
  const pos = (p) => ({ left: p.x, top: p.y });
  return (
    <div className="s-reach">
      <R d={0} as="h2" className="h1">
        <span className="lime">{T.a}</span> <span className="pink">{T.b}</span>
      </R>
      <svg className="net" viewBox="0 0 1920 1080" width="1920" height="1080" aria-hidden="true">
        {RINGS.map((g, i) => (
          <ellipse key={"o" + i} className="orbit" cx={RC.x} cy={RC.y} rx={g.rx} ry={g.ry} style={{ "--t": g.t - 0.2 + "s" }} />
        ))}
        {[0, 1, 2].map((i) => (
          <ellipse key={"w" + i} className="wave" cx={RC.x} cy={RC.y} rx={RINGS[2].rx * 1.18} ry={RINGS[2].ry * 1.18} style={{ "--t": 1.6 + i * 0.75 + "s" }} />
        ))}
        {NET.links.map((l, i) => (
          <path key={"l" + i} className={"lk r" + l.ri + (l.to.c ? " p" : "")} d={`M${l.from.x} ${l.from.y} L${l.to.x} ${l.to.y}`} pathLength="1" style={{ "--t": l.to.d - 0.25 + "s" }} />
        ))}
        {NET.halo.map((p, i) => (
          <circle key={"h" + i} className="hl" cx={p.x} cy={p.y} r={p.r} style={{ "--t": p.d + "s" }} />
        ))}
        {NET.rings.slice(1).flatMap((ring, ri) =>
          ring.map((p, i) => <circle key={ri + "n" + i} className={"nd r" + (ri + 1) + (p.c ? " p" : "")} cx={p.x} cy={p.y} r={ri ? 8 : 13} style={{ "--t": p.d + "s" }} />),
        )}
      </svg>
      {NET.rings[0].map((p, i) => (
        <img key={"a" + i} className={"room" + (p.c ? " p" : "")} src={ROOM[i % ROOM.length]} alt="" style={{ ...pos(p), "--t": p.d + "s" }} />
      ))}
      <div className="ad" style={pos(RC)}>
        <img src="/deck/ugc.webp" alt="" />
        <em>{T.ad}</em>
        <b>{T.cta}</b>
      </div>
      {RINGS.map((g, i) => (
        <span key={"t" + i} className={"rlbl r" + i} style={{ ...pos(onRing(g, LBL_A)), "--t": g.t + 0.25 + "s" }}>
          {T.rings[i]}
        </span>
      ))}
      {SEG_A.map((a, i) => (
        <span key={"s" + i} className={"seg" + (i % 2 ? " p" : "")} style={{ ...pos(onRing(RINGS[2], a)), "--t": 3.25 + i * 0.14 + "s" }}>
          {T.segs[i]}
        </span>
      ))}
    </div>
  );
}

// ---------- 14 · what we do with AI ----------
// Column 3 cycles: the template → a new character in the same shot → the same shot in Memphis.
const TEMPLATES = [
  ["/deck/tpl-gate.webp", "/deck/swap-gate.webp", "/deck/mswap-gate.webp"],
  ["/deck/ugc.webp", "/deck/swap-ugc.webp", "/deck/mswap-ugc.webp"],
  ["/deck/tpl-sunrise.webp", "/deck/swap-sunrise.webp", "/deck/mswap-sunrise.webp"],
];
const GALLERY = ["/img/chibi/bp-1.webp", "/img/chibi/nb-3.webp", "/img/chibi/bp-4.webp", "/img/chibi/nb-1.webp"];
function Ai({ T, all, lang, active }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setTick((t) => t + 1), 2600);
    return () => clearInterval(id);
  }, [active]);
  const alt = tick % 2 === 1; // column 1: chibi ↔ Memphis
  const step = tick % 3; // column 3: template → new character → Memphis
  const d = useDeckData("all", active);
  const segs = (d?.segments || []).slice().sort((a, b) => b.share - a.share).slice(0, 4);
  const top = Math.max(1, ...segs.map((s) => s.share));
  return (
    <div className="s-ai">
      <R d={0} as="h2" className="h1">
        <span className="lime">{T.h.split(" ").slice(0, -1).join(" ")}</span> <span className="pink">{T.h.split(" ").slice(-1)}</span>
      </R>
      <div className="cols">
        <R d={1} className="col">
          <div className="vis chibis">
            <span className="heroes">
              <img className="hero" src="/deck/hero.webp" alt="" />
              <img className={"hero alt" + (alt ? " on" : "")} src="/deck/memphis-hero.webp" alt="" />
              <em className="look-tag">{alt ? "Memphis" : "Chibi 3D"}</em>
            </span>
            {GALLERY.map((g, i) => (
              <img key={g} className="mini" src={g} alt="" style={{ "--i": i }} />
            ))}
          </div>
          <Head c={T.cols[0]} />
        </R>
        <R d={2} className="col">
          <div className="vis segs">
            {segs.map((s, i) => (
              <div key={s.id} className="seg" style={{ "--i": i }}>
                <span>{s[lang] || s.ro}</span>
                <i>
                  <b style={{ width: (s.share / top) * 100 + "%" }} />
                </i>
                <em>
                  {s.share}% {T.share}
                </em>
              </div>
            ))}
          </div>
          <Head c={T.cols[1]} />
        </R>
        <R d={3} className="col">
          <div className={"vis tpls" + (step === 2 ? " m" : "")}>
            {TEMPLATES.map((srcs, i) => (
              <div key={srcs[0]} className="phone" style={{ "--i": i }}>
                {srcs.map((src, j) => (
                  <img key={src} src={src} alt="" className={j ? "swap" + (step >= j ? " on" : "") : ""} style={{ transitionDelay: i * 0.18 + "s" }} />
                ))}
              </div>
            ))}
            <span className="swap-lbl">
              ↻ {T.swap} <em className="look">{step === 2 ? all.finale.styles.memphis : all.finale.styles.chibi}</em>
            </span>
          </div>
          <Head c={T.cols[2]} />
        </R>
      </div>
    </div>
  );
}
const Head = ({ c }) => (
  <div className="txt">
    <span className="k">{c.k}</span>
    <h4>{c.h}</h4>
    <p>{c.p}</p>
  </div>
);

// ---------- 15 · finale: our LinkedIn codes on the left, the crew loop on the right ----------
// The loop slides from one look to the other every 3 s, like the style picker in the app (V flips it now).
// No big screens: the chibi loop was made from a clean frame (_backup/finale-clean-frames), the Memphis one has them painted out (static patch, locked-off camera).
const FINALE = {
  chibi: { video: "/deck/finale-chibi.mp4?v=4", poster: "/deck/finale-chibi-poster.webp?v=4" },
  memphis: { video: "/deck/finale-memphis.mp4?v=4", poster: "/deck/finale-memphis-poster.webp?v=4" },
};
const FLIP_MS = 3000;
const WIPE_MS = 1000; // keep in step with the clip-path transition in deck.css
function Finale({ T, active }) {
  const vids = useRef([]);
  const [memphis, setMemphis] = useState(false);
  const [moving, setMoving] = useState(false);
  const [tick, setTick] = useState(0);
  const flip = () => {
    setMemphis((m) => !m);
    setMoving(true);
  };
  // play only while on screen
  useEffect(() => {
    vids.current.forEach((el) => (active ? el?.play?.().catch(() => {}) : el?.pause?.()));
    if (!active) setMemphis(false);
  }, [active]);
  // flip on a timer; V flips now and restarts the timer
  useEffect(() => {
    if (!active) return;
    const id = setInterval(flip, FLIP_MS);
    const k = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.("input, textarea")) return;
      if (e.key === "v" || e.key === "V") (flip(), setTick((t) => t + 1));
    };
    addEventListener("keydown", k);
    return () => (clearInterval(id), removeEventListener("keydown", k));
  }, [active, tick]);
  useEffect(() => {
    if (!moving) return;
    const id = setTimeout(() => setMoving(false), WIPE_MS + 100);
    return () => clearTimeout(id);
  }, [moving, memphis]);
  const layer = (look, i) => (
    <div className={"layer " + look}>
      <video ref={(el) => (vids.current[i] = el)} src={FINALE[look].video} poster={FINALE[look].poster} muted loop playsInline autoPlay preload="auto" />
    </div>
  );
  const card = (who, bg) => (
    <div className={"li-card " + who}>
      <div className="qr" style={{ background: bg }}>
        <QRArt text={LINKEDIN[who]} size={250} fg="#0b0b10" bg={bg} pad={1} ec="M" gap={0.015} />
      </div>
      <div className="who">
        <b>{T[who]}</b>
        <span>{T.li} ↗</span>
      </div>
    </div>
  );
  return (
    <div className="s-finale">
      <div className="side">
        <R d={0} className="brand">
          <Mark size={70} id="mk-fin" />
          <b>
            <span className="lime">crew</span> <span className="pink">engine</span>
          </b>
        </R>
        <R d={1}>{card("ali", "#D8FF47")}</R>
        <R d={2}>{card("teo", "#FF9AD6")}</R>
      </div>
      <div className="main">
        <div className="quote">
          <R d={1} as="p" className="kick-line">
            {T.kick}
          </R>
          <R d={2} as="p">
            {T.line[0]}
            <b className="lime">{T.line[1]}</b>
            {T.line[2]}
            <b className="pink">{T.line[3]}</b>
            {T.line[4]}
          </R>
        </div>
        <R d={2} className={"slider" + (memphis ? " m" : "") + (moving ? " moving" : "")}>
          {layer("chibi", 0)}
          {layer("memphis", 1)}
          <i className="knob" aria-hidden="true">
            <span>‹ ›</span>
          </i>
        </R>
      </div>
    </div>
  );
}

export const SLIDES = [
  { id: "intro", C: Intro, t: "title" },
  { id: "title", C: Title, t: "title" },
  { id: "alone", C: Alone, t: "alone" },
  { id: "revolut", C: Revolut, t: "revolut" },
  { id: "question", C: Question, t: "question" },
  { id: "ticket", C: Ticket, t: "ticket" },
  { id: "alt", C: Alt, t: "alt" },
  { id: "pos", C: Position, t: "pos" },
  { id: "high", C: High, t: "high" },
  { id: "tree", C: Tree, t: "tree" },
  { id: "flows", C: Flows, t: "flows" },
  { id: "engine", C: Engine, t: "engine" },
  { id: "money", C: Money, t: "money" },
  { id: "live", C: Live, t: "live", dots: false },
  { id: "reach", C: Reach, t: "reach", dots: false },
  { id: "ai", C: Ai, t: "ai" },
  { id: "radar", C: RadarSlide, t: "radar" },
  { id: "strategy", C: StrategySlide, t: "strategy" },
  { id: "league", C: LeagueSlide, t: "league" },
  { id: "anywhere", C: Anywhere, t: "anywhere" },
  { id: "finale", C: Finale, t: "finale" },
];
