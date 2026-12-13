import React, { useEffect, useMemo, useRef, useState } from "react";
import { Users, Vote, Ticket, Coins, Radio, Maximize, Play, Pause, Bot, Cpu, Flame, Sparkles, UserPlus, Camera, Gift, QrCode, RotateCcw } from "lucide-react";
import { useI18n } from "../i18n.jsx";
import { api, adm, adminPin } from "../api.js";
import { useData, useLive, fmt, ago, useNow, SERIES, FEST_COLOR } from "../lib.js";
import { Logo, LangToggle, QR, Badge } from "../components/ui.jsx";
import { PollCards, Network, Meter, SegmentedBar } from "../components/charts.jsx";

const TXT = {
  ro: { via: { bp: "în aplicația Beach, Please!", nibiru: "în aplicația Nibiru", crew: "" }, scan: "Scanează și intră în crew", room: "Sala", all: "Sala + demo", people: "în crew", votes: "voturi", tickets: "bilete", coins: "coins", inRoom: "în sală acum", poll: "Vot live", needs: "Nevoi & AI", network: "Rețeaua crew", auto: "Auto", needsT: "Unde are nevoie festivalul de vânzări", ai: "Planul AI", noAi: "Rulează AI Engine din Admin ca să vezi planul aici.", ads: "Bugetul de ads «refer a friend» pe audiențe", feed: "Live", host: "HackStage (gazdă)", holder: "Cu bilet", creator: "Creator (a postat)", friend: "Invitat", avg: "medie", boosts: "Boost-uri active", wall: "Chibi wall", wallT: "Toată lumea are un chibi", made: "făcute din poze cu AI", wallHint: "Scanează QR-ul, încarcă o poză și apari aici în 3D.", wallEmpty: "Primul chibi apare aici imediat ce cineva își încarcă poza.", ai3: "AI", reset: "Reset demo", resetT: "Resetezi datele demo?", resetP: "Se șterg oamenii din sală, voturile, biletele, coins-urile și chibi-urile făcute din poze. Istoricul demo (~50 de persoane) se regenerează, iar ceasul revine la ora reală. Nu se poate anula.", pin: "PIN admin", pinBad: "PIN greșit.", cancel: "Anulează", doReset: "Resetează", resetting: "Se resetează…", resetOk: "Date demo resetate", resetErr: "Resetul n-a mers. Încearcă din nou.", radar: "AI Radar", radarT: "Unde nu se vinde, AI-ul lansează oferte", liveAcc: "Oferte AI live acum", noAcc: "Nicio ofertă live. Radarul caută categorii care nu vând.", league: "Liga națională Crew", decisions: "Ce a decis AI-ul", extra: "bilete în plus", extra1: "bilet în plus", net: "contribuție netă", gap: "lipsă/zi", pace: "din ritmul necesar = ținta", left: "încă {t}h", spots: "{n}/{m} locuri", st: { cold: "rece", slow: "lent", near: "aproape", ok: "peste medie", hot: "nivel satisfăcut", full: "plin", park: "pauză 48h" } },
  en: { via: { bp: "in the Beach, Please! app", nibiru: "in the Nibiru app", crew: "" }, scan: "Scan to join the crew", room: "Room", all: "Room + demo", people: "in the crew", votes: "votes", tickets: "tickets", coins: "coins", inRoom: "in the room now", poll: "Live vote", needs: "Needs & AI", network: "Crew network", auto: "Auto", needsT: "Where the festival needs sales", ai: "AI plan", noAi: "Run the AI Engine from Admin to see the plan here.", ads: "«Refer a friend» ad budget by audience", feed: "Live", host: "HackStage (host)", holder: "Has ticket", creator: "Creator (posted)", friend: "Invited", avg: "avg", boosts: "Active boosts", wall: "Chibi wall", wallT: "Everyone gets a chibi", made: "made from photos with AI", wallHint: "Scan the QR, upload a photo and show up here in 3D.", wallEmpty: "The first chibi shows up here as soon as someone uploads a photo.", ai3: "AI", reset: "Reset demo", resetT: "Reset the demo data?", resetP: "This deletes the people in the room, votes, tickets, coins and chibis made from photos. The demo history (~50 people) is regenerated and the clock goes back to real time. It can't be undone.", pin: "Admin PIN", pinBad: "Wrong PIN.", cancel: "Cancel", doReset: "Reset", resetting: "Resetting…", resetOk: "Demo data reset", resetErr: "The reset failed. Try again.", radar: "AI Radar", radarT: "Where it doesn't sell, the AI launches offers", liveAcc: "Live AI offers", noAcc: "No live offer. The radar is looking for categories that don't sell.", league: "National Crew league", decisions: "What the AI decided", extra: "extra tickets", extra1: "extra ticket", net: "net contribution", gap: "gap/day", pace: "of the needed pace = target", left: "{t}h left", spots: "{n}/{m} spots", st: { cold: "cold", slow: "slow", near: "close", ok: "above average", hot: "target met", full: "full", park: "resting 48h" } },
};

export default function Stage() {
  const { lang, L } = useI18n();
  const T = TXT[lang];
  const [scope, setScope] = useState(() => localStorage.getItem("stage_scope") || "all");
  const [slide, setSlide] = useState(0);
  const [auto, setAuto] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [note, setNote] = useState("");
  // live: every server event reloads (throttled to ≤4/s); the 10 s poll only covers a stream that cannot connect
  const d = useData(() => api("/stage?scope=" + scope), { key: scope, interval: 10000 });
  const now = useNow(1000);
  useEffect(() => localStorage.setItem("stage_scope", scope), [scope]);
  useEffect(() => {
    if (!auto) return;
    const id = setInterval(() => setSlide((s) => (s + 1) % SLIDES), 15000);
    return () => clearInterval(id);
  }, [auto]);
  useEffect(() => {
    const k = (e) => {
      if (e.target.tagName === "INPUT" || document.querySelector(".stage-modal")) return;
      if (["1", "2", "3", "4", "5"].includes(e.key)) setSlide(Number(e.key) - 1);
      if (e.key === "a") setAuto((x) => !x);
      if (e.key === "r") setScope((s) => (s === "room" ? "all" : "room"));
      if (e.key === "f") document.documentElement.requestFullscreen?.();
      if (e.key === "ArrowRight") setSlide((s) => (s + 1) % SLIDES);
      if (e.key === "ArrowLeft") setSlide((s) => (s + SLIDES - 1) % SLIDES);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  const s = d.data;
  // server clock (demo clock included) minus this screen's clock, so "5 s ago" keeps ticking between reloads
  const skew = useMemo(() => (s ? s.now - Date.now() : 0), [s]);
  return (
    <div className="stage">
      <header className="stage-top">
        <Logo size={34} />
        <span className="live">
          <Radio size={16} /> LIVE
        </span>
        <div className="stage-tabs">
          {[T.poll, T.needs, T.network, T.wall, T.radar].map((x, i) => (
            <button key={i} className={slide === i ? "on" : ""} onClick={() => setSlide(i)}>
              <kbd>{i + 1}</kbd> {x}
            </button>
          ))}
        </div>
        <div className="stage-ctl">
          <div className="seg sm">
            <button className={scope === "room" ? "on" : ""} onClick={() => setScope("room")}>
              {T.room}
            </button>
            <button className={scope === "all" ? "on" : ""} onClick={() => setScope("all")}>
              {T.all}
            </button>
          </div>
          <button className="icon" onClick={() => setAuto(!auto)} title={T.auto}>
            {auto ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <button className="icon" onClick={() => document.documentElement.requestFullscreen?.()} title="Fullscreen">
            <Maximize size={18} />
          </button>
          <button className="icon" onClick={() => setResetOpen(true)} title={T.reset} aria-label={T.reset}>
            <RotateCcw size={18} />
          </button>
          <LangToggle />
        </div>
      </header>

      {s && (
        <main className="stage-main">
          <aside className="stage-qr">
            <div className="qrbox">
              <QR text={s.joinUrl} size={300} />
              <b>{T.scan}</b>
              {T.via[s.joinTarget] && <em className="qr-via">{T.via[s.joinTarget]}</em>}
              <span>{s.joinUrl.replace(/^https?:\/\//, "")}</span>
            </div>
            <div className="counters">
              <Counter icon={<Users />} n={s.counters.people} label={T.people} />
              <Counter icon={<Vote />} n={s.counters.voters} label={T.votes} />
              <Counter icon={<Ticket />} n={s.counters.tickets} label={T.tickets} />
              <Counter icon={<Coins />} n={s.counters.coins} label={T.coins} />
            </div>
            <div className="inroom">
              <span className="pulse" /> {s.room.people} {T.inRoom} · {s.room.voters} {T.votes} · {s.room.tickets} {T.tickets}
            </div>
          </aside>

          <section className="stage-body">
            {slide === 0 &&
              (s.pollsBy ? (
                // one column per festival, each in its app's order (Nibiru asks the music style first)
                <div className="polls split">
                  {(s.festivals || []).filter((f) => s.pollsBy[f.id]?.length).map((f) => (
                    <div key={f.id} className="fest-polls" style={{ "--fc": f.color }}>
                      <h2 className="fest-h">
                        <i /> {f.name}
                        <small>
                          {Math.max(0, ...s.pollsBy[f.id].map((q) => q.total))} {T.votes}
                        </small>
                      </h2>
                      {s.pollsBy[f.id].map((q) => (
                        <div key={q.id} className="pollrow">
                          <h3>{L(q)}</h3>
                          <PollCards q={q} lang={lang} big />
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="polls">
                  {s.polls.map((q) => (
                    <div key={q.id} className="pollrow">
                      <h2>
                        {L(q)} <small>{q.total} {T.votes}</small>
                      </h2>
                      <PollCards q={q} lang={lang} big />
                    </div>
                  ))}
                </div>
              ))}

            {slide === 1 && (
              <div className="needs">
                <div className="needs-l">
                  <h2>{T.needsT}</h2>
                  {s.festivals.map((f) => (
                    <div key={f.id} className="fest-needs">
                      <h3>
                        <i className={"fdot " + f.id} /> {f.name}
                        <small>
                          {T.avg} {Math.round(f.avg_fill * 100)}%
                        </small>
                      </h3>
                      {f.slots.map((sl) => (
                        <div key={sl.id} className="need-row">
                          <span>{L(sl)}</span>
                          <Meter value={sl.fill} color={FEST_COLOR[f.id]} track={f.id === "bp" ? "rgba(79,181,43,.16)" : "rgba(164,99,242,.16)"} marker={f.avg_fill} />
                          <b>{Math.round(sl.fill * 100)}%</b>
                          {sl.multiplier > 1 ? (
                            <Badge tone={sl.source === "ai" ? "ai" : "hot"} icon={sl.source === "ai" ? <Bot size={13} /> : <Flame size={13} />}>
                              {sl.multiplier}×
                            </Badge>
                          ) : (
                            <span className="nob" />
                          )}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
                <div className="needs-r">
                  <div className="card aicard">
                    <h3>
                      <Sparkles size={18} /> {T.ai}
                      {s.lastAi && <Badge tone={s.lastAi.source === "openai" ? "ai" : ""}>{s.lastAi.source === "openai" ? s.lastAi.model.replace(/-20\d\d.*$/, "") : "rules"}</Badge>}
                    </h3>
                    {s.lastAi ? (
                      <>
                        <p className="headline">{L(s.lastAi.output, "headline")}</p>
                        <ol>
                          {s.lastAi.output.priorities.slice(0, 4).map((p, i) => (
                            <li key={i}>{L(p, "why")}</li>
                          ))}
                        </ol>
                      </>
                    ) : (
                      <p className="muted">{T.noAi}</p>
                    )}
                  </div>
                  <div className="card">
                    <h3>{T.ads}</h3>
                    <SegmentedBar parts={s.segments.map((x, i) => ({ id: x.id, label: L(x), value: x.share, color: SERIES[i % SERIES.length], sub: x.channel }))} />
                    {s.segments.some((x) => x.hook_ro) && (
                      <div className="hooks">
                        {s.segments
                          .filter((x) => x.hook_ro)
                          .sort((a, b) => b.share - a.share)
                          .slice(0, 3)
                          .map((x) => (
                            <p key={x.id}>
                              <b>{L(x)}</b> · {x.channel}: “{L(x, "hook")}”
                            </p>
                          ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {slide === 2 && (
              <div className="netwrap">
                <Network nodes={s.graph.nodes} edges={s.graph.edges} height={Math.round(window.innerHeight * 0.68)} labels={{ host: T.host, holder: T.holder, creator: T.creator, friend: T.friend }} />
              </div>
            )}

            {slide === 3 && <ChibiWall wall={s.wall} T={T} />}

            {slide === 4 && <StageRadar T={T} />}
          </section>
        </main>
      )}

      {s && <LivePops key={scope} feed={s.feed} now={s.now} />}
      {resetOpen && (
        <ResetDialog
          T={T}
          onClose={() => setResetOpen(false)}
          onDone={() => {
            setResetOpen(false);
            setNote(T.resetOk);
            setTimeout(() => setNote(""), 4000);
          }}
        />
      )}
      {note && <div className="stage-note">{note}</div>}

      {s && (
        <footer className="ticker">
          <b>{T.feed}</b>
          <div className="ticker-track">
            {s.feed.slice(0, 8).map((f) => (
              <span key={f.id}>
                {L(f)} <small>{ago(f.created_at, now + skew, lang)}</small>
              </span>
            ))}
          </div>
        </footer>
      )}
    </div>
  );
}

const SLIDES = 5;

// the AI sales radar on the big screen: what doesn't sell, what the AI launched, what it learned, which city leads
const KIND_ICO = { flash: Flame, ugc: Camera, quest: UserPlus, battle: Users };
const noEmoji = (s) => String(s || "").replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "").replace(/\s{2,}/g, " ").trim();
function StageRadar({ T }) {
  const { lang } = useI18n();
  const g = useData(() => api("/growth"), { types: ["growth", "purchase", "reset", "clock", "post", "verify"], gap: 500 });
  const d = g.data;
  if (!d) return null;
  const nm = (x) => (lang === "ro" ? x.name_ro : x.name_en);
  const L2 = (x, k) => x[k + "_" + lang] ?? x[k + "_ro"];
  const live = d.accelerators.filter((a) => a.status === "live");
  const rows = d.radar.filter((r) => r.status !== "full");
  const maxXp = Math.max(1, ...d.league.map((c) => c.xp));
  return (
    <div className="sr">
      <div className="sr-l">
        <h2>{T.radarT}</h2>
        {rows.map((r) => (
          <div key={r.festival_id + r.slot_id} className={"sr-row s-" + r.status}>
            <span className="sr-name">
              <i style={{ background: FEST_COLOR[r.festival_id] }} /> <span>{nm(r)}</span>
              {r.accel && <Bot size={16} className="sr-ai" aria-label={lang === "ro" ? d.rules.kinds[r.accel.kind].ro : d.rules.kinds[r.accel.kind].en} />}
            </span>
            <div className="sr-pace">
              <i style={{ width: Math.min(100, ((r.pace || 0) / 1.5) * 100) + "%" }} />
              <u style={{ left: (1.1 / 1.5) * 100 + "%" }} />
            </div>
            <b>{Math.round((r.pace || 0) * 100)}%</b>
            <span className="sr-st">{r.parked_until && !r.accel ? T.st.park : r.status === "ok" ? (r.pace >= 1 ? T.st.ok : T.st.near) : T.st[r.status]}</span>
            <span className="sr-gap">{r.gap_day ? fmt(r.gap_day, lang) + " lei" : ""}</span>
          </div>
        ))}
        <div className="sr-legend">
          <span>
            <u /> 110% {T.pace}
          </span>
          <span>{T.gap}</span>
        </div>
        <div className="sr-tot">
          <div>
            <b>+{fmt(d.totals.extra, lang)}</b>
            <small>{T.extra}</small>
          </div>
          <div>
            <b>{fmt(d.totals.net, lang)} lei</b>
            <small>{T.net}</small>
          </div>
          <div>
            <b>{Math.round(d.totals.roi * 100)}%</b>
            <small>ROI</small>
          </div>
        </div>
      </div>
      <div className="sr-r">
        <h3>
          <Sparkles size={18} /> {T.liveAcc}
        </h3>
        {live.length === 0 && <p className="muted">{T.noAcc}</p>}
        <div className="sr-accs">
          {live.slice(0, 4).map((a) => {
            const K = KIND_ICO[a.kind] || Bot;
            return (
              <div key={a.id} className={"sr-acc k-" + a.kind}>
                <div className="sr-acc-h">
                  <K size={16} /> {lang === "ro" ? a.kind_ro : a.kind_en}
                  <small>{T.left.replace("{t}", Math.max(0, Math.round((a.ends_at - d.now) / 3600e3)))}</small>
                </div>
                <b>{noEmoji(L2(a, "hook"))}</b>
                <span className="muted">{nm(a)}</span>
                <div className="sr-acc-n">
                  <span>+{a.extra} {a.extra === 1 ? T.extra1 : T.extra}</span>
                  <span>{T.spots.replace("{n}", a.claims).replace("{m}", a.max_claims)}</span>
                </div>
              </div>
            );
          })}
        </div>
        <div className="sr-bottom">
          <div>
            <h3>{T.league}</h3>
            {d.league.slice(0, 5).map((c) => (
              <div key={c.id} className="sr-city">
                <span>
                  {c.rank}. {lang === "ro" ? c.ro : c.en}
                </span>
                <i style={{ width: (c.xp / maxXp) * 100 + "%" }} />
                <b>{fmt(c.xp, lang)}</b>
              </div>
            ))}
          </div>
          <div>
            <h3>{T.decisions}</h3>
            {d.decisions.slice(0, 4).map((x) => (
              <p key={x.id} className={"sr-dec d-" + x.kind}>
                {lang === "ro" ? x.ro : x.en}
              </p>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// what just happened, the moment it happens: a card per new event, with the person's chibi, for ~7 s
const POP_ICON = { join: UserPlus, scan: QrCode, vote: Vote, purchase: Ticket, avatar: Sparkles, post: Camera, verified: Camera, tier: Flame, nextstep: Gift, redeem: Gift, reward: Coins, ai: Bot };
const POP_MS = 7000;
function LivePops({ feed, now }) {
  const { L } = useI18n();
  const seen = useRef(null);
  const [pops, setPops] = useState([]);
  // a reset regenerates the demo history: the next feed is a new starting point, not a burst of news
  useLive((e) => {
    if (e.type !== "reset") return;
    seen.current = null;
    setPops([]);
  });
  useEffect(() => {
    if (!feed) return;
    const top = Math.max(0, ...feed.map((f) => f.id));
    if (seen.current === null) {
      seen.current = top; // what was there when the screen opened is not news
      return;
    }
    const fresh = feed.filter((f) => f.id > seen.current && POP_ICON[f.type] && now - f.created_at < 120e3).reverse();
    seen.current = Math.max(seen.current, top);
    if (!fresh.length) return;
    const t = Date.now();
    setPops((p) => [...p, ...fresh.map((f, i) => ({ ...f, until: t + POP_MS + i * 250, delay: i * 250 }))].slice(-4));
  }, [feed]);
  useEffect(() => {
    if (!pops.length) return;
    const next = Math.min(...pops.map((p) => p.until)) - Date.now();
    const id = setTimeout(() => setPops((p) => p.filter((x) => x.until > Date.now())), Math.max(50, next));
    return () => clearTimeout(id);
  }, [pops]);
  return (
    <div className="pops" aria-live="polite">
      {pops.map((p) => {
        const Icon = POP_ICON[p.type];
        return (
          <div key={p.id} className={"pop " + p.type} style={{ animationDelay: p.delay + "ms" }}>
            {p.avatar ? <img src={p.avatar} alt="" /> : <i><Icon size={22} /></i>}
            <span>{L(p)}</span>
            {p.avatar && <b><Icon size={16} /></b>}
          </div>
        );
      })}
    </div>
  );
}

// reset from the projector: same action as Admin → Demo controls → Reset, behind the admin PIN
function ResetDialog({ T, onClose, onDone }) {
  const [pin, setPin] = useState(adminPin.get());
  const [askPin, setAskPin] = useState(!adminPin.get());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    const k = (e) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [busy]);
  const go = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const before = adminPin.get();
    adminPin.set(pin.trim());
    try {
      await adm("/reset", { method: "POST" });
      onDone();
    } catch (x) {
      if (x.status === 401) {
        adminPin.set(before);
        setAskPin(true);
        setErr(T.pinBad);
      } else setErr(T.resetErr);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="stage-modal" role="dialog" aria-modal="true" aria-labelledby="reset-t" onClick={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <form className="card" onSubmit={go}>
        <h2 id="reset-t">
          <RotateCcw size={22} /> {T.resetT}
        </h2>
        <p className="muted">{T.resetP}</p>
        {askPin && <input type="password" autoFocus placeholder={T.pin} aria-label={T.pin} value={pin} onChange={(e) => setPin(e.target.value)} />}
        {err && <p className="bad">{err}</p>}
        <div className="row">
          <button type="button" className="btn ghost" disabled={busy} onClick={onClose}>
            {T.cancel}
          </button>
          <button type="submit" className="btn danger" disabled={busy || (askPin && !pin.trim())} autoFocus={!askPin}>
            <RotateCcw size={16} /> {busy ? T.resetting : T.doReset}
          </button>
        </div>
      </form>
    </div>
  );
}

// everyone's chibi, the ones made from a photo first (they get the AI badge)
function ChibiWall({ wall, T }) {
  const people = wall?.people || [];
  return (
    <div className="wall">
      <h2>
        {T.wallT}
        <span className="wall-n">
          <Sparkles size={20} /> <b>{wall?.made || 0}</b> {T.made}
        </span>
      </h2>
      <p className="muted">{T.wallHint}</p>
      {people.length ? (
        <div className="wall-grid">
          {people.map((p, i) => (
            <figure key={p.avatar + i} className={"wall-card" + (p.made ? " made" : "") + (p.room ? " room" : "")} style={{ animationDelay: Math.min(i, 20) * 40 + "ms" }}>
              <img src={p.avatar} alt="" loading="lazy" />
              {p.made && <i>{T.ai3}</i>}
              <figcaption>{p.name}</figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <p className="muted">{T.wallEmpty}</p>
      )}
    </div>
  );
}

function Counter({ icon, n, label }) {
  const [shown, setShown] = useState(n);
  const [bump, setBump] = useState(false);
  useEffect(() => {
    if (n === shown) return;
    setBump(true);
    const start = shown, diff = n - start, t0 = performance.now();
    let raf;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / 600);
      setShown(Math.round(start + diff * k));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    const to = setTimeout(() => setBump(false), 900);
    return () => (cancelAnimationFrame(raf), clearTimeout(to));
  }, [n]);
  return (
    <div className={"counter " + (bump ? "bump" : "")}>
      {icon}
      <b>{shown}</b>
      <span>{label}</span>
    </div>
  );
}
