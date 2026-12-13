import React, { useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard, Bot, Gift, Users, Camera, Vote, CreditCard, Megaphone, FlaskConical, Clock, FastForward, RotateCcw, Sparkles, Play,
  Check, X, ShieldCheck, Trash2, ExternalLink, Flame, Cpu, Download, MonitorPlay, Shuffle, Undo2, UserPlus, LogIn, Radio, Radar,
} from "lucide-react";
import { useI18n } from "../i18n.jsx";
import { adm, adminPin, api } from "../api.js";
import { useData, fmt, compact, pct, ago, dur, useNow, navigate, SERIES, FEST_COLOR } from "../lib.js";
import { Logo, LangToggle, Badge, Coin, Spinner, QR, Seg, CopyBtn, Progress, useToast } from "../components/ui.jsx";
import { LineChart, BarList, Meter, Funnel, SegmentedBar, Stat } from "../components/charts.jsx";
import QRCode from "qrcode";
import GrowthTab from "./Growth.jsx";

const useTT = () => {
  const { lang } = useI18n();
  return (ro, en) => (lang === "ro" ? ro : en);
};

export default function Admin() {
  const [ok, setOk] = useState(null);
  useEffect(() => {
    adm("/ping").then(() => setOk(true)).catch(() => setOk(false));
  }, []);
  if (ok === null)
    return (
      <div className="page center">
        <Spinner size={32} />
      </div>
    );
  return ok ? <Console /> : <PinGate onOk={() => setOk(true)} />;
}

function PinGate({ onOk }) {
  const tt = useTT();
  const [pin, setPin] = useState("");
  const [err, setErr] = useState(false);
  const go = async () => {
    adminPin.set(pin);
    try {
      await adm("/ping");
      onOk();
    } catch {
      setErr(true);
    }
  };
  return (
    <div className="page center pingate">
      <Logo size={40} />
      <h2>Admin</h2>
      <input type="password" value={pin} onChange={(e) => (setPin(e.target.value), setErr(false))} onKeyDown={(e) => e.key === "Enter" && go()} placeholder="PIN" autoFocus />
      {err && <p className="bad">{tt("PIN greșit", "Wrong PIN")}</p>}
      <button className="btn primary block" onClick={go}>
        {tt("Intră", "Enter")}
      </button>
      <small className="muted">{tt("PIN-ul e afișat în terminal la pornire (ADMIN_PIN).", "The PIN is printed in the terminal at startup (ADMIN_PIN).")}</small>
    </div>
  );
}

const TABS = [
  ["overview", LayoutDashboard, "Overview", "Overview"],
  ["growth", Radar, "AI Radar & oferte", "AI Radar & offers"],
  ["ai", Bot, "AI Engine", "AI Engine"],
  ["rewards", Gift, "Reward-uri & Shop", "Rewards & Shop"],
  ["crew", Users, "Crew", "Crew"],
  ["posts", Camera, "Postări UGC", "UGC posts"],
  ["questions", Vote, "Întrebări QR", "QR questions"],
  ["pos", CreditCard, "Brățări / POS", "Wristbands / POS"],
  ["marketing", Megaphone, "Marketing & Ads", "Marketing & Ads"],
  ["demo", FlaskConical, "Demo controls", "Demo controls"],
];

function Console() {
  const tt = useTT();
  const { lang } = useI18n();
  const [tab, setTab] = useState(() => new URLSearchParams(location.search).get("tab") || "overview");
  const ov = useData(() => adm("/overview"));
  useEffect(() => history.replaceState(null, "", "/admin" + (tab === "overview" ? "" : "?tab=" + tab)), [tab]);
  return (
    <div className="admin">
      <aside className="side">
        <Logo />
        <nav>
          {TABS.map(([id, Icon, ro, en]) => (
            <button key={id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>
              <Icon size={18} /> {lang === "ro" ? ro : en}
            </button>
          ))}
        </nav>
        <div className="side-f">
          <a className="btn ghost sm block" href="/stage" target="_blank" rel="noreferrer">
            <MonitorPlay size={16} /> {tt("Ecran live", "Live screen")}
          </a>
          <LangToggle />
        </div>
      </aside>
      <main className="adm-main">
        <ClockBar ov={ov} />
        {!ov.data ? (
          <Spinner size={28} />
        ) : (
          <>
            {tab === "overview" && <Overview d={ov.data} />}
            {tab === "growth" && <GrowthTab />}
            {tab === "ai" && <AiTab ov={ov.data} />}
            {tab === "rewards" && <RewardsTab />}
            {tab === "crew" && <CrewTab />}
            {tab === "posts" && <PostsTab now={ov.data.now} />}
            {tab === "questions" && <QuestionsTab />}
            {tab === "pos" && <PosTab />}
            {tab === "marketing" && <MarketingTab base={ov.data.base} />}
            {tab === "demo" && <DemoTab d={ov.data} />}
          </>
        )}
      </main>
    </div>
  );
}

function ClockBar({ ov }) {
  const tt = useTT();
  const { lang } = useI18n();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const d = ov.data;
  const shift = async (days) => {
    setBusy(true);
    try {
      const r = await adm("/clock", { method: "POST", body: { days } });
      toast(tt(`Ceas demo +${days} zile · ${r.verified} postări verificate`, `Demo clock +${days} days · ${r.verified} posts verified`), "good");
      ov.reload();
    } finally {
      setBusy(false);
    }
  };
  const reset = async () => {
    await adm("/clock/reset", { method: "POST" });
    ov.reload();
  };
  const openHost = async () => {
    await adm("/impersonate", { method: "POST", body: { code: "HACK" } });
    window.open("/me", "_blank");
  };
  if (!d) return <div className="clockbar" />;
  const off = Math.round(d.clockOffset / 86400000);
  return (
    <div className="clockbar">
      <span className="live">
        <Radio size={14} /> LIVE
      </span>
      <span className="clk" title={tt("Ceas demo", "Demo clock")}>
        <Clock size={16} /> <span className="clk-l">{tt("Ceas demo", "Demo clock")}:</span> <b>{new Date(d.now).toLocaleString(lang === "ro" ? "ro-RO" : "en-GB", { dateStyle: "medium", timeStyle: "short" })}</b>
        {off > 0 && <Badge tone="warn">+{off} {tt("zile", "days")}</Badge>}
      </span>
      <button className="btn sm" disabled={busy} onClick={() => shift(1)}>
        <FastForward size={15} /> +1 {tt("zi", "day")}
      </button>
      <button className="btn sm primary" disabled={busy} onClick={() => shift(7)}>
        <FastForward size={15} /> +7 {tt("zile", "days")}
      </button>
      <button className="btn sm ghost" onClick={reset}>
        <RotateCcw size={15} /> {tt("Ceas real", "Real clock")}
      </button>
      <span className="grow" />
      <Badge tone={d.ai ? "ai" : ""} icon={d.ai ? <Sparkles size={12} /> : <Cpu size={12} />}>
        {d.ai ? "OpenAI on" : "AI: rules"}
      </Badge>
      <button className="btn sm ghost" onClick={openHost}>
        <LogIn size={15} /> {tt("Wallet gazdă (HACK)", "Host wallet (HACK)")}
      </button>
    </div>
  );
}

// ---------------- OVERVIEW ----------------
function Overview({ d }) {
  const tt = useTT();
  const { lang, L } = useI18n();
  const k = d.kpis;
  const dayFmt = (ts) => new Date(ts).toLocaleDateString(lang === "ro" ? "ro-RO" : "en-GB", { day: "numeric", month: "short" });
  return (
    <div className="grid">
      <div className="stats span-all">
        <Stat hero label={tt("Bilete aduse de crew", "Tickets brought by the crew")} value={fmt(k.referral_tickets, lang)} sub={`${fmt(k.referral_revenue, lang)} lei · ${k.creator_conversions} ${tt("de la creatori fără bilet", "from no-ticket creators")} · ${k.holder_conversions} ${tt("de la deținători", "from holders")}`} />
        <Stat label="K-factor" value={k.k_factor.toFixed(2)} sub={tt("cumpărători noi / client", "new buyers / customer")} />
        <Stat label={tt("Membri crew", "Crew members")} value={fmt(k.users, lang)} sub={`${k.referrers} ${tt("recomandatori activi", "active referrers")}`} />
        <Stat label={tt("Crew Coins emise", "Crew Coins issued")} value={fmt(k.coins_issued, lang)} sub={`${k.coins_pending} ${tt("blocate", "locked")} · ${k.coins_spent} ${tt("cheltuite", "spent")}`} />
        <Stat label={tt("Bilete vândute total", "Total tickets sold")} value={compact(k.sold, lang)} sub={`${pct(k.sold / k.capacity)} ${tt("din capacitate", "of capacity")} · ${compact(k.revenue, lang)} lei`} />
      </div>

      <div className="card span-2">
        <h3>{tt("Cumpărări prin referral, pe zile", "Referral purchases per day")}</h3>
        <LineChart x={d.series.days} fmtX={dayFmt} series={[{ id: "bp", label: "Beach, Please!", color: FEST_COLOR.bp, values: d.series.bp }, { id: "nibiru", label: "Nibiru", color: FEST_COLOR.nibiru, values: d.series.nibiru }]} />
      </div>
      <div className="card">
        <h3>{tt("Funnel invitați", "Invite funnel")}</h3>
        <Funnel steps={d.funnel} label={(s) => L(s)} />
        <h3 className="mt">{tt("Funnel creatori", "Creator funnel")}</h3>
        <Funnel steps={d.creators} label={(s) => L(s)} />
      </div>

      <div className="card span-2">
        <h3>{tt("Nevoile festivalurilor · boost dinamic", "Festival needs · dynamic boost")}</h3>
        <FestivalNeeds festivals={d.festivals} />
      </div>
      <div className="card feed">
        <h3>{tt("Activitate live", "Live activity")}</h3>
        <Feed items={d.feed} now={d.now} />
      </div>
    </div>
  );
}

function FestivalNeeds({ festivals }) {
  const { L, lang } = useI18n();
  const tt = useTT();
  return (
    <div className="needs-grid">
      {festivals.map((f) => (
        <div key={f.id}>
          <h4>
            <i className={"fdot " + f.id} /> {f.name} <small className="muted">· {tt("medie", "avg")} {pct(f.avg_fill)}</small>
          </h4>
          {f.slots.map((s) => (
            <div key={s.id} className="need-row" title={L(s, "reason") || ""}>
              <span>{L(s)}</span>
              <Meter value={s.fill} color={FEST_COLOR[f.id]} track={f.id === "bp" ? "rgba(79,181,43,.16)" : "rgba(164,99,242,.16)"} marker={f.avg_fill} />
              <b>{pct(s.fill)}</b>
              <small className="muted">{compact(s.revenue_gap, lang)} lei gap</small>
              {s.multiplier > 1 ? (
                <Badge tone={s.boost_source === "ai" ? "ai" : "hot"} icon={s.boost_source === "ai" ? <Bot size={12} /> : <Flame size={12} />}>
                  {s.multiplier}×
                </Badge>
              ) : (
                <span className="nob" />
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function Feed({ items, now }) {
  const { L, lang } = useI18n();
  return (
    <div className="feedlist">
      {items.map((f) => (
        <div key={f.id} className={"feeditem " + f.type + (f.is_seed ? " seed" : "")}>
          <i />
          <span>{L(f)}</span>
          <small>{ago(f.created_at, now, lang)}</small>
        </div>
      ))}
    </div>
  );
}

// ---------------- AI ENGINE ----------------
function AiTab({ ov }) {
  const tt = useTT();
  const { L, lang } = useI18n();
  const toast = useToast();
  const runs = useData(() => adm("/ai/runs"), { types: ["ai", "rewards", "reset"] });
  const [sel, setSel] = useState(null);
  const [busy, setBusy] = useState(false);
  const run = (runs.data || []).find((r) => r.id === sel) || runs.data?.[0];
  const slotName = (fid, sid) => {
    const f = ov.festivals.find((x) => x.id === fid);
    const s = f?.slots.find((x) => x.id === sid);
    return s ? `${f.name} · ${L(s)}` : `${fid}/${sid}`;
  };
  const slotNow = (fid, sid) => ov.festivals.find((x) => x.id === fid)?.slots.find((x) => x.id === sid);
  const segName = (id) => {
    const s = ov.segments.find((x) => x.id === id);
    return s ? L(s) : id;
  };
  const go = async () => {
    setBusy(true);
    try {
      const r = await adm("/ai/plan", { method: "POST" });
      if (r.source !== "openai") toast(tt("OpenAI indisponibil, am folosit motorul de reguli", "OpenAI unavailable, used the rule engine"), "warn");
      await runs.reload();
      setSel(r.id);
    } catch (e) {
      toast(e.code, "bad");
    } finally {
      setBusy(false);
    }
  };
  const apply = async () => {
    await adm("/ai/apply", { method: "POST", body: { id: run.id } });
    toast(tt("Plan aplicat: boost-uri, prețuri shop și buget ads actualizate live", "Plan applied: boosts, shop prices and ad budget updated live"), "good");
    runs.reload();
  };
  const clear = async () => {
    await adm("/ai/clear", { method: "POST" });
    toast(tt("Revenit la regulile automate", "Back to automatic rules"));
    runs.reload();
  };
  const p = run?.output;
  return (
    <div className="grid">
      <div className="card span-all aihead">
        <div>
          <h2>
            <Sparkles size={22} /> AI Engine
          </h2>
          <p className="muted">{tt("Citește vânzările pe zile/evenimente, funnel-ul de referral, performanța audiențelor și voturile din sală. Decide boost-urile, prețurile din shop, împărțirea bugetului de ads «refer a friend» și misiunea pentru creatori. Reguli de siguranță: multiplicatori 1–3×, prețuri ±50%, share-uri 5–45%.", "Reads sales per day/event, the referral funnel, audience performance and room votes. Decides boosts, shop prices, the «refer a friend» ad budget split and the creator mission. Guardrails: 1–3× multipliers, ±50% prices, 5–45% shares.")}</p>
        </div>
        <div className="row gap">
          <button className="btn ai lg" onClick={go} disabled={busy}>
            {busy ? <Spinner /> : <Play size={18} />} {busy ? tt("AI analizează… (~10s)", "AI is analysing… (~10s)") : tt("Rulează AI Engine", "Run AI Engine")}
          </button>
          <button className="btn ghost" onClick={clear}>
            <Undo2 size={16} /> {tt("Reguli automate", "Automatic rules")}
          </button>
        </div>
      </div>

      {!p && !runs.loading && <div className="card span-all muted">{tt("Niciun plan încă. Apasă «Rulează AI Engine».", "No plan yet. Press «Run AI Engine».")}</div>}

      {p && (
        <>
          <div className="card span-2 plan">
            <div className="row between">
              <Badge tone={run.source === "openai" ? "ai" : ""} icon={run.source === "openai" ? <Sparkles size={12} /> : <Cpu size={12} />}>
                {run.source === "openai" ? run.model : "rules-v1"} · {(run.ms / 1000).toFixed(1)}s
              </Badge>
              {run.applied_at ? (
                <Badge tone="good" icon={<Check size={12} />}>
                  {tt("Aplicat", "Applied")}
                </Badge>
              ) : (
                <button className="btn primary" onClick={apply}>
                  <Check size={16} /> {tt("Aplică planul live", "Apply plan live")}
                </button>
              )}
            </div>
            <h2 className="headline">{L(p, "headline")}</h2>
            <h4>{tt("Priorități", "Priorities")}</h4>
            <BarList items={p.priorities.map((x, i) => ({ id: i + x.slot_id, label: slotName(x.festival_id, x.slot_id), value: x.score, color: FEST_COLOR[x.festival_id] }))} max={100} tipFmt={(it) => L(p.priorities.find((x, i) => i + x.slot_id === it.id), "why")} />
            <ul className="whys">
              {p.priorities.map((x, i) => (
                <li key={i}>
                  <b>{slotName(x.festival_id, x.slot_id)}</b> · {L(x, "why")}
                </li>
              ))}
            </ul>
          </div>
          <div className="card">
            <h4>{tt("Misiune pentru creatori", "Creator mission")}</h4>
            <p className="big">{L(p.creator_mission, "title")}</p>
            <p>{L(p.creator_mission, "brief")}</p>
            {L(p, "risks")?.length > 0 && (
              <>
                <h4 className="mt">{tt("Riscuri", "Risks")}</h4>
                <ul className="whys">
                  {(lang === "ro" ? p.risks_ro : p.risks_en).map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </>
            )}
          </div>

          <div className="card">
            <h4>{tt("Boost-uri propuse", "Proposed boosts")}</h4>
            <table className="tbl">
              <thead>
                <tr>
                  <th>{tt("Slot", "Slot")}</th>
                  <th>{tt("Acum", "Now")}</th>
                  <th>AI</th>
                </tr>
              </thead>
              <tbody>
                {p.boosts.map((b, i) => (
                  <tr key={i} title={L(b, "why")}>
                    <td>{slotName(b.festival_id, b.slot_id)}</td>
                    <td>{slotNow(b.festival_id, b.slot_id)?.multiplier}×</td>
                    <td>
                      <Badge tone="ai">{b.multiplier}×</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <h4 className="mt">{tt("Prețuri shop", "Shop prices")}</h4>
            {!p.shop.length && <p className="muted small">{tt("Fără schimbări", "No changes")}</p>}
            {p.shop.map((s, i) => (
              <div key={i} className="shopchg">
                <b>{s.reward_id}</b> → <Coin n={s.cost} />
                <small className="muted">{L(s, "why")}</small>
              </div>
            ))}
          </div>
          <div className="card span-2">
            <h4>{tt("Unde ajung ads-urile «refer a friend»", "Where the «refer a friend» ads go")}</h4>
            <SegmentedBar parts={p.ads.map((a, i) => ({ id: a.segment_id, label: segName(a.segment_id), value: a.share, color: SERIES[ov.segments.findIndex((s) => s.id === a.segment_id) % SERIES.length], sub: a.channel }))} />
            <table className="tbl">
              <thead>
                <tr>
                  <th>{tt("Audiență", "Audience")}</th>
                  <th>%</th>
                  <th>{tt("Canal", "Channel")}</th>
                  <th>{tt("Țintă", "Target")}</th>
                  <th>Hook</th>
                </tr>
              </thead>
              <tbody>
                {p.ads.map((a) => (
                  <tr key={a.segment_id}>
                    <td>{segName(a.segment_id)}</td>
                    <td>{a.share}%</td>
                    <td>{a.channel}</td>
                    <td>{slotName(a.festival_id, a.slot_id)}</td>
                    <td>{L(a, "hook")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="card">
        <h4>{tt("Istoric rulări", "Run history")}</h4>
        {(runs.data || []).map((r) => (
          <button key={r.id} className={"runrow " + (run?.id === r.id ? "on" : "")} onClick={() => setSel(r.id)}>
            <span>#{r.id}</span>
            <span>{r.source === "openai" ? r.model.replace(/-20\d\d.*$/, "") : "rules"}</span>
            <span>{new Date(r.created_at).toLocaleTimeString()}</span>
            {r.applied_at ? <Check size={14} /> : <span />}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------------- REWARDS ----------------
function RewardsTab() {
  const tt = useTT();
  const { L } = useI18n();
  const toast = useToast();
  const r = useData(() => adm("/rewards"), { types: ["rewards", "redeem", "reset"] });
  const save = async (id, body) => {
    await adm("/rewards/" + id, { method: "PATCH", body });
    toast(tt("Salvat · utilizatorii văd schimbarea live", "Saved · users see the change live"), "good");
    r.reload();
  };
  return (
    <div className="card">
      <h3>{tt("Catalog reward-uri", "Reward catalogue")}</h3>
      <p className="muted small">{tt("Biletele din shop au cost dinamic pe zi: cost − (boost − 1), minim 2 coins. Restul au costul de aici (setat manual sau de AI).", "Shop tickets have a dynamic per-day cost: cost − (boost − 1), minimum 2 coins. The rest use the cost here (manual or AI).")}</p>
      <table className="tbl">
        <thead>
          <tr>
            <th />
            <th>{tt("Reward", "Reward")}</th>
            <th>Scope</th>
            <th>Track</th>
            <th>{tt("Bază", "Base")}</th>
            <th>{tt("Cost acum", "Cost now")}</th>
            <th>{tt("Folosit", "Redeemed")}</th>
            <th>{tt("Activ", "Active")}</th>
          </tr>
        </thead>
        <tbody>
          {(r.data || []).map((x) => (
            <tr key={x.id} className={x.active ? "" : "dim"}>
              <td>
                <img className="thumb" src={x.img} alt="" />
              </td>
              <td>
                <b>{L(x)}</b>
                <br />
                <small className="muted">
                  {x.id}
                  {x.note_ro ? " · " + L(x, "note") : ""}
                </small>
              </td>
              <td>
                <Badge tone={x.scope}>{x.scope === "cross" ? `${x.pay_from}→${x.festival_id}` : x.festival_id}</Badge>
              </td>
              <td>{x.track}</td>
              <td>{x.base_cost}</td>
              <td>
                <input className="num" type="number" min="1" max="20" defaultValue={x.cost} key={x.cost} onBlur={(e) => +e.target.value !== x.cost && save(x.id, { cost: +e.target.value })} />
              </td>
              <td>{x.redeemed}</td>
              <td>
                <input type="checkbox" checked={!!x.active} onChange={(e) => save(x.id, { active: e.target.checked })} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------- CREW ----------------
function CrewTab() {
  const tt = useTT();
  const { lang } = useI18n();
  const toast = useToast();
  const u = useData(() => adm("/users"));
  const [f, setF] = useState("all");
  const [q, setQ] = useState("");
  const rows = (u.data || []).filter((x) => (f === "all" || (f === "room" ? x.is_seed === 0 : f === "sim" ? x.is_seed === 2 : x.is_seed === 1)) && (!q || (x.name + x.code).toLowerCase().includes(q.toLowerCase())));
  const sim = async (code) => {
    const r = await adm("/sim/friends", { method: "POST", body: { n: 1, referrer_code: code } });
    toast(tt(`Prieten simulat: ${r.bought ? "a cumpărat" : "doar a intrat"} · +${r.coins} coins`, `Simulated friend: ${r.bought ? "bought" : "joined only"} · +${r.coins} coins`), "good");
  };
  const open = async (code) => {
    await adm("/impersonate", { method: "POST", body: { code } });
    window.open("/me", "_blank");
  };
  return (
    <div className="card">
      <div className="row between wrap">
        <h3>
          Crew · {rows.length}
        </h3>
        <div className="row gap wrap crew-tools">
          <Seg small value={f} onChange={setF} options={[["all", tt("Toți", "All")], ["room", tt("Sala", "Room")], ["sim", "Sim"], ["seed", "Seed"]].map(([value, label]) => ({ value, label }))} />
          <input placeholder={tt("Caută", "Search")} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <table className="tbl">
        <thead>
          <tr>
            <th>{tt("Nume / cod", "Name / code")}</th>
            <th>Track</th>
            <th>{tt("Segment", "Segment")}</th>
            <th>{tt("Invitat de", "Invited by")}</th>
            <th>{tt("Invitați → cumpărători", "Invited → buyers")}</th>
            <th>Coins</th>
            <th>{tt("Postare", "Post")}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((x) => (
            <tr key={x.id}>
              <td>
                <div className="row">
                  {x.avatar ? <img className="avimg" src={x.avatar} alt="" /> : <span className="avimg" />}
                  <span>
                    <b>{x.name || "—"}</b> {x.is_seed === 0 && <Badge tone="good">{tt("sală", "room")}</Badge>} {x.is_demo && <Badge tone="ai">demo</Badge>}
                    <br />
                    <small className="muted">
                      {x.code} {x.social ? "· " + x.social : ""}
                    </small>
                  </span>
                </div>
              </td>
              <td>
                <Badge tone={x.track}>{x.track}</Badge>
              </td>
              <td>
                {x.segment || "—"}
                {x.taste ? <small className="muted"> · {x.taste}</small> : null}
              </td>
              <td>{x.ref_name || "—"}</td>
              <td>
                {x.invited} → <b>{x.converted}</b>
              </td>
              <td>
                <Coin n={x.available} /> {x.pending > 0 && <small className="muted">+{x.pending} 🔒</small>}
              </td>
              <td>{x.post_status ? <Badge tone={{ live: "warn", verified: "good", rejected: "bad", removed: "bad" }[x.post_status]}>{x.post_status}</Badge> : "—"}</td>
              <td className="acts">
                <button className="btn sm ghost" title={tt("Simulează un prieten care intră cu codul", "Simulate a friend joining with this code")} onClick={() => sim(x.code)}>
                  <UserPlus size={14} />
                </button>
                <button className="btn sm ghost" title={tt("Deschide wallet-ul acestui user", "Open this user's wallet")} onClick={() => open(x.code)}>
                  <ExternalLink size={14} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------- POSTS ----------------
function PostsTab({ now: serverNow }) {
  const tt = useTT();
  const { lang, L } = useI18n();
  const toast = useToast();
  const p = useData(() => adm("/posts"), { types: ["post", "verify", "clock", "reset"] });
  const skew = useMemo(() => serverNow - Date.now(), [serverNow]);
  const now = useNow(1000) + skew;
  const act = async (id, a) => {
    try {
      await adm(`/posts/${id}/${a}`, { method: "POST" });
      toast(a === "verify" ? tt("Verificată · coins deblocate", "Verified · coins unlocked") : tt("Marcată ca ștearsă", "Marked as removed"), a === "verify" ? "good" : "warn");
      p.reload();
    } catch (e) {
      toast(e.code, "bad");
    }
  };
  return (
    <div className="card">
      <h3>{tt("Postări UGC cu cod de referral", "UGC posts with referral code")}</h3>
      <p className="muted small">{tt("Fiecare postare e verificată la trimitere (reguli + AI). Dacă rămâne live 7 zile, coins-urile creatorului se deblochează automat. «Șterge» simulează o postare scoasă înainte de termen.", "Each post is checked on submit (rules + AI). If it stays live 7 days, the creator's coins unlock automatically. «Remove» simulates a post taken down early.")}</p>
      <table className="tbl">
        <thead>
          <tr>
            <th>{tt("Creator", "Creator")}</th>
            <th>{tt("Postare", "Post")}</th>
            <th>Status</th>
            <th>{tt("Verificări", "Checks")}</th>
            <th>{tt("Până la 7 zile", "Until 7 days")}</th>
            <th>{tt("Coins blocate", "Locked coins")}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {(p.data || []).map((x) => (
            <tr key={x.id}>
              <td>
                <b>{x.name || x.code}</b>
                <br />
                <small className="muted">@{x.social_handle}</small>
              </td>
              <td>
                <a href={x.url} target="_blank" rel="noreferrer">
                  {x.platform} · {x.kind} <ExternalLink size={12} />
                </a>
                <br />
                <small className="muted ellipsis">{x.caption}</small>
              </td>
              <td>
                <Badge tone={{ live: "warn", verified: "good", rejected: "bad", removed: "bad" }[x.status]}>{x.status}</Badge>
              </td>
              <td className="checksmini">
                {["url_ok", "has_code", "has_tag", "has_disclosure"].map((k) => (
                  <span key={k} className={x.checks.rules?.[k] ? "ok" : "no"} title={k}>
                    {x.checks.rules?.[k] ? <Check size={12} /> : <X size={12} />}
                  </span>
                ))}
                {x.checks.ai && (
                  <Badge tone="ai" icon={<Sparkles size={11} />}>
                    {x.checks.ai.score}
                  </Badge>
                )}
              </td>
              <td style={{ minWidth: 130 }}>
                {x.status === "live" ? (
                  <>
                    <small>{dur(x.unlock_at - now, (k) => (k === "hours" ? "h" : k))}</small>
                    <Progress value={now - x.posted_at} max={x.unlock_at - x.posted_at} tone="warn" />
                  </>
                ) : x.verified_at ? (
                  <small className="muted">✓ {new Date(x.verified_at).toLocaleDateString()}</small>
                ) : (
                  "—"
                )}
              </td>
              <td>{x.pending_coins > 0 ? <Coin n={x.pending_coins} /> : "—"}</td>
              <td className="acts">
                {x.status === "live" && (
                  <>
                    <button className="btn sm" onClick={() => act(x.id, "verify")} title={tt("Aprobă acum", "Approve now")}>
                      <ShieldCheck size={14} />
                    </button>
                    <button className="btn sm ghost" onClick={() => act(x.id, "remove")} title={tt("Simulează ștergerea", "Simulate removal")}>
                      <Trash2 size={14} />
                    </button>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------- QUESTIONS ----------------
function QuestionsTab() {
  const tt = useTT();
  const { L, lang } = useI18n();
  const toast = useToast();
  const [fest, setFest] = useState("");
  const q = useData(() => adm("/questions" + (fest ? "?festival=" + fest : "")), { types: ["vote", "questions", "reset"], key: fest });
  const [scope, setScope] = useState("all");
  const FEST_NAME = { bp: "Beach, Please!", nibiru: "Nibiru" };
  const toggle = async (id, active) => {
    await adm("/questions/" + id, { method: "PATCH", body: { active } });
    q.reload();
  };
  const random = async () => {
    await adm("/questions/random", { method: "POST" });
    toast(tt("Întrebări noi active: una comună și câte una pentru fiecare aplicație", "New questions active: one shared, one for each app"), "good");
    q.reload();
  };
  const list = q.data?.[scope] || [];
  return (
    <div className="grid">
      <div className="card span-all row between wrap">
        <div>
          <h3>{tt("Întrebările de la intrarea prin QR", "Questions on the QR entry")}</h3>
          <p className="muted small">
            {tt(
              "Fiecare aplicație pune întrebările ei active plus cele comune. Beach, Please! începe cu artistul, Nibiru cu stilul de muzică. Ordinea opțiunilor e amestecată per persoană.",
              "Each app asks its own active questions plus the shared ones. Beach, Please! starts with the artist, Nibiru with the music style. Option order is shuffled per person.",
            )}
          </p>
        </div>
        <div className="row gap wrap">
          <Seg small value={fest} onChange={setFest} options={[{ value: "", label: tt("Ambele", "Both") }, { value: "bp", label: "Beach, Please!" }, { value: "nibiru", label: "Nibiru" }]} />
          <Seg small value={scope} onChange={setScope} options={[{ value: "room", label: tt("Sala", "Room") }, { value: "all", label: tt("Toate", "All") }]} />
          <button className="btn" onClick={random}>
            <Shuffle size={16} /> {tt("Întrebări random", "Random questions")}
          </button>
        </div>
      </div>
      {list.map((x) => (
        <div key={x.id} className={"card " + (x.active ? "activeq" : "dim")}>
          <div className="row between">
            <div>
              <h4>{L(x)}</h4>
              <span className="qfest" style={{ "--fc": FEST_COLOR[x.festival] || "#8a8aa0" }}>
                {x.festival ? FEST_NAME[x.festival] : tt("Comună: ambele aplicații", "Shared: both apps")}
              </span>
            </div>
            <label className="switch">
              <input type="checkbox" checked={!!x.active} onChange={(e) => toggle(x.id, e.target.checked)} />
              <span>{x.active ? tt("Activă", "Active") : tt("Oprită", "Off")}</span>
            </label>
          </div>
          <BarList items={[...x.options].sort((a, b) => b.n - a.n).map((o) => ({ id: o.id, label: L(o), img: o.img, value: o.n, display: `${o.n} · ${Math.round(o.share * 100)}%` }))} color="#338ced" />
          <small className="muted">
            {x.total} {tt("răspunsuri", "answers")}
            {fest ? " " + tt("în ", "in ") + FEST_NAME[fest] : ""}
          </small>
        </div>
      ))}
    </div>
  );
}

// ---------------- POS ----------------
const VENDORS = ["Burger Bros", "Pizza Lab", "Smoothie Bar", "The Beer Garden", "Merch Stand"];
function PosTab() {
  const tt = useTT();
  const { L, lang } = useI18n();
  const toast = useToast();
  const w = useData(() => adm("/wristbands"), { types: ["pos", "purchase", "redeem", "reset"] });
  const [id, setId] = useState("");
  const [vendor, setVendor] = useState(VENDORS[0]);
  const [cat, setCat] = useState("food");
  const [amount, setAmount] = useState(45);
  const [rcpt, setRcpt] = useState(null);
  const wb = (w.data || []).find((x) => x.id === id) || w.data?.[0];
  useEffect(() => {
    if (!id && w.data?.[0]) setId(w.data[0].id);
  }, [w.data]);
  const charge = async () => {
    try {
      setRcpt(await adm("/pos", { method: "POST", body: { wristband_id: wb.id, vendor, category: cat, amount } }));
      w.reload();
    } catch (e) {
      toast(e.code === "insufficient_balance" ? tt("Sold insuficient pe brățară", "Insufficient wristband balance") : e.code, "bad");
    }
  };
  const top = async () => {
    await adm("/topup", { method: "POST", body: { wristband_id: wb.id, amount: 100 } });
    w.reload();
  };
  return (
    <div className="grid">
      <div className="card">
        <h3>
          <CreditCard size={18} /> {tt("Terminal POS (cashless)", "POS terminal (cashless)")}
        </h3>
        <label>{tt("Brățară (scanare NFC / QR)", "Wristband (NFC / QR scan)")}</label>
        <select value={wb?.id || ""} onChange={(e) => (setId(e.target.value), setRcpt(null))}>
          {(w.data || []).map((x) => (
            <option key={x.id} value={x.id}>
              {x.id} · {x.name || x.code} · {x.festival_id} · {x.balance} lei
            </option>
          ))}
        </select>
        <label>{tt("Vendor", "Vendor")}</label>
        <select value={vendor} onChange={(e) => setVendor(e.target.value)}>
          {VENDORS.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <label>{tt("Categorie", "Category")}</label>
        <Seg small value={cat} onChange={setCat} options={[{ value: "food", label: "Food" }, { value: "drinks", label: "Drinks" }, { value: "merch", label: "Merch" }]} />
        <label>{tt("Sumă (lei)", "Amount (lei)")}</label>
        <input type="number" min="1" value={amount} onChange={(e) => setAmount(+e.target.value)} />
        <button className="btn primary block lg" onClick={charge} disabled={!wb}>
          {tt("Încasează", "Charge")} {amount} lei
        </button>
        {rcpt && (
          <div className="receipt">
            <div className="row between">
              <span>{tt("Total", "Total")}</span>
              <span>{rcpt.amount} lei</span>
            </div>
            {rcpt.coupon && (
              <div className="row between good">
                <span>{L(rcpt.coupon)}</span>
                <span>−{rcpt.discount} lei</span>
              </div>
            )}
            <div className="row between total">
              <span>{tt("Debitat de pe brățară", "Charged to wristband")}</span>
              <b>{rcpt.charged} lei</b>
            </div>
            <small className="muted">
              {tt("Sold rămas", "Balance left")}: {rcpt.balance} lei
            </small>
          </div>
        )}
      </div>
      {wb && (
        <div className={"card wristband " + wb.festival_id}>
          <div className="row between">
            <div>
              <h3>
                <span className="nfc" /> {wb.id}
              </h3>
              <small className="muted">
                {wb.name || wb.code} · {wb.festival_id}
              </small>
            </div>
            <div className="wb-bal">
              <small>{tt("Sold", "Balance")}</small>
              <b>{wb.balance} lei</b>
              <button className="btn sm ghost" onClick={top}>
                +100 lei
              </button>
            </div>
          </div>
          <h4>{tt("Cupoane încărcate", "Loaded coupons")}</h4>
          {!wb.items.length && <p className="muted small">—</p>}
          {wb.items.map((it) => (
            <div key={it.id} className={"wb-item " + (it.used_at ? "used" : "")}>
              <span>{L(it)}</span>
              <small>{it.used_at ? tt("folosit", "used") : it.category}</small>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------- MARKETING ----------------
function MarketingTab({ base }) {
  const tt = useTT();
  const { L, lang } = useI18n();
  const toast = useToast();
  const segs = useData(() => adm("/segments"), { types: ["rewards", "purchase", "join", "reset"] });
  const [code, setCode] = useState("HACK");
  const [seg, setSeg] = useState("hiphop");
  const [src, setSrc] = useState("meta");
  const [camp, setCamp] = useState("refer_bp_day2");
  const [busy, setBusy] = useState(null);
  const url = `${base}/j/${encodeURIComponent(code)}?seg=${seg}&utm_source=${src}&utm_campaign=${encodeURIComponent(camp)}`;
  const dl = async () => {
    const a = document.createElement("a");
    a.href = await QRCode.toDataURL(url, { width: 1024, margin: 2 });
    a.download = `qr-${code}-${seg}.png`;
    a.click();
  };
  const simAds = async (segment) => {
    setBusy(segment);
    try {
      const r = await adm("/sim/ads", { method: "POST", body: { segment, n: 10, referrer_code: code } });
      toast(tt(`${r.created} vizitatori din ads · ${r.bought} au cumpărat`, `${r.created} ad visitors · ${r.bought} bought`), "good");
      segs.reload();
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="grid">
      <div className="card wide2">
        <h3>{tt("Generator link + QR pentru campanii", "Campaign link + QR builder")}</h3>
        <p className="muted small">{tt("Segmentul din link (profilul de ads) personalizează oferta: shop-ul arată întâi reward-urile potrivite audienței.", "The link's segment (ad profile) personalises the offer: the shop shows matching rewards first.")}</p>
        <div className="mk-builder">
        <div>
        <label>{tt("Cod referral", "Referral code")}</label>
        <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
        <label>{tt("Audiență (segment ads)", "Audience (ad segment)")}</label>
        <select value={seg} onChange={(e) => setSeg(e.target.value)}>
          {(segs.data || []).map((s) => (
            <option key={s.id} value={s.id}>
              {L(s)}
            </option>
          ))}
        </select>
        <div className="row gap">
          <div className="grow">
            <label>utm_source</label>
            <select value={src} onChange={(e) => setSrc(e.target.value)}>
              {["meta", "tiktok", "google", "instagram", "qr", "influencer"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          <div className="grow">
            <label>utm_campaign</label>
            <input value={camp} onChange={(e) => setCamp(e.target.value)} />
          </div>
        </div>
        </div>
        <div className="linkout">
          <QR text={url} size={150} />
          <div>
            <code>{url}</code>
            <div className="row gap wrap">
              <CopyBtn text={url} />
              <button className="btn sm ghost" onClick={dl}>
                <Download size={15} /> PNG
              </button>
              <a className="btn sm ghost" href={url} target="_blank" rel="noreferrer">
                <ExternalLink size={15} />
              </a>
            </div>
          </div>
        </div>
        </div>
      </div>
      <div className="card span-2">
        <h3>{tt("Performanța audiențelor", "Audience performance")}</h3>
        <SegmentedBar parts={(segs.data || []).map((s, i) => ({ id: s.id, label: L(s), value: s.share, color: SERIES[i % SERIES.length], sub: s.channel }))} />
        <table className="tbl nw">
          <thead>
            <tr>
              <th>{tt("Audiență", "Audience")}</th>
              <th>{tt("Buget", "Spend")}</th>
              <th>CTR</th>
              <th>{tt("Cumpărători", "Buyers")}</th>
              <th>CPA</th>
              <th>{tt("Live", "Live")}</th>
              <th>{tt("Share AI", "AI share")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {(segs.data || []).map((s, i) => (
              <tr key={s.id}>
                <td>
                  <i className="sw" style={{ background: SERIES[i % SERIES.length] }} /> {L(s)}
                  {s.hook_ro && (
                    <>
                      <br />
                      <small className="muted">“{L(s, "hook")}”</small>
                    </>
                  )}
                </td>
                <td>{fmt(s.spend, lang)} lei</td>
                <td>{pct(s.ctr, 1)}</td>
                <td>{fmt(s.total_purchases, lang)}</td>
                <td>{s.cpa} lei</td>
                <td>
                  {s.live_joins} / {s.live_purchases}
                </td>
                <td>
                  {s.share}% · {s.channel}
                </td>
                <td>
                  <button className="btn sm ghost" disabled={busy === s.id} onClick={() => simAds(s.id)} title={tt("Simulează 10 vizitatori din acest ad", "Simulate 10 visitors from this ad")}>
                    {busy === s.id ? <Spinner size={14} /> : <Play size={14} />} ×10
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- DEMO ----------------
function DemoTab({ d }) {
  const tt = useTT();
  const { L, lang } = useI18n();
  const toast = useToast();
  const [n, setN] = useState(3);
  const [code, setCode] = useState("HACK");
  const [fid, setFid] = useState("bp");
  const [sid, setSid] = useState("d3");
  const [delta, setDelta] = useState(8000);
  const tickets = useData(() => adm("/tickets"), { types: ["purchase", "refund", "reset"] });
  const jt = useData(() => adm("/join-target"), { types: ["config", "reset"], interval: 15000 });
  const setTarget = async (target) => {
    const r = await adm("/join-target", { method: "POST", body: { target } });
    jt.reload?.();
    toast(tt(`QR-ul din sală duce acum la: ${r.url}`, `The room QR now leads to: ${r.url}`), r.target === target || target === "auto" ? "good" : "warn");
  };
  const f = d.festivals.find((x) => x.id === fid);
  const sim = async () => {
    const r = await adm("/sim/friends", { method: "POST", body: { n, referrer_code: code } });
    toast(tt(`${r.created} prieteni simulați · ${r.bought} au cumpărat · +${r.coins} coins pentru ${code}`, `${r.created} simulated friends · ${r.bought} bought · +${r.coins} coins for ${code}`), "good");
  };
  const market = async (sign) => {
    await adm("/sim/market", { method: "POST", body: { festival_id: fid, slot_id: sid, delta: sign * delta } });
    toast(tt("Piața s-a schimbat: boost-urile se recalculează live", "Market changed: boosts recalculate live"), "good");
  };
  const refund = async (id) => {
    const r = await adm(`/tickets/${id}/refund`, { method: "POST" });
    toast(r.voided_referral ? tt("Rambursat · reward-ul invitatorului anulat", "Refunded · inviter's reward voided") : tt("Rambursat", "Refunded"), "warn");
  };
  const reset = async () => {
    if (!confirm(tt("Resetezi toate datele demo? Se pierd și datele din sală.", "Reset all demo data? Room data is lost too."))) return;
    await adm("/reset", { method: "POST" });
    toast(tt("Date demo regenerate", "Demo data regenerated"), "good");
  };
  return (
    <div className="grid">
      <div className="card span-2">
        <h3>
          <Radio size={18} /> {tt("Unde duce QR-ul din sală", "Where the room QR leads")}
        </h3>
        <p className="muted small">{tt("Auto: aplicația Beach, Please! dacă rulează, altfel pagina Crew Engine. Telefonul intră ca prieten invitat de HACK în oricare dintre ele.", "Auto: the Beach, Please! app if it is running, otherwise the Crew Engine page. The phone joins as a friend invited by HACK in any of them.")}</p>
        {jt.data && (
          <>
            <Seg
              value={jt.data.want}
              onChange={setTarget}
              options={[
                { value: "auto", label: "Auto" },
                { value: "bp", label: "Beach, Please!" },
                { value: "nibiru", label: "Nibiru" },
                { value: "crew", label: "Crew Engine" },
              ]}
            />
            <div className="qr-apps small">
              {["bp", "nibiru"].map((k) => (
                <span key={k}>
                  <span className={"dot " + (jt.data.apps[k].ok ? "ok" : "off")} /> {k === "bp" ? "Beach, Please!" : "Nibiru"} {jt.data.apps[k].ok ? tt("rulează", "running") : tt("oprită", "not running")}
                </span>
              ))}
            </div>
            <p className="small mono" style={{ wordBreak: "break-all", margin: 0 }}>→ {jt.data.url}</p>
          </>
        )}
        <p className="qr-note">
          {tt(
            "Fiecare scanare poate face un profil nou: dacă telefonul are deja un profil, primul ecran arată «Fă-mi un profil nou» (și «Continuă ca …»). Profilele vechi rămân în «Conturi pe acest telefon».",
            "Every scan can make a new profile: if the phone already has one, the first screen shows «Make me a new profile» (and «Continue as …»). Older profiles stay under «Accounts on this phone».",
          )}
        </p>
      </div>
      <div className="card">
        <h3>
          <UserPlus size={18} /> {tt("Simulează prieteni", "Simulate friends")}
        </h3>
        <p className="muted small">{tt("Creează persoane care intră cu un cod, votează și (80%) cumpără o zi aleasă în funcție de boost-uri.", "Creates people who join with a code, vote and (80%) buy a day chosen according to the boosts.")}</p>
        <div className="row gap">
          <input className="num" type="number" min="1" max="25" value={n} onChange={(e) => setN(+e.target.value)} />
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          <button className="btn primary" onClick={sim}>
            <Play size={16} /> {tt("Rulează", "Run")}
          </button>
        </div>
      </div>
      <div className="card">
        <h3>
          <Flame size={18} /> {tt("Șoc de piață", "Market shock")}
        </h3>
        <p className="muted small">{tt("Schimbă vânzările unei zile ca să arăți cum se mută boost-urile și recomandările AI.", "Change a day's sales to show how boosts and AI recommendations move.")}</p>
        <div className="row gap wrap">
          <select value={fid} onChange={(e) => (setFid(e.target.value), setSid(d.festivals.find((x) => x.id === e.target.value).slots[0].id))}>
            {d.festivals.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
          <select value={sid} onChange={(e) => setSid(e.target.value)}>
            {f.slots.map((s) => (
              <option key={s.id} value={s.id}>
                {L(s)} · {pct(s.fill)}
              </option>
            ))}
          </select>
          <input className="num" type="number" value={delta} onChange={(e) => setDelta(+e.target.value)} />
        </div>
        <div className="row gap">
          <button className="btn" onClick={() => market(1)}>
            + {tt("vânzări", "sales")}
          </button>
          <button className="btn ghost" onClick={() => market(-1)}>
            − {tt("vânzări", "sales")}
          </button>
        </div>
      </div>
      <div className="card">
        <h3>
          <RotateCcw size={18} /> {tt("Reset", "Reset")}
        </h3>
        <p className="muted small">{tt("Regenerează istoricul demo (2 săptămâni, ~50 persoane). Ceasul revine la real.", "Regenerates the demo history (2 weeks, ~50 people). The clock goes back to real time.")}</p>
        <button className="btn danger" onClick={reset}>
          <Trash2 size={16} /> {tt("Resetează datele demo", "Reset demo data")}
        </button>
      </div>
      <AvatarsCard />
      <div className="card span-all">
        <h3>{tt("Bilete (refund anulează reward-ul invitatorului)", "Tickets (refund voids the inviter's reward)")}</h3>
        <table className="tbl nw">
          <thead>
            <tr>
              <th>{tt("Cumpărător", "Buyer")}</th>
              <th>{tt("Bilet", "Ticket")}</th>
              <th>{tt("Total", "Total")}</th>
              <th>{tt("Reducere", "Discount")}</th>
              <th>{tt("Prin", "Via")}</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {(tickets.data || []).slice(0, 40).map((x) => (
              <tr key={x.id}>
                <td>
                  {x.name || x.code} {x.is_seed === 0 && <Badge tone="good">{tt("sală", "room")}</Badge>}
                </td>
                <td>
                  {x.festival_id} · {x.slot_id} × {x.qty}
                </td>
                <td>{x.total} lei</td>
                <td>{x.discount_pct ? `${x.discount_pct}% · ${x.discount_kind}` : "—"}</td>
                <td>{x.via || "—"}</td>
                <td>{x.status}</td>
                <td>
                  {x.status === "paid" && x.source !== "reward" && (
                    <button className="btn sm ghost" onClick={() => refund(x.id)}>
                      <Undo2 size={14} /> refund
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- CHIBI AVATARS ----------------
const AV_PROVIDER = { higgsfield: "Higgsfield", openai: "OpenAI", mock: "mock (test)" };
function AvatarsCard() {
  const tt = useTT();
  const { lang } = useI18n();
  const a = useData(() => adm("/avatars"), { types: ["avatar", "reset", "resync"], interval: 15000 });
  const d = a.data;
  const stateTxt = (j) =>
    j.status === "done" ? `${Math.round((j.ms || 0) / 1000)}s` : j.status === "failed" ? tt("eșuat", "failed") + (j.error ? ` · ${j.error}` : "") : tt("în lucru…", "working…");
  return (
    <div className="card span-all">
      <h3>
        <Sparkles size={18} /> {tt("Avatare chibi 3D (AI)", "3D chibi avatars (AI)")}
        {d && <Badge tone={d.provider ? "good" : "warn"}>{d.provider ? `${AV_PROVIDER[d.provider] || d.provider} · ${d.model}` : tt("doar galeria", "gallery only")}</Badge>}
      </h3>
      {d && (
        <p className="muted small">
          {d.provider === "higgsfield"
            ? tt("Pozele merg la Higgsfield (retenție minimă, șterse după rezultat).", "Photos go to Higgsfield (minimum retention, deleted after the result).")
            : d.provider === "openai"
              ? tt("Higgsfield nu are chei (HF_API_KEY_ID / HF_API_KEY_SECRET), așa că generează OpenAI. Cu cheile Higgsfield în .env trece automat pe Higgsfield.", "Higgsfield has no keys (HF_API_KEY_ID / HF_API_KEY_SECRET), so OpenAI generates. With Higgsfield keys in .env it switches to Higgsfield automatically.")
              : d.provider === "mock"
                ? tt("Mod test: întoarce un chibi din galerie.", "Test mode: returns a gallery chibi.")
                : tt("Niciun furnizor configurat: oamenii pot alege doar un chibi din galerie.", "No provider configured: people can only pick a gallery chibi.")}{" "}
          {tt("Oamenii își fac chibi-ul din aplicația Beach, Please! sau Nibiru (Profil → chibi). Poza originală nu se salvează.", "People make their chibi in the Beach, Please! or Nibiru app (Profile → chibi). The original photo is never stored.")}
        </p>
      )}
      {d?.jobs?.length ? (
        <div className="avjobs">
          {d.jobs.map((j) => (
            <figure key={j.id} className={j.status}>
              <div>{j.img ? <img src={j.img} alt="" /> : j.status === "failed" ? "✕" : <Spinner />}</div>
              <figcaption>
                {j.name || "—"}
                <small>
                  {j.festival_id === "nibiru" ? "Nibiru" : "BP"} · {stateTxt(j)} · {ago(j.created_at, Date.now(), lang)}
                </small>
              </figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <p className="muted small">{tt("Încă nu s-a generat niciun chibi.", "No chibi generated yet.")}</p>
      )}
    </div>
  );
}
