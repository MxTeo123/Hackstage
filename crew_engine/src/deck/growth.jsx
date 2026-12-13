// The slides that show what Crew Engine adds on top of a referral code: the sales radar, the AI accelerators, how the
// AI changes its strategy (110% target, swapped mechanics, switched events), the national city league and why the same
// engine sells concerts, parties, cinema or sport.
// The radar and league slides read /api/growth live. The radar slide starts the simulated market when it opens (no PIN);
// S stops / restarts it (no button on the slide: only the presenter knows the key).
import React, { useEffect, useRef, useState } from "react";
import { Zap, Camera, Users, Swords, Building2, Mic, Disc3, Clapperboard, Drama, Trophy, Laptop, Target, Shuffle, ArrowRightLeft } from "lucide-react";

const R = ({ d = 0, as: Tag = "div", className = "", children, ...p }) => (
  <Tag className={"rv " + className} style={{ "--d": d, ...(p.style || {}) }} {...p}>
    {children}
  </Tag>
);

// silhouette icons (dark glyph on a lime / pink disc) instead of emoji
const KIND_ICON = { flash: Zap, ugc: Camera, quest: Users, battle: Swords };
const VERT_ICON = { mic: Mic, party: Disc3, film: Clapperboard, drama: Drama, sport: Trophy, laptop: Laptop };
const STRAT_ICON = { target: Target, swap: Shuffle, move: ArrowRightLeft };
const noEmoji = (s) => String(s || "").replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "").replace(/\s{2,}/g, " ").trim();
// what the radar calls a row: under 100% of the needed pace it shows the lei missing, above it how well it does (110% = target)
const stLabel = (r, T) => (r.status === "hot" ? T.st.hot : r.status === "ok" ? (r.pace >= 1 ? T.st.ok : T.st.near) : T.st[r.status]);

// ---------- data: /api/growth, reloaded on engine events (SSE) with a slow poll as a fallback ----------
export function useGrowth(on = true) {
  const [data, setData] = useState(null);
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (!on) return;
    let alive = true;
    let timer = null;
    let last = 0;
    const load = async () => {
      last = Date.now();
      try {
        const r = await fetch("/api/growth", { cache: "no-store" });
        if (r.ok && alive) setData(await r.json());
      } catch {}
    };
    const soon = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        load();
      }, Math.max(0, 600 - (Date.now() - last)));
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
  }, [on, nonce]);
  return [data, () => setNonce((n) => n + 1)];
}

// ---------- engine: why this is not a plain referral system ----------
export function Engine({ T }) {
  const vis = [
    <div key="0" className="ev-radar">
      {[0.32, 0.55, 0.78, 1.05, 1.3].map((v, i) => (
        <i key={i} style={{ "--w": Math.min(1, v / 1.4), "--i": i }} className={v < 0.6 ? "c" : v < 0.9 ? "s" : "o"} />
      ))}
    </div>,
    <div key="1" className="ev-offer">
      <span>
        <Zap /> Flash 4×
      </span>
      <span>
        <Camera /> UGC +2
      </span>
      <span>
        <Users /> Quest 3/3
      </span>
      <span>
        <Building2 /> vs <Building2 />
      </span>
    </div>,
    <div key="2" className="ev-pod">
      {[2, 1, 3].map((r) => (
        <i key={r} style={{ height: [0, 120, 86, 60][r] }}>
          <b>{r}</b>
        </i>
      ))}
    </div>,
    <div key="3" className="ev-coin">
      <i>+3</i>
    </div>,
  ];
  return (
    <div className="s-engine">
      <R d={0} as="h3" className="kick pink">
        {T.h}
      </R>
      <R d={1} as="p" className="sub">
        {T.sub}
      </R>
      <div className="loop">
        {T.cards.map((c, i) => (
          <React.Fragment key={i}>
            <R d={2 + i * 2} className={"ecard " + (i % 2 ? "pink" : "lime")}>
              <span className="k">{c.k}</span>
              <h4>{c.h}</h4>
              <p>{c.p}</p>
              {vis[i]}
            </R>
            {i < 3 && (
              <R d={3 + i * 2} className="earr">
                →
              </R>
            )}
          </React.Fragment>
        ))}
      </div>
      <R d={10} className="back">
        <svg viewBox="0 0 1728 120" width="1728" height="120" aria-hidden="true">
          <path d="M1530 4 V60 Q1530 100 1490 100 H238 Q198 100 198 60 V18" fill="none" stroke="#ff9ad6" strokeWidth="6" strokeLinecap="round" pathLength="100" />
          <path d="M182 34 L198 12 L214 34" fill="none" stroke="#ff9ad6" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <b>{T.back}</b>
      </R>
    </div>
  );
}

// ---------- radar: live, from the engine ----------
// The simulated market starts by itself when the slide opens (no PIN); S stops or restarts it.
async function toggleSim(on) {
  const r = await fetch("/api/growth/sim", { method: "POST", headers: { "content-type": "application/json", "x-crew": "1" }, body: JSON.stringify({ on }) });
  if (!r.ok) throw new Error("http");
  return r.json();
}

export function RadarSlide({ T, lang, active }) {
  const [d, reload] = useGrowth(active);
  const sim = d?.sim?.on;
  const flip = async () => {
    try {
      await toggleSim(!sim);
      reload();
    } catch {}
  };
  const flipRef = useRef(flip);
  flipRef.current = flip;
  useEffect(() => {
    if (!active) return;
    toggleSim(true).then(reload, () => {});
    const k = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.("input, textarea")) return;
      if (e.key === "s" || e.key === "S") flipRef.current();
    };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [active]);
  const nm = (x) => (lang === "en" ? x.name_en : x.name_ro);
  const tx = (x, k) => x[k + "_" + lang] ?? x[k + "_ro"];
  // what this offer replaced: another mechanic on the same event, another event, or a category that hit its target
  const org = (o) => o && T.org[o.type]?.replace("{k}", tx(o, "kind")).replace("{n}", tx(o, "name"));
  const fmt = (n) => Math.round(n || 0).toLocaleString(lang === "en" ? "en-GB" : "ro-RO");
  const rows = (d?.radar || []).filter((r) => r.status !== "full").slice(0, 8);
  const live = (d?.accelerators || []).filter((a) => a.status === "live").slice(0, 3);
  const tot = d?.totals;
  return (
    <div className="s-radar">
      <R d={0} as="h2" className="h1">
        <span className="lime">{T.h[0]}</span> <span className="pink">{T.h[1]}</span>
      </R>
      <R d={1} className="rd-l">
        <h4>{T.left}</h4>
        {rows.map((r) => (
          <div key={r.festival_id + r.slot_id} className={"rd-row " + r.status}>
            <span className="nm">
              <i className={r.festival_id} /> {nm(r)}
            </span>
            <span className="bar">
              <b style={{ width: Math.min(100, ((r.pace || 0) / 1.5) * 100) + "%" }} />
              <u />
            </span>
            <span className="pc">{Math.round((r.pace || 0) * 100)}%</span>
            <span className="st">
              {r.accel ? (
                <em>
                  AI <Zap />
                </em>
              ) : r.parked_until ? (
                <em className="park">{T.st.park}</em>
              ) : r.gap_day ? (
                `−${fmt(r.gap_day)} lei`
              ) : (
                stLabel(r, T)
              )}
            </span>
          </div>
        ))}
      </R>
      <R d={2} className="rd-r">
        <h4>{T.right}</h4>
        {live.length === 0 && <p className="none">{T.none}</p>}
        {live.map((a) => {
          const K = KIND_ICON[a.kind] || Zap;
          return (
          <div key={a.id} className={"rd-acc k-" + a.kind}>
            <span className="kd">
              <i className="dk-ico sm">
                <K />
              </i>
              {lang === "en" ? a.kind_en : a.kind_ro} · {nm(a)}
              <small>{T.left_h.replace("{t}", Math.max(0, Math.round((a.ends_at - d.now) / 3600e3)))}</small>
            </span>
            <b>{noEmoji(tx(a, "hook"))}</b>
            <span className="fx">
              {T.facts(a.extra, a.joined)}
              {a.origin && <em className="org">{org(a.origin)}</em>}
            </span>
          </div>
          );
        })}
        {tot && (
          <div className="rd-tot">
            <div>
              <b>+{fmt(tot.extra)}</b>
              <small>{T.extra}</small>
            </div>
            <div>
              <b>{fmt(tot.net)}</b>
              <small>{T.net}</small>
            </div>
            <div>
              <b>{Math.round(tot.roi * 100)}%</b>
              <small>{T.roi}</small>
            </div>
          </div>
        )}
      </R>
    </div>
  );
}

// ---------- strategy: at 110% the AI steps out; what doesn't catch on gets swapped, then the event changes ----------
export function StrategySlide({ T, lang, active }) {
  const [d] = useGrowth(active);
  const L = (x, k) => x?.[k + "_" + lang] ?? x?.[k + "_ro"];
  const latest = (type) => (d?.strategy || []).find((x) => x.data?.type === type);
  const ago = (t) => {
    const h = Math.max(0, Math.round((d.now - t) / 3600e3));
    return h < 24 ? T.agoH(h) : T.agoD(Math.round(h / 24));
  };
  const pc = (x) => Math.round((x || 0) * 100) + "%";
  const ex = {
    target: (x) => [
      <>
        <b>{L(x.from, "name")}</b> <em className="pc">{x.pace == null ? T.soldOut : pc(x.pace)}</em>
      </>,
      <>
        {L(x.from, "kind")} {T.stopped} <i>→</i> {x.to ? `${L(x.to, "name")} · ${L(x.to, "kind")}` : T.pool}
      </>,
    ],
    swap: (x) => [
      <b>{L(x.from, "name")}</b>,
      <>
        <s>{L(x.from, "kind")}</s> <small>+{pc(x.lift)}</small> <i>→</i> {L(x.to, "kind")}
      </>,
    ],
    move: (x) => [
      <>
        <b>{L(x.from, "name")}</b> <i>→</i> <b>{x.to ? L(x.to, "name") : T.pool}</b>
      </>,
      <>
        {(L(x, "failed") || []).join(" + ")} {T.noCatch}
      </>,
    ],
  };
  return (
    <div className="s-strat">
      <R d={0} as="h3" className="kick pink">
        {T.kick}
      </R>
      <R d={1} as="h2" className="h1 lime">
        {T.h}
      </R>
      <R d={2} className="track">
        {T.zones.map((z, i) => (
          <span key={i} className={"z z" + i}>
            {z}
          </span>
        ))}
        <em className="tk t90">90%</em>
        <em className="tk t110">110%</em>
      </R>
      <div className="cards">
        {T.cards.map((c, i) => {
          const I = STRAT_ICON[c.t];
          const x = latest(c.t);
          const [l1, l2] = x ? ex[c.t](x.data) : [];
          return (
            <R d={3 + i} key={c.t} className={"scard" + (i % 2 ? " pink" : "")}>
              <i className={"dk-ico" + (i % 2 ? " pink" : "")}>
                <I />
              </i>
              <span className="when">{c.when}</span>
              <h4>{c.h}</h4>
              <div className="ex" key={x?.id || "none"}>
                {x ? (
                  <>
                    <span className="sx-live">
                      <i /> {T.live} · {ago(x.created_at)}
                    </span>
                    <p className="l1">{l1}</p>
                    <p className="l2">{l2}</p>
                  </>
                ) : (
                  <p className="l2">{T.waiting}</p>
                )}
              </div>
            </R>
          );
        })}
      </div>
    </div>
  );
}

// ---------- league: the cities on a map of Romania ----------
// a rough outline (lon, lat), enough to recognise the country on a slide
const RO = [
  [22.88, 47.95], [23.5, 48.0], [24.05, 47.95], [24.9, 47.73], [25.9, 47.97], [26.63, 48.26], [27.25, 47.75], [27.75, 47.3], [28.1, 46.95], [28.25, 46.45], [28.15, 45.95], [28.17, 45.47],
  [28.75, 45.25], [29.3, 45.4], [29.7, 45.2], [29.62, 44.82], [29.0, 44.6], [28.75, 44.3], [28.62, 43.95], [28.58, 43.74], [27.95, 43.95], [27.25, 44.12], [26.6, 44.05], [26.0, 43.88],
  [25.4, 43.62], [24.6, 43.72], [23.8, 43.78], [23.0, 43.82], [22.88, 44.05], [22.6, 44.3], [22.4, 44.72], [21.6, 44.75], [21.36, 45.0], [20.75, 45.5], [20.26, 46.11], [20.8, 46.27],
  [21.3, 46.65], [21.65, 47.05], [22.0, 47.4], [22.35, 47.75],
];
// equirectangular around 46°N: 98 px per degree of longitude, 98 / cos(46°) ≈ 141 px per degree of latitude
const xy = (lon, lat) => [(lon - 20.1) * 98 + 20, (48.45 - lat) * 141 + 30];
const OUTLINE = "M" + RO.map(([a, b]) => xy(a, b).map((v) => v.toFixed(1)).join(" ")).join(" L") + " Z";

export function LeagueSlide({ T, lang, active }) {
  const [d] = useGrowth(active);
  const lg = d?.league || [];
  const max = Math.max(1, ...lg.map((c) => c.xp));
  const fmt = (n) => Math.round(n || 0).toLocaleString(lang === "en" ? "en-GB" : "ro-RO");
  const nm = (c) => (lang === "en" ? c.en : c.ro);
  return (
    <div className="s-league">
      <R d={0} as="h3" className="kick pink">
        {T.kick}
      </R>
      <R d={1} as="h2" className="h1 lime">
        {T.h}
      </R>
      <R d={2} className="map">
        <svg viewBox="0 0 1000 740" width="1000" height="740" aria-hidden="true">
          <path d={OUTLINE} className="ro" />
          {lg
            .slice()
            .reverse()
            .map((c) => {
              const [x, y] = xy(c.lon, c.lat);
              const r = 12 + 50 * Math.sqrt(c.xp / max);
              return (
                <g key={c.id} className={"city" + (c.rank === 1 ? " top" : "")} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
                  <circle r={r} />
                  <text y={-r - 12}>{nm(c)}</text>
                  <text className="xp" y={6}>
                    {c.rank}
                  </text>
                </g>
              );
            })}
        </svg>
      </R>
      <R d={3} className="board">
        {lg.slice(0, 6).map((c) => (
          <div key={c.id} className={"lrow" + (c.rank === 1 ? " top" : "")}>
            <span className="rk">{c.rank}</span>
            <span className="nm">{nm(c)}</span>
            <span className="bar">
              <b style={{ width: (c.xp / max) * 100 + "%" }} />
            </span>
            <span className="xp">
              {fmt(c.xp)} <small>XP</small>
            </span>
            <span className="day">{c.day ? `+${fmt(c.day)} ${T.today}` : ""}</span>
          </div>
        ))}
      </R>
    </div>
  );
}

// ---------- anywhere: the same engine for every event that has seats which expire ----------
export function Anywhere({ T }) {
  return (
    <div className="s-any">
      <R d={0} as="h3" className="kick pink">
        {T.kick}
      </R>
      <div className="formula">
        {T.parts.map((p, i) => (
          <React.Fragment key={i}>
            {i > 0 && (
              <R d={1 + i * 2 - 1} as="span" className="plus">
                +
              </R>
            )}
            <R d={1 + i * 2} as="span" className={"chip" + (i === 2 ? " ai" : "")}>
              {p}
            </R>
          </React.Fragment>
        ))}
      </div>
      <R d={6} as="p" className="eq">
        = {T.eq}
      </R>
      <div className="verts">
        {T.verts.map((v, i) => {
          const I = VERT_ICON[v.i] || Mic;
          return (
          <R d={7 + i} key={i} className="vert">
            <i className={"dk-ico" + (i % 2 ? " pink" : "")}>
              <I />
            </i>
            <h4>{v.h}</h4>
            <p>
              <b>{v.c}</b> {v.p}
            </p>
          </R>
          );
        })}
      </div>
    </div>
  );
}
