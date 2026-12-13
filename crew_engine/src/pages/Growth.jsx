import React, { useState } from "react";
import { Radar, Play, Square, FastForward, ScanSearch, Sparkles, Cpu, Shield, Brain, ListChecks, Trophy, Zap, Camera, Users, Swords, StopCircle, Target, Shuffle, ArrowRightLeft, PauseCircle } from "lucide-react";
import { useI18n } from "../i18n.jsx";
import { adm } from "../api.js";
import { useData, fmt, pct, ago, FEST_COLOR } from "../lib.js";
import { Badge, Spinner, useToast } from "../components/ui.jsx";
import { Meter, Stat, BarList } from "../components/charts.jsx";

const KIND_ICON = { flash: Zap, ugc: Camera, quest: Users, battle: Swords };
const STATUS = {
  cold: ["bad", "Rece", "Cold"],
  slow: ["warn", "Lent", "Slow"],
  near: ["good", "Aproape", "Close"],
  ok: ["good", "Peste medie", "Above average"],
  hot: ["good", "Nivel satisfăcut", "Target met"],
  full: ["", "Plin", "Full"],
};
// "ok" covers 90–110% of the needed pace (under 100% it is only close); 110%+ is the target: the AI steps out
const statusKey = (r) => (r.status === "ok" && r.pace < 1 ? "near" : r.status);
const DECISION = {
  launch: ["ai", "Lansare", "Launch"],
  stop: ["bad", "Oprire", "Stop"],
  done: ["good", "Încheiat", "Done"],
  learn: ["", "Învățare", "Learned"],
  win: ["warn", "Ligă", "League"],
  target: ["good", "Țintă", "Target"],
  swap: ["warn", "Schimb", "Swap"],
  move: ["warn", "Mutare", "Move"],
};
const ORIGIN_ICON = { target: Target, swap: Shuffle, move: ArrowRightLeft };

function Spark({ values, color }) {
  const max = Math.max(1, ...values);
  const w = 6;
  const g = 2;
  return (
    <svg className="gr-spark" width={values.length * (w + g)} height="24" viewBox={`0 0 ${values.length * (w + g)} 24`} aria-hidden="true">
      {values.map((v, i) => {
        const h = Math.max(1.5, (v / max) * 22);
        return <rect key={i} x={i * (w + g)} y={24 - h} width={w} height={h} rx="1.5" fill={color} opacity={0.45 + (0.55 * (i + 1)) / values.length} />;
      })}
    </svg>
  );
}

// lift estimate with its uncertainty: band = ±1 sd, dot = mean (0–150%)
function LiftBar({ lift, sd }) {
  const X = (v) => Math.max(0, Math.min(100, (v / 1.5) * 100));
  return (
    <div className="gr-lift" title={`${pct(lift)} ± ${pct(sd)}`}>
      <span className="gr-lift-band" style={{ left: X(lift - sd) + "%", width: X(lift + sd) - X(lift - sd) + "%" }} />
      <span className="gr-lift-dot" style={{ left: X(lift) + "%" }} />
    </div>
  );
}

export default function GrowthTab() {
  const { lang } = useI18n();
  const tt = (ro, en) => (lang === "ro" ? ro : en);
  const toast = useToast();
  const g = useData(() => adm("/growth"), { types: ["growth", "purchase", "reset", "clock", "post", "verify", "demo"], gap: 400 });
  const [busy, setBusy] = useState("");
  const d = g.data;
  const act = async (id, path, body, msg) => {
    setBusy(id);
    try {
      const r = await adm(path, { method: "POST", body });
      if (msg) toast(typeof msg === "function" ? msg(r) : msg, "good");
      await g.reload();
    } catch (e) {
      const msg = {
        max_live: tt(`Limita de ${d?.rules.max_live} acceleratoare live e atinsă`, `The limit of ${d?.rules.max_live} live accelerators is reached`),
        already_live: tt("Categoria are deja un accelerator live", "This category already has a live accelerator"),
        sold_out: tt("Categoria e plină", "This category is full"),
        on_target: tt("Categoria e deja peste ținta de 110%", "This category is already above the 110% target"),
      }[e.code];
      toast(msg || e.code || String(e), "bad");
    } finally {
      setBusy("");
    }
  };
  if (!d) return <Spinner size={28} />;
  const name = (x) => (lang === "ro" ? x.name_ro : x.name_en);
  const L = (x, k) => x[k + "_" + lang] ?? x[k + "_ro"];
  const T = d.totals;
  const R = d.rules;
  const live = d.accelerators.filter((a) => a.status === "live");
  const past = d.accelerators.filter((a) => a.status !== "live").slice(0, 6);
  const day = (ms) => new Date(ms).toLocaleDateString(lang === "ro" ? "ro-RO" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const kindName = (k) => (lang === "ro" ? R.kinds[k].ro : R.kinds[k].en);
  const lei = (n) => fmt(n, lang) + " lei";

  return (
    <div className="grid growth">
      <div className="card span-all aihead">
        <div>
          <h2>
            <Radar size={22} /> {tt("AI Sales Radar & acceleratoare", "AI Sales Radar & accelerators")}
          </h2>
          <p className="muted">
            {tt(
              `Radarul compară, pentru fiecare categorie (zi de festival, concert, petrecere, proiecție), ritmul de vânzare din ultimele ${R.window_h}h cu ritmul necesar ca să ajungă la ${pct(R.target)} din capacitate până la data evenimentului. Unde lipsesc bani, lansează singur un accelerator: oferte și recompense pentru fanii care postează, aduc prieteni sau fac challenge-uri. Alege tipul cu un bandit Thompson care învață din fiecare rezultat; OpenAI scrie doar textul ofertei, cifrele vin din reguli.`,
              `For every category (festival day, concert, party, screening) the radar compares the sales pace of the last ${R.window_h}h with the pace needed to reach ${pct(R.target)} of capacity by the event date. Where money is missing it launches an accelerator on its own: offers and rewards for fans who post, bring friends or take on challenges. A Thompson-sampling bandit picks the kind and learns from every result; OpenAI only writes the offer copy, the numbers come from rules.`,
            )}
          </p>
        </div>
        <div className="gr-ctl">
          {d.sim.on ? (
            <button className="btn danger lg" onClick={() => act("sim", "/growth/sim", { on: false })}>
              <Square size={16} /> {tt("Oprește simularea", "Stop simulation")} · {d.sim.steps}/{d.sim.max}
            </button>
          ) : (
            <button className="btn ai lg" disabled={!!busy} onClick={() => act("sim", "/growth/sim", { on: true }, tt(`Piața simulată rulează: ${d.sim.max} pași × ${d.sim.tick_h}h`, `Simulated market running: ${d.sim.max} steps × ${d.sim.tick_h}h`))}>
              <Play size={18} /> {tt("Pornește piața simulată", "Run the simulated market")}
            </button>
          )}
          <div className="row gap">
            <button className="btn sm" disabled={!!busy || d.sim.on} onClick={() => act("s1", "/growth/step", { n: 1 })}>
              {busy === "s1" ? <Spinner /> : <FastForward size={15} />} +{d.sim.tick_h}h
            </button>
            <button className="btn sm" disabled={!!busy || d.sim.on} onClick={() => act("s4", "/growth/step", { n: 4 })}>
              {busy === "s4" ? <Spinner /> : <FastForward size={15} />} +24h
            </button>
            <button
              className="btn sm"
              disabled={!!busy}
              onClick={() => act("scan", "/growth/scan", null, (r) => (r?.launched ? tt(`Lansat: ${r.title_ro}`, `Launched: ${r.title_en}`) : tt("Nimic de lansat: nicio categorie rece liberă sau limita atinsă", "Nothing to launch: no free cold category, or the limit is reached")))}
            >
              <ScanSearch size={15} /> {tt("Scanează acum", "Scan now")}
            </button>
            <label className="switch">
              <input type="checkbox" checked={d.autopilot} onChange={(e) => act("auto", "/growth/autopilot", { on: e.target.checked })} />
              <span>{tt("Autopilot", "Autopilot")}</span>
            </label>
          </div>
          <small className="muted">
            {d.sim.on
              ? tt(`Un pas = ${d.sim.tick_h}h de piață la fiecare ${d.sim.every_ms / 1000}s`, `One step = ${d.sim.tick_h}h of market every ${d.sim.every_ms / 1000}s`)
              : d.autopilot
                ? tt("Autopilot: AI lansează și oprește singur, în limitele de mai jos", "Autopilot: the AI launches and stops on its own, within the limits below")
                : tt("Autopilot oprit: AI doar propune, echipa apasă «Scanează»", "Autopilot off: the AI only proposes, the team presses «Scan»")}
          </small>
        </div>
      </div>

      <div className="stats span-all">
        <Stat hero label={tt("Contribuție netă din acceleratoare", "Net contribution from accelerators")} value={lei(T.net)} sub={tt(`${lei(T.contrib)} contribuție − ${lei(T.cost)} recompense`, `${lei(T.contrib)} contribution − ${lei(T.cost)} rewards`)} />
        <Stat label={tt("Bilete în plus", "Extra tickets")} value={"+" + fmt(T.extra, lang)} sub={tt("peste ritmul organic", "above the organic pace")} />
        <Stat label="ROI" value={pct(T.roi)} sub={tt("pe costul recompenselor", "on the reward cost")} />
        <Stat label={tt("Acceleratoare", "Accelerators")} value={`${T.live} live`} sub={tt(`${T.done} încheiate · ${T.stopped} oprite de AI`, `${T.done} finished · ${T.stopped} stopped by the AI`)} />
        <Stat label={tt("Ofertele scrise de", "Offer copy by")} value={d.ai ? "OpenAI" : tt("reguli", "rules")} sub={d.ai ? tt("cifrele vin tot din reguli", "the numbers still come from rules") : tt("OpenAI oprit sau fără cheie", "OpenAI off or no key")} />
      </div>

      <div className="card span-2">
        <h3>
          <Radar size={18} /> {tt("Radar: unde lipsesc bani acum", "Radar: where money is missing now")}
        </h3>
        <table className="tbl gr-radar">
          <thead>
            <tr>
              <th>{tt("Categorie", "Category")}</th>
              <th>{tt("Ocupare", "Fill")}</th>
              <th>{tt("Vinde / trebuie", "Sells / needs")}</th>
              <th>{tt("Ritm", "Pace")}</th>
              <th>{tt("Lipsă / zi", "Gap / day")}</th>
              <th>{tt("Ultimele 4 zile", "Last 4 days")}</th>
              <th>{tt("Accelerator", "Accelerator")}</th>
            </tr>
          </thead>
          <tbody>
            {d.radar.map((r) => {
              const [tone, ro, en] = STATUS[statusKey(r)];
              const c = FEST_COLOR[r.festival_id];
              const A = r.accel && KIND_ICON[r.accel.kind];
              return (
                <tr key={r.festival_id + r.slot_id} className={r.status === "full" ? "dim" : ""}>
                  <td>
                    <div className="gr-cat">
                      <i style={{ background: c }} />
                      <div>
                        <b>{name(r)}</b>
                        <small className="muted">
                          {day(r.start)} · {tt(`în ${r.days_left} zile`, `in ${r.days_left} days`)} · {r.price} lei
                        </small>
                      </div>
                    </div>
                  </td>
                  <td className="gr-fill">
                    <Meter value={r.fill} color={c} track="rgba(255,255,255,.08)" marker={R.target} />
                    <small>
                      {fmt(r.sold, lang)} / {fmt(r.capacity, lang)}
                    </small>
                  </td>
                  <td>
                    <b>{r.vel}</b>
                    <span className="muted"> / {r.need}</span>
                    <small className="muted"> {tt("pe zi", "a day")}</small>
                  </td>
                  <td>
                    <Badge tone={tone}>
                      {r.pace === null ? (lang === "ro" ? ro : en) : `${pct(r.pace)} · ${lang === "ro" ? ro : en}`}
                    </Badge>
                  </td>
                  <td className={r.gap_day ? "gr-gap" : "muted"}>{r.gap_day ? lei(r.gap_day) : "—"}</td>
                  <td>
                    <Spark values={r.trend} color={c} />
                  </td>
                  <td>
                    {r.accel ? (
                      <Badge tone="ai" icon={<A size={11} />}>
                        {kindName(r.accel.kind)}
                      </Badge>
                    ) : r.status === "full" ? (
                      <span className="muted">—</span>
                    ) : r.status === "hot" ? (
                      <Badge tone="good" icon={<Target size={11} />}>
                        {tt("Țintă atinsă", "Target met")}
                      </Badge>
                    ) : r.parked_until ? (
                      <Badge icon={<PauseCircle size={11} />}>
                        {tt(`Pauză încă ${Math.max(1, Math.round((r.parked_until - d.now) / 3600e3))}h`, `Resting ${Math.max(1, Math.round((r.parked_until - d.now) / 3600e3))}h more`)}
                      </Badge>
                    ) : (
                      <LaunchOn r={r} R={R} tt={tt} kindName={kindName} busy={busy} act={act} />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="card gr-rules">
        <h3>
          <Shield size={18} /> {tt("Îngrădirile AI-ului", "The AI's guardrails")}
        </h3>
        <ul>
          <li>{tt(`Intră sub ${pct(R.launch_below)} din ritmul necesar (rece sau lent) și iese la ${pct(R.target_pace)}: ținta e atinsă, oferta se oprește și bugetul merge la următoarea categorie.`, `Steps in under ${pct(R.launch_below)} of the needed pace (cold or slow) and steps out at ${pct(R.target_pace)}: target met, the offer stops and the budget goes to the next category.`)}</li>
          <li>{tt(`O ofertă care după ${R.stop_after_h}h aduce sub ${pct(R.weak_share)} din creșterea estimată nu prinde: AI-ul schimbă mecanica și păstrează evenimentul.`, `An offer that brings less than ${pct(R.weak_share)} of the expected lift after ${R.stop_after_h}h isn't catching on: the AI swaps the mechanic and keeps the event.`)}</li>
          <li>{tt(`Două mecanici fără rezultat pe același eveniment în ${Math.round(R.fail_window_h / 24)} zile: evenimentul ia pauză ${R.park_h}h și bugetul merge la altul.`, `Two mechanics that fail on the same event within ${Math.round(R.fail_window_h / 24)} days: the event rests ${R.park_h}h and the budget goes elsewhere.`)}</li>
          <li>{tt(`Buget per accelerator: maxim ${pct(R.budget_share)} din contribuția pe care o aduce estimat.`, `Budget per accelerator: at most ${pct(R.budget_share)} of the contribution it is expected to bring.`)}</li>
          <li>{tt(`Oprește singur după ${R.stop_after_h}h orice accelerator care costă mai mult decât aduce.`, `Stops on its own, after ${R.stop_after_h}h, any accelerator that costs more than it brings.`)}</li>
          <li>{tt(`Maxim ${R.max_live} acceleratoare live; o categorie se odihnește ${R.cooldown_h}h după unul.`, `At most ${R.max_live} live accelerators; a category rests ${R.cooldown_h}h after one.`)}</li>
          <li>{tt(`Recompense plătite în capacitate goală: 1 Crew Coin costă ~${R.coin_lei} lei (locuri, vouchere la vendori proprii).`, `Rewards paid in empty capacity: 1 Crew Coin costs ~${R.coin_lei} lei (seats, vouchers at own vendors).`)}</li>
          <li>{tt(`Socotește doar biletele în plus: ${pct(R.base_share)} din cei care cumpără cu cod oricum ar fi cumpărat.`, `Counts only extra tickets: ${pct(R.base_share)} of those who buy with a code would have bought anyway.`)}</li>
          <li>{tt(`Coins pentru postări doar după verificare: postarea trebuie să stea live ${R.post_hold_days} zile.`, `Coins for posts only after verification: the post has to stay up ${R.post_hold_days} days.`)}</li>
          <li>{tt("OpenAI scrie textul; cifrele, bugetul și oprirea sunt reguli. Autopilotul se poate opri oricând.", "OpenAI writes the copy; numbers, budget and stopping are rules. Autopilot can be switched off at any time.")}</li>
        </ul>
      </div>

      <div className="span-all gr-accs">
        {live.length === 0 && <div className="card muted">{tt("Niciun accelerator live. Pornește piața simulată sau apasă «Scanează acum».", "No live accelerator. Run the simulated market or press «Scan now».")}</div>}
        {[...live, ...past].map((a) => (
          <Accel key={a.id} a={a} tt={tt} lang={lang} L={L} name={name} lei={lei} kindName={kindName} busy={busy} onStop={() => act("stop" + a.id, `/growth/${a.id}/stop`, null, tt("Accelerator oprit", "Accelerator stopped"))} now={d.now} />
        ))}
      </div>

      <div className="card span-2">
        <h3>
          <Brain size={18} /> {tt("Ce a învățat AI-ul", "What the AI has learned")}
        </h3>
        <p className="muted small">{tt("Creșterea medie a vânzărilor adusă de fiecare tip, per festival (banda = incertitudinea). Cu cât are mai multe rulări, cu atât banda se strânge și AI-ul alege mai sigur.", "The average sales lift each kind brings, per festival (band = uncertainty). The more runs, the narrower the band and the surer the pick.")}</p>
        <table className="tbl">
          <thead>
            <tr>
              <th>{tt("Tip", "Kind")}</th>
              <th>Festival</th>
              <th>{tt("Rulări", "Runs")}</th>
              <th style={{ width: "34%" }}>{tt("Creștere estimată (0–150%)", "Estimated lift (0–150%)")}</th>
              <th>{tt("Medie", "Mean")}</th>
              <th>ROI</th>
            </tr>
          </thead>
          <tbody>
            {d.learned.map((x) => {
              const K = KIND_ICON[x.kind];
              return (
                <tr key={x.kind + x.festival_id} className={x.n ? "" : "dim"}>
                  <td>
                    <span className="row gap">
                      <K size={14} /> {kindName(x.kind)}
                    </span>
                  </td>
                  <td>
                    <span className="gr-dot" style={{ background: FEST_COLOR[x.festival_id] }} /> {x.festival_id === "bp" ? "Beach, Please!" : "Nibiru"}
                  </td>
                  <td>{x.n || tt("— explorează", "— exploring")}</td>
                  <td>
                    <LiftBar lift={x.lift} sd={x.sd} />
                  </td>
                  <td>
                    <b>+{pct(x.lift)}</b>
                  </td>
                  <td className={x.roi === null ? "muted" : x.roi < 0 ? "gr-neg" : ""}>{x.roi === null ? "—" : pct(x.roi)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>
          <Trophy size={18} /> {tt("Liga națională Crew", "National Crew league")}
        </h3>
        <BarList
          items={d.league.slice(0, 8).map((c) => ({ id: c.id, label: `${c.rank}. ${lang === "ro" ? c.ro : c.en}`, value: c.xp, display: fmt(c.xp, lang) + " XP", color: c.rank === 1 ? "#ffcc33" : "#7aa2ff" }))}
        />
        <small className="muted">{tt("XP: prieten care cumpără 100 (200 pe o categorie împinsă de AI), postare 40, challenge completat, bonus pentru bătălii câștigate.", "XP: a friend who buys 100 (200 on a category the AI is pushing), post 40, completed challenge, bonus for battles won.")}</small>
      </div>

      <div className="card span-all">
        <h3>
          <ListChecks size={18} /> {tt("Jurnalul deciziilor", "Decision log")}
        </h3>
        <div className="gr-log">
          {d.decisions.map((x) => {
            const [tone, ro, en] = DECISION[x.kind] || ["", x.kind, x.kind];
            return (
              <div key={x.id} className="gr-logrow">
                <Badge tone={tone}>{lang === "ro" ? ro : en}</Badge>
                <span>{lang === "ro" ? x.ro : x.en}</span>
                <small className="muted">{ago(x.created_at, d.now, lang)}</small>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// the team's override: launch on this category, the kind picked by the AI or by hand (same budget and limits)
function LaunchOn({ r, R, tt, kindName, busy, act }) {
  const [kind, setKind] = useState("");
  const id = "launch" + r.festival_id + r.slot_id;
  return (
    <span className="gr-launch">
      <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label={tt("Tip accelerator", "Accelerator kind")}>
        <option value="">{tt("AI alege", "AI picks")}</option>
        {Object.keys(R.kinds).map((k) => (
          <option key={k} value={k}>
            {kindName(k)}
          </option>
        ))}
      </select>
      <button
        className="btn sm ghost"
        disabled={!!busy}
        onClick={() => act(id, "/growth/launch", { festival_id: r.festival_id, slot_id: r.slot_id, kind: kind || undefined }, (x) => tt(`Lansat: ${x.title_ro}`, `Launched: ${x.title_en}`))}
      >
        {busy === id ? <Spinner /> : <Play size={13} />} {tt("Lansează", "Launch")}
      </button>
    </span>
  );
}

// what this accelerator replaced: a mechanic that didn't catch on, an event that rests, or a category that hit its target
function Origin({ o, tt, L }) {
  const I = ORIGIN_ICON[o.type] || Shuffle;
  const txt = {
    swap: tt(`În locul: ${L(o, "kind")} (nu prindea)`, `Replaces ${L(o, "kind")} (wasn't catching on)`),
    move: tt(`Buget mutat de la ${L(o, "name")}`, `Budget moved from ${L(o, "name")}`),
    target: tt(`Buget eliberat de ${L(o, "name")} (țintă atinsă)`, `Budget freed by ${L(o, "name")} (target met)`),
  }[o.type];
  return (
    <div className="gr-origin">
      <Badge tone="warn" icon={<I size={11} />}>
        {txt}
      </Badge>
    </div>
  );
}

function Accel({ a, tt, lang, L, name, lei, kindName, busy, onStop, now }) {
  const K = KIND_ICON[a.kind];
  const left = Math.max(0, a.ends_at - now);
  const hrs = Math.round(left / 3600e3);
  const status = { live: ["ai", "Live", "Live"], done: ["good", "Încheiat", "Finished"], stopped: ["bad", "Oprit", "Stopped"] }[a.status];
  return (
    <div className={"card gr-acc k-" + a.kind + (a.status === "live" ? " on" : "")}>
      <div className="row between">
        <span className="row gap">
          <Badge tone={status[0]}>{lang === "ro" ? status[1] : status[2]}</Badge>
          <Badge icon={<K size={11} />}>{kindName(a.kind)}</Badge>
        </span>
        <Badge tone={a.source === "openai" ? "ai" : ""} icon={a.source === "openai" ? <Sparkles size={11} /> : <Cpu size={11} />}>
          {a.source === "openai" ? a.model : "rules-v1"}
        </Badge>
      </div>
      <h4>{L(a, "title")}</h4>
      {a.origin && <Origin o={a.origin} tt={tt} L={L} />}
      <div className="muted small">
        <span className="gr-dot" style={{ background: FEST_COLOR[a.festival_id] }} /> {name(a)}
        {a.status === "live" ? <> · {tt(`încă ${hrs}h`, `${hrs}h left`)}</> : null}
      </div>
      <p className="gr-why">{a.status === "live" ? L(a, "why") : L(a, "note")}</p>
      <div className="gr-nums">
        <div>
          <b>+{fmt(a.extra, lang)}</b>
          <small>{tt("bilete în plus", "extra tickets")}</small>
        </div>
        <div>
          <b>{pct(a.lift_obs || 0)}</b>
          <small>{tt(`creștere (estimat ${pct(a.lift_est)})`, `lift (est. ${pct(a.lift_est)})`)}</small>
        </div>
        <div>
          <b className={a.net_lei < 0 ? "gr-neg" : ""}>{lei(a.net_lei)}</b>
          <small>{tt("net", "net")} · ROI {pct(a.roi)}</small>
        </div>
      </div>
      <div className="gr-budget">
        <Meter value={a.cost_lei / Math.max(1, a.budget_lei)} color={a.cost_lei > a.contrib_lei ? "#dc3c3d" : "#7aa2ff"} track="rgba(255,255,255,.08)" />
        <small className="muted">
          {tt("Cost", "Cost")} {lei(a.cost_lei)} / {tt("buget", "budget")} {lei(a.budget_lei)} · {a.joined} {tt("fani intrați", "fans joined")} · {a.claims}/{a.max_claims} {tt("completări", "completions")}
        </small>
      </div>
      {a.status === "live" && (
        <button className="btn sm ghost" disabled={!!busy} onClick={onStop}>
          <StopCircle size={15} /> {tt("Oprește", "Stop")}
        </button>
      )}
    </div>
  );
}
