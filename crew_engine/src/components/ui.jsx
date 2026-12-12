import React, { createContext, useContext, useEffect, useState } from "react";
import QRCode from "qrcode";
import { X, Check, Copy, Share2 } from "lucide-react";
import { useI18n } from "../i18n.jsx";
import { navigate } from "../lib.js";

export function Logo({ size = 28 }) {
  return (
    <a className="logo" href="/" onClick={(e) => (e.preventDefault(), navigate("/"))}>
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
        <defs>
          <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#b6ff3b" />
            <stop offset="1" stopColor="#c77dff" />
          </linearGradient>
        </defs>
        <path d="M44 20a16 16 0 1 0 0 24" fill="none" stroke="url(#lg)" strokeWidth="8" strokeLinecap="round" />
        <circle cx="46" cy="32" r="5" fill="#ffcc33" />
      </svg>
      <span>
        CREW<b>ENGINE</b>
      </span>
    </a>
  );
}

export function LangToggle() {
  const { t, toggle } = useI18n();
  return (
    <button className="lang" onClick={toggle} aria-label="Language">
      {t("lang")}
    </button>
  );
}

export function TopBar({ children }) {
  return (
    <header className="topbar">
      <Logo />
      <div className="topbar-r">
        {children}
        <LangToggle />
      </div>
    </header>
  );
}

export function QR({ text, size = 220, dark = "#0a0a12", light = "#ffffff", className = "" }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    if (!text) return;
    QRCode.toDataURL(text, { margin: 1, width: size * 2, errorCorrectionLevel: "M", color: { dark, light } }).then(setSrc);
  }, [text, size, dark, light]);
  return src ? <img className={"qr " + className} src={src} width={size} height={size} alt="QR" /> : <div className="qr" style={{ width: size, height: size }} />;
}

export const Coin = ({ n, size = "md" }) => (
  <span className={"coin coin-" + size}>
    <i />
    {n}
  </span>
);

export const Badge = ({ children, tone = "", icon }) => (
  <span className={"badge " + tone}>
    {icon}
    {children}
  </span>
);

export function Modal({ open, onClose, children, wide }) {
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = "";
    };
  }, [open]);
  if (!open) return null;
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={"modal " + (wide ? "wide" : "")}>
        <button className="modal-x" onClick={onClose} aria-label="Close">
          <X size={20} />
        </button>
        {children}
      </div>
    </div>
  );
}

const ToastCtx = createContext(() => {});
export function ToastProvider({ children }) {
  const [items, set] = useState([]);
  const push = (msg, tone = "") => {
    const id = Math.random();
    set((x) => [...x, { id, msg, tone }]);
    setTimeout(() => set((x) => x.filter((i) => i.id !== id)), 3800);
  };
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts">
        {items.map((i) => (
          <div key={i.id} className={"toast " + i.tone}>
            {i.msg}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

export function CopyBtn({ text, label }) {
  const { t } = useI18n();
  const [ok, setOk] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setOk(true);
    setTimeout(() => setOk(false), 1500);
  };
  return (
    <button className="btn ghost sm" onClick={copy}>
      {ok ? <Check size={16} /> : <Copy size={16} />} {ok ? t("copied") : label || t("copy")}
    </button>
  );
}

export function ShareBtn({ title, text, url }) {
  const { t } = useI18n();
  if (!navigator.share) return <CopyBtn text={`${text} ${url}`} label={t("share")} />;
  return (
    <button className="btn sm" onClick={() => navigator.share({ title, text, url }).catch(() => {})}>
      <Share2 size={16} /> {t("share")}
    </button>
  );
}

export function Seg({ value, onChange, options, small }) {
  return (
    <div className={"seg " + (small ? "sm" : "")} role="tablist">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} className={value === o.value ? "on" : ""} onClick={() => onChange(o.value)}>
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Spinner({ size = 18 }) {
  return <span className="spin" style={{ width: size, height: size }} />;
}

export function Progress({ value, max, tone = "" }) {
  return (
    <div className={"progress " + tone} role="progressbar" aria-valuenow={value} aria-valuemax={max}>
      <i style={{ width: Math.min(100, (value / Math.max(1, max)) * 100) + "%" }} />
    </div>
  );
}

export function FestDot({ id }) {
  return <i className={"fdot " + id} />;
}
