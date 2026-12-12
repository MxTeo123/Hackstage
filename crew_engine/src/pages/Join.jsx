import React, { useEffect, useMemo, useState } from "react";
import { ArrowRight, ArrowLeft, Gift, Check, Sparkles, Ticket, Camera } from "lucide-react";
import { useI18n, errText } from "../i18n.jsx";
import { api } from "../api.js";
import { navigate } from "../lib.js";
import { TopBar, Spinner, QR, Badge, useToast } from "../components/ui.jsx";
import { Checkout, AiTag } from "./parts.jsx";

const shuffle = (a) => {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
};

// the invite page belongs to Beach, Please!: its own questions first, then the shared ones (Nibiru's stay in the Nibiru app)
const FEST = "bp";
const askFor = (questions) => {
  const own = (q) => (q.festival ? 0 : 1);
  return (questions || []).filter((q) => !q.festival || q.festival === FEST).sort((a, b) => own(a) - own(b) || a.sort - b.sort);
};

// a burst of confetti from the middle of the screen, once
function Confetti() {
  const [on, setOn] = useState(() => !(typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches));
  const bits = useMemo(
    () =>
      Array.from({ length: 60 }, (_, i) => {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.25;
        const v = 140 + Math.random() * 190;
        return { x: Math.cos(a) * v, y: Math.sin(a) * v, r: (Math.random() - 0.5) * 900, d: Math.random() * 0.18, t: 1.5 + Math.random() * 0.9, c: i % 4, s: 6 + Math.random() * 7, o: i % 5 === 0 };
      }),
    [],
  );
  useEffect(() => {
    const id = setTimeout(() => setOn(false), 3000);
    return () => clearTimeout(id);
  }, []);
  if (!on) return null;
  return (
    <div className="confetti" aria-hidden="true">
      {bits.map((b, i) => (
        <i key={i} className={"c" + b.c + (b.o ? " o" : "")} style={{ "--x": b.x + "px", "--y": b.y + "px", "--r": b.r + "deg", width: b.s, height: b.o ? b.s : b.s * 0.45, animationDelay: b.d + "s", animationDuration: b.t + "s" }} />
      ))}
    </div>
  );
}

export default function Join({ code }) {
  const { t, L, lang } = useI18n();
  const toast = useToast();
  const [invite, setInvite] = useState(null);
  const [cfg, setCfg] = useState(null);
  const [profile, setProfile] = useState(null);
  const [step, setStep] = useState("loading"); // loading | intro | q0..qn | reveal
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [picks, setPicks] = useState({});
  const [welcome, setWelcome] = useState(null);
  const [checkout, setCheckout] = useState(false);
  // a phone that already has a profile: scanning an invite offers a fresh profile (the old one stays on the device)
  const [had, setHad] = useState(null);
  const [picking, setPicking] = useState(false);
  const params = new URLSearchParams(location.search);

  // carry on with the profile this phone already has
  const resume = async (me, c, inv) => {
    setProfile(me);
    setPicks(me.answers || {});
    const missing = askFor(c.questions).findIndex((q) => !me.answers?.[q.id]);
    // attach referral if this person was not invited yet
    if (code && inv?.valid && !me.referrer && me.user.code !== code) {
      const r = await api("/join", { method: "POST", body: { code, lang, seg: params.get("seg"), utm_source: params.get("utm_source"), utm_campaign: params.get("utm_campaign"), festival_id: FEST } });
      setProfile(r.profile);
    }
    setHad(null);
    setStep(missing === -1 ? "reveal" : "q" + missing);
  };

  useEffect(() => {
    (async () => {
      const [inv, c, me] = await Promise.all([code ? api("/invite/" + encodeURIComponent(code)) : { valid: false }, api("/config"), api("/me")]);
      setInvite(inv);
      setCfg(c);
      if (me.user && code && me.user.code !== code) {
        setHad(me);
        setStep("intro");
      } else if (me.user) await resume(me, c, inv);
      else setStep("intro");
    })().catch(() => setStep("intro"));
  }, [code]);

  const questions = useMemo(() => askFor(cfg?.questions), [cfg]);
  const order = useMemo(() => Object.fromEntries(questions.map((q) => [q.id, shuffle(q.options)])), [cfg]);

  const begin = async () => {
    setBusy(true);
    try {
      // forget the current profile for this session (it stays listed on the device), so /join makes a new one
      if (had) await api("/accounts/new", { method: "POST" });
      const r = await api("/join", { method: "POST", body: { code: invite?.valid ? code : null, name, lang, seg: params.get("seg"), utm_source: params.get("utm_source") || "qr", utm_campaign: params.get("utm_campaign"), festival_id: FEST } });
      setProfile(r.profile);
      setPicks({});
      setHad(null);
      setStep(questions.length ? "q0" : "reveal");
    } catch (e) {
      toast(errText(t, e), "bad");
    } finally {
      setBusy(false);
    }
  };

  const answer = async (q, i, opt) => {
    if (picking) return;
    setPicking(true);
    setPicks((p) => ({ ...p, [q.id]: opt.id }));
    const show = new Promise((r) => setTimeout(r, 480));
    try {
      await api("/answer", { method: "POST", body: { question_id: q.id, option_id: opt.id, festival_id: FEST } });
    } catch (e) {
      toast(errText(t, e), "bad");
      setPicking(false);
      return;
    }
    await show;
    setPicking(false);
    setStep(i + 1 < questions.length ? "q" + (i + 1) : "reveal");
  };

  useEffect(() => {
    if (step !== "reveal") return;
    api("/me").then(setProfile);
    if (!welcome) api("/ai/welcome", { method: "POST", body: { lang } }).then(setWelcome).catch(() => setWelcome({ line: "", source: "rules" }));
  }, [step]);

  if (step === "loading")
    return (
      <div className="page center">
        <Spinner size={32} />
      </div>
    );

  const qi = step.startsWith("q") ? Number(step.slice(1)) : -1;
  const q = questions[qi];
  const rec = profile?.recommendation;
  const fest = cfg?.festivals.find((f) => f.id === rec?.festival_id);

  return (
    <div className="page join">
      <TopBar />
      {step === "intro" && (
        <section className="join-intro enter" key="intro">
          <div className="collage">
            {questions[0]?.options.slice(0, 5).map((o) => (
              <img key={o.id} src={o.img} alt="" />
            ))}
          </div>
          <div className="invite">
            <Gift size={22} />
            <h1>{invite?.valid ? t("invitedBy", { name: invite.name }) : t("invitedGeneric")}</h1>
            {code && invite && !invite.valid && <p className="muted">{t("invalidCode")}</p>}
            {invite?.valid && <div className="perk">{t("friendPerk", { pct: cfg.rules.friendPct })}</div>}
            <p className="muted">{t("joinPerks")}</p>
          </div>
          {had && <p className="have">{t("haveProfile", { name: had.user.name || had.user.code })}</p>}
          <input value={name} maxLength={32} onChange={(e) => setName(e.target.value)} placeholder={t("nickname")} onKeyDown={(e) => e.key === "Enter" && begin()} />
          <button className="btn primary lg block glow" onClick={begin} disabled={busy}>
            {busy && <Spinner />} {had ? t("newProfile") : t("start")} <ArrowRight size={18} />
          </button>
          {had && (
            <button className="btn ghost block" disabled={busy} onClick={() => resume(had, cfg, invite)}>
              {t("continueAs", { name: had.user.name || had.user.code })}
            </button>
          )}
        </section>
      )}

      {q && (
        <section className="question enter slide" key={q.id}>
          <div className="qhead">
            <button className="icon" onClick={() => setStep(qi === 0 ? "intro" : "q" + (qi - 1))} aria-label={t("back")} disabled={qi === 0 && !!profile}>
              <ArrowLeft size={20} />
            </button>
            <div className="dots">
              {questions.map((_, i) => (
                <i key={i} className={i <= qi ? "on" : ""} />
              ))}
            </div>
            <small>{t("stepOf", { i: qi + 1, n: questions.length })}</small>
          </div>
          <h2>{L(q)}</h2>
          <p className="muted">{t("tapOne")}</p>
          <div className={"choices" + (q.id.startsWith("q_artist") ? " ppl" : "") + (picking ? " picking" : "")}>
            {order[q.id].map((o, i) => (
              <button key={o.id} className={"choice " + (picks[q.id] === o.id ? "on" : "")} style={{ "--d": i }} onClick={() => answer(q, qi, o)}>
                <img src={o.img} alt="" />
                <span>{L(o)}</span>
                {picks[q.id] === o.id && (
                  <i className="tick">
                    <Check size={18} />
                  </i>
                )}
              </button>
            ))}
          </div>
        </section>
      )}

      {step === "reveal" && profile && (
        <section className="reveal enter" key="reveal">
          <Confetti />
          <h1>{t("revealTitle")}</h1>
          <div className="picks">
            {questions.map((qq) => {
              const o = qq.options.find((x) => x.id === picks[qq.id] || x.id === profile.answers?.[qq.id]);
              return o ? (
                <div key={qq.id} className="pick">
                  <img src={o.img} alt="" />
                  <span>{L(o)}</span>
                </div>
              ) : null;
            })}
          </div>

          <div className="ai-line card">
            {welcome ? (
              <>
                <p>{welcome.line}</p>
                <AiTag source={welcome.source} model={welcome.model} />
              </>
            ) : (
              <p className="muted shimmer">
                <Sparkles size={16} /> {t("aiThinking")}
              </p>
            )}
          </div>

          {rec && (
            <div className="rec card" style={{ backgroundImage: `linear-gradient(180deg,rgba(10,10,18,.2),rgba(10,10,18,.92)),url(${rec.img})` }}>
              <small>{t("recFor")}</small>
              <h3>
                {rec.festival} · {L(rec)}
              </h3>
              <div className="row gap">
                <b>{rec.price} lei</b>
                {rec.multiplier > 1 && <Badge tone="hot">{t("boostNow", { m: rec.multiplier })}</Badge>}
                {profile.discount.pct > 0 && <Badge tone="good">−{profile.discount.pct}%</Badge>}
              </div>
            </div>
          )}

          <div className="mycode card">
            <div>
              <small>{t("yourCode")}</small>
              <div className="code">{profile.user.code}</div>
              <p className="muted small">{t("youCanInvite")}</p>
            </div>
            <QR text={`${cfg.base}/j/${profile.user.code}`} size={96} />
          </div>

          {profile.track === "creator" ? (
            <button className="btn primary lg block" onClick={() => setCheckout(true)}>
              <Ticket size={18} /> {t("buyNow")}
            </button>
          ) : (
            <button className="btn primary lg block" onClick={() => navigate("/me")}>
              {t("myCrew")} <ArrowRight size={18} />
            </button>
          )}
          <button className="btn ghost block" onClick={() => navigate("/me?tab=post")}>
            <Camera size={18} /> {t("inviteFirst")}
          </button>
          <Checkout open={checkout} onClose={() => (setCheckout(false), profile?.track === "holder" && navigate("/me?tab=wallet"))} profile={profile} initial={{ festival_id: rec?.festival_id, slot_id: rec?.slot_id }} onDone={setProfile} />
        </section>
      )}
    </div>
  );
}
