import React, { useState } from "react";
import { ArrowRight, Ticket, Camera, Sparkles, Zap, MonitorPlay, Settings2 } from "lucide-react";
import { useI18n, errText } from "../i18n.jsx";
import { api } from "../api.js";
import { navigate, useData } from "../lib.js";
import { TopBar, Spinner, useToast } from "../components/ui.jsx";
import { BoostBanner } from "./parts.jsx";

export default function Home() {
  const { t, lang } = useI18n();
  const toast = useToast();
  const me = useData(() => api("/me"), { live: false });
  const cfg = useData(() => api("/config"), { types: ["purchase", "market", "rewards", "reset"] });
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const has = me.data?.user;

  const start = async () => {
    if (has) return navigate("/me");
    setBusy(true);
    try {
      await api("/start", { method: "POST", body: { name, lang } });
      navigate("/me");
    } catch (e) {
      toast(errText(t, e), "bad");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page home">
      <TopBar>
        <a className="toplink" href="/stage" onClick={(e) => (e.preventDefault(), navigate("/stage"))}>
          <MonitorPlay size={16} /> {t("stage")}
        </a>
        <a className="toplink" href="/admin" onClick={(e) => (e.preventDefault(), navigate("/admin"))}>
          <Settings2 size={16} /> {t("admin")}
        </a>
      </TopBar>

      <section className="hero">
        <div className="hero-img">
          <img src="/img/bp/crowd.jpg" alt="" />
          <img src="/img/nibiru/5.jpg" alt="" />
        </div>
        <div className="hero-txt">
          <div className="brands">
            <img src="/img/bp/logo.webp" alt="Beach, Please!" height="54" />
            <span>×</span>
            <img src="/img/nibiru/logo.svg" alt="Nibiru" height="22" className="nibiru-logo" />
          </div>
          <h1>{t("homeTitle")}</h1>
          <p>{t("homeLead")}</p>
          <div className="start">
            {!has && <input value={name} maxLength={32} onChange={(e) => setName(e.target.value)} placeholder={t("nickname")} onKeyDown={(e) => e.key === "Enter" && start()} />}
            <button className="btn primary lg" onClick={start} disabled={busy}>
              {busy ? <Spinner /> : null} {has ? t("myCrew") : t("start")} <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </section>

      {cfg.data && <BoostBanner festivals={cfg.data.festivals} />}

      <section className="two">
        <div className="card track creator">
          <Camera size={22} />
          <h3>{t("homeNoTicket")}</h3>
          <p>{t("homeNoTicketTxt")}</p>
          <div className="tierchips">
            <span>1 → 5%</span>
            <span>2 → 7%</span>
            <span>3 → 10%</span>
          </div>
        </div>
        <div className="card track holder">
          <Ticket size={22} />
          <h3>{t("homeTicket")}</h3>
          <p>{t("homeTicketTxt")}</p>
          <div className="tierchips">
            <span>Merch</span>
            <span>Food · NFC</span>
            <span>Fast Lane</span>
          </div>
        </div>
      </section>

      <section className="how card">
        <h3>
          <Sparkles size={18} /> {t("howTitle")}
        </h3>
        <ol>
          <li>{t("how1")}</li>
          <li>{t("how2")}</li>
          <li>{t("how3")}</li>
          <li>{t("how4")}</li>
        </ol>
      </section>
      <footer className="foot">
        <Zap size={14} /> HackStage 2026 · demo: {lang === "ro" ? "plăți simulate, date fictive" : "simulated payments, mock data"}
      </footer>
    </div>
  );
}
