import React, { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import { Flame, Sparkles, Check, Minus, Plus, Ticket, Download, Share2, Bot, Cpu } from "lucide-react";
import { useI18n, errText } from "../i18n.jsx";
import { api } from "../api.js";
import { fmt, pct } from "../lib.js";
import { Badge, Coin, Modal, Seg, Spinner, useToast } from "../components/ui.jsx";
import { Meter } from "../components/charts.jsx";

// ---------- dynamic rewards banner ----------
export function BoostBanner({ festivals, compact }) {
  const { t, L } = useI18n();
  const boosts = festivals
    .flatMap((f) => f.slots.filter((s) => s.multiplier > 1).map((s) => ({ ...s, festival: f.name, fid: f.id })))
    .sort((a, b) => b.multiplier - a.multiplier);
  if (!boosts.length) return null;
  const ai = boosts.some((b) => b.source === "ai");
  return (
    <section className={"boost " + (compact ? "compact" : "")}>
      <div className="boost-h">
        <Flame size={18} />
        <b>{t("boostBanner")}</b>
        <Badge tone={ai ? "ai" : ""} icon={ai ? <Bot size={13} /> : <Cpu size={13} />}>
          {ai ? t("srcAi") : t("srcRules")}
        </Badge>
      </div>
      {!compact && <p>{t("boostBannerTxt")}</p>}
      <div className="boost-list">
        {boosts.slice(0, compact ? 3 : 6).map((b) => (
          <div key={b.fid + b.id} className={"boost-chip " + b.fid} title={L(b, "reason") || ""}>
            <b>{b.multiplier}×</b>
            <span>
              {b.festival} · {L(b)}
            </span>
          </div>
        ))}
      </div>
      <small>{t("boostChange")}</small>
    </section>
  );
}

// ---------- checkout ----------
export function Checkout({ open, onClose, profile, initial, onDone }) {
  const { t, L, lang } = useI18n();
  const toast = useToast();
  const [cfg, setCfg] = useState(null);
  const [fid, setFid] = useState(initial?.festival_id || "bp");
  const [sid, setSid] = useState(initial?.slot_id || null);
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  useEffect(() => {
    if (!open) return;
    setDone(null);
    setQty(1);
    setFid(initial?.festival_id || "bp");
    setSid(initial?.slot_id || null);
    api("/config").then(setCfg);
  }, [open]);
  const f = cfg?.festivals.find((x) => x.id === fid);
  const slot = f?.slots.find((s) => s.id === sid) || null;
  const d = profile?.discount || { pct: 0 };
  const sub = slot ? slot.price * qty : 0;
  const disc = Math.round((sub * d.pct) / 100);
  const pay = async () => {
    setBusy(true);
    try {
      const r = await api("/checkout", { method: "POST", body: { festival_id: fid, slot_id: sid, qty } });
      setDone(r.order);
      onDone?.(r.profile);
    } catch (e) {
      toast(errText(t, e), "bad");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose}>
      {done ? (
        <div className="paid">
          <div className="paid-ic">
            <Check size={34} />
          </div>
          <h2>{t("paidOk")}</h2>
          <p className="big">
            {done.festival} · {lang === "en" ? done.slot_en : done.slot_ro} × {done.qty}
          </p>
          <p>
            {t("total")}: <b>{fmt(done.total, lang)} lei</b> {done.discount ? <span className="muted">(−{fmt(done.discount, lang)} lei)</span> : null}
          </p>
          <div className="wb-mini">
            <span className="nfc" /> {t("wristbandReady", { id: done.wristband })}
          </div>
          {done.award && (
            <div className="award">
              <Coin n={"+" + done.award.coins} /> {t("inviterGets", { name: done.award.referrer, c: done.award.coins })}
              {done.award.multiplier > 1 && <Badge tone="hot">{done.award.multiplier}× boost</Badge>}
            </div>
          )}
          <button className="btn primary block" onClick={onClose}>
            {t("continue")}
          </button>
        </div>
      ) : (
        <div className="checkout">
          <h2>
            <Ticket size={22} /> {t("checkoutTitle")}
          </h2>
          <p className="muted small">{t("demoPay")}</p>
          {!cfg ? (
            <Spinner />
          ) : (
            <>
              <Seg value={fid} onChange={(v) => (setFid(v), setSid(null))} options={cfg.festivals.map((x) => ({ value: x.id, label: x.name }))} />
              <div className="slots">
                {f.slots.map((s) => (
                  <button key={s.id} className={"slot " + (sid === s.id ? "on" : "") + (s.left <= 0 ? " off" : "")} disabled={s.left <= 0} onClick={() => setSid(s.id)}>
                    <img src={s.img} alt="" />
                    <div className="slot-b">
                      <div className="slot-t">
                        <b>{L(s)}</b>
                        {s.multiplier > 1 && <Badge tone="hot">{s.multiplier}×</Badge>}
                      </div>
                      <Meter value={s.fill} color={fid === "bp" ? "#4fb52b" : "#a463f2"} track={fid === "bp" ? "rgba(79,181,43,.18)" : "rgba(164,99,242,.18)"} />
                      <div className="slot-m">
                        <span>{s.left > 0 ? t("left", { n: fmt(s.left, lang) }) : t("soldOut")}</span>
                        <b>{s.price} lei</b>
                      </div>
                      {s.multiplier > 1 && profile?.referrer && <small className="hot">{t("multFriend", { m: s.multiplier })}</small>}
                    </div>
                  </button>
                ))}
              </div>
              {slot && (
                <div className="summary">
                  <div className="row">
                    <span>{t("qty")}</span>
                    <div className="stepper">
                      <button onClick={() => setQty(Math.max(1, qty - 1))} aria-label="-">
                        <Minus size={16} />
                      </button>
                      <b>{qty}</b>
                      <button onClick={() => setQty(Math.min(4, qty + 1))} aria-label="+">
                        <Plus size={16} />
                      </button>
                    </div>
                  </div>
                  <div className="row">
                    <span>{t("subtotal")}</span>
                    <span>{fmt(sub, lang)} lei</span>
                  </div>
                  {d.pct > 0 && (
                    <div className="row good">
                      <span>{d.kind === "friend" ? t("discFriend", { name: profile.referrer?.name, pct: d.pct }) : t("discTier", { pct: d.pct })}</span>
                      <span>−{fmt(disc, lang)} lei</span>
                    </div>
                  )}
                  <div className="row total">
                    <span>{t("total")}</span>
                    <b>{fmt(sub - disc, lang)} lei</b>
                  </div>
                  <button className="btn primary block lg" disabled={busy} onClick={pay}>
                    {busy && <Spinner />} {t("payNow", { t: fmt(sub - disc, lang) })}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

// ---------- 9:16 story card with QR, drawn on canvas ----------
function loadImg(src) {
  return new Promise((res) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => res(null);
    i.src = src;
  });
}
function wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let cur = "";
  for (const w of words) {
    const tryL = cur ? cur + " " + w : w;
    if (ctx.measureText(tryL).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = tryL;
  }
  if (cur) lines.push(cur);
  return lines;
}
export function StoryCard({ festival, code, link, hook, lang }) {
  const { t } = useI18n();
  const ref = useRef(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let dead = false;
    (async () => {
      const c = ref.current;
      if (!c || !festival) return;
      const ctx = c.getContext("2d");
      const W = 1080, H = 1920;
      await document.fonts?.load?.("800 80px Montserrat").catch(() => {});
      const [bg, logo, qr] = await Promise.all([loadImg(festival.hero), loadImg(festival.logo), QRCode.toDataURL(link, { margin: 1, width: 560, color: { dark: "#0a0a12", light: "#ffffff" } }).then(loadImg)]);
      if (dead) return;
      ctx.fillStyle = "#0a0a12";
      ctx.fillRect(0, 0, W, H);
      if (bg) {
        const s = Math.max(W / bg.width, H / bg.height);
        ctx.drawImage(bg, (W - bg.width * s) / 2, (H - bg.height * s) / 2, bg.width * s, bg.height * s);
      }
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "rgba(10,10,18,.35)");
      g.addColorStop(0.45, "rgba(10,10,18,.55)");
      g.addColorStop(1, "rgba(10,10,18,.95)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      if (logo) {
        const lh = festival.id === "bp" ? 260 : 90;
        const lw = (logo.width / logo.height) * lh;
        if (festival.id === "nibiru") ctx.filter = "invert(1)";
        ctx.drawImage(logo, (W - lw) / 2, 140, lw, lh);
        ctx.filter = "none";
      }
      ctx.textAlign = "center";
      ctx.fillStyle = festival.id === "bp" ? "#b6ff3b" : "#d6a8ff";
      ctx.font = "800 46px Montserrat, system-ui, sans-serif";
      ctx.fillText((lang === "en" ? "JOIN MY CREW" : "INTRĂ ÎN CREW-UL MEU").toUpperCase(), W / 2, 560);
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 92px Montserrat, system-ui, sans-serif";
      wrap(ctx, hook || (lang === "en" ? "See you at the festival" : "Ne vedem la festival"), 900)
        .slice(0, 3)
        .forEach((l, i) => ctx.fillText(l, W / 2, 690 + i * 104));
      const qs = 520, qx = (W - qs) / 2, qy = 1010;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.roundRect(qx - 30, qy - 30, qs + 60, qs + 170, 44);
      ctx.fill();
      if (qr) ctx.drawImage(qr, qx, qy, qs, qs);
      ctx.fillStyle = "#0a0a12";
      ctx.font = "900 72px Montserrat, system-ui, sans-serif";
      ctx.fillText(code, W / 2, qy + qs + 100);
      ctx.fillStyle = "#ffffff";
      ctx.font = "600 36px Montserrat, system-ui, sans-serif";
      ctx.fillText(link.replace(/^https?:\/\//, ""), W / 2, 1810);
      ctx.fillStyle = "rgba(255,255,255,.75)";
      ctx.font = "600 32px Montserrat, system-ui, sans-serif";
      ctx.fillText(`${festival.tag} · ${lang === "en" ? "#ad" : "#reclamă"}`, W / 2, 1862);
      setReady(true);
    })();
    return () => (dead = true);
  }, [festival?.id, code, link, hook, lang]);
  const blob = () => new Promise((r) => ref.current.toBlob(r, "image/png"));
  const download = async () => {
    const b = await blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b);
    a.download = `crew-${code}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const share = async () => {
    const file = new File([await blob()], `crew-${code}.png`, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) navigator.share({ files: [file], text: link }).catch(() => {});
    else download();
  };
  return (
    <div className="storycard">
      <canvas ref={ref} width={1080} height={1920} />
      <div className="row gap">
        <button className="btn sm" disabled={!ready} onClick={download}>
          <Download size={16} /> {t("download")}
        </button>
        <button className="btn sm ghost" disabled={!ready} onClick={share}>
          <Share2 size={16} /> {t("share")}
        </button>
      </div>
    </div>
  );
}

export function AiTag({ source, model }) {
  return source === "openai" ? (
    <Badge tone="ai" icon={<Sparkles size={12} />}>
      AI · {model?.replace(/-20\d\d-\d\d-\d\d$/, "")}
    </Badge>
  ) : (
    <Badge icon={<Cpu size={12} />}>rules</Badge>
  );
}
