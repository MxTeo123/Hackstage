// The Crew Engine pitch as a web page (/deck). 1920×1080 canvas scaled to the window.
// Keys: → / Space / PageDown next · ← / PageUp back · Home / End · L language · F full screen · N notes · R room/demo (live slide)
// URL: /deck?lang=en#13 opens slide 13 in English. Slides may call next() to move on by themselves (the ad slide does). ?goals=5,15,30,50,80 sets the live rewards bar.
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { SLIDES, Dots } from "./slides.jsx";
import { T, NOTES } from "./text.js";
import "./deck.css";

const W = 1920;
const H = 1080;
const N = SLIDES.length;
const clamp = (i) => Math.max(0, Math.min(N - 1, i));
const fromHash = () => clamp((parseInt(location.hash.slice(1), 10) || 1) - 1);
function firstLang() {
  const q = new URLSearchParams(location.search).get("lang");
  if (q === "en" || q === "ro") return q;
  return localStorage.getItem("deck_lang") === "en" ? "en" : "ro";
}

function useScale() {
  const [s, setS] = useState(1);
  useLayoutEffect(() => {
    const fit = () => setS(Math.min(innerWidth / W, innerHeight / H));
    fit();
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  }, []);
  return s;
}

function Deck() {
  const [i, setI] = useState(fromHash);
  const [out, setOut] = useState(null); // the slide that is leaving: { i, dir }
  const [dir, setDir] = useState(1);
  const [lang, setLang] = useState(firstLang);
  const [notes, setNotes] = useState(false);
  const [ui, setUi] = useState(true);
  const scale = useScale();
  const cur = useRef(i);
  const hideT = useRef(null);

  const go = useCallback((n) => {
    n = clamp(n);
    const from = cur.current;
    if (n === from) return;
    const d = n > from ? 1 : -1;
    cur.current = n;
    setDir(d);
    setOut({ i: from, dir: d, key: Math.random() });
    setI(n);
    history.replaceState(null, "", "#" + (n + 1));
  }, []);
  useEffect(() => {
    if (!out) return;
    const t = setTimeout(() => setOut(null), 900);
    return () => clearTimeout(t);
  }, [out]);
  useEffect(() => {
    localStorage.setItem("deck_lang", lang);
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => {
    const onHash = () => fromHash() !== cur.current && go(fromHash());
    addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  }, [go]);

  // keyboard, presenter clickers (PageUp/PageDown), swipe
  useEffect(() => {
    const k = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.("input, textarea")) return;
      const c = cur.current;
      if (["ArrowRight", "PageDown", " ", "Enter"].includes(e.key)) (e.preventDefault(), go(c + 1));
      else if (["ArrowLeft", "PageUp", "Backspace"].includes(e.key)) (e.preventDefault(), go(c - 1));
      else if (e.key === "Home") go(0);
      else if (e.key === "End") go(N - 1);
      else if (e.key === "l" || e.key === "L") setLang((l) => (l === "ro" ? "en" : "ro"));
      else if (e.key === "n" || e.key === "N") setNotes((x) => !x);
      else if (e.key === "f" || e.key === "F") full();
    };
    let x0 = null;
    const ts = (e) => (x0 = e.touches[0].clientX);
    const te = (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 50) go(cur.current + (dx < 0 ? 1 : -1));
      x0 = null;
    };
    addEventListener("keydown", k);
    addEventListener("touchstart", ts, { passive: true });
    addEventListener("touchend", te);
    return () => {
      removeEventListener("keydown", k);
      removeEventListener("touchstart", ts);
      removeEventListener("touchend", te);
    };
  }, [go]);

  // the controls show while the mouse moves and fade after 2.5 s
  const wake = useCallback(() => {
    setUi(true);
    clearTimeout(hideT.current);
    hideT.current = setTimeout(() => setUi(false), 2500);
  }, []);
  useEffect(() => {
    wake();
    addEventListener("mousemove", wake);
    return () => removeEventListener("mousemove", wake);
  }, [wake]);

  // preload every slide's pictures so the transitions never wait for the network
  useEffect(() => {
    const imgs = ["sad", "revolut", "friends", "ticket", "choice", "ana-post", "vlad-buy", "ana-gift", "bp-logo", "nibiru-logo", "hero", "ugc", "swap-ugc", "tpl-gate", "swap-gate", "tpl-sunrise", "swap-sunrise", "memphis-hero", "mswap-gate", "mswap-ugc", "mswap-sunrise"];
    imgs.forEach((n) => (new Image().src = `/deck/${n}.webp`));
    ["chibi", "memphis"].forEach((n) => (new Image().src = `/deck/finale-${n}-poster.webp?v=4`));
  }, []);

  const L = T[lang];
  const view = (k, cls, extra = {}) => {
    const s = SLIDES[k];
    const C = s.C;
    return (
      <section key={cls + k + (extra.key || "")} className={"dk-slide s-" + s.id + " " + cls} style={{ "--dir": extra.dir ?? dir }} aria-hidden={cls === "out"}>
        {s.dots !== false && <Dots n={s.id === "intro" ? 40 : s.id === "title" ? 30 : 22} seed={k + 2} />}
        <C T={L[s.t]} all={L} lang={lang} active={cls === "on"} dir={extra.dir ?? dir} next={cls === "on" ? () => go(k + 1) : undefined} />
      </section>
    );
  };
  return (
    <div className={"dk" + (ui ? " ui" : "")}>
      <div className="dk-stage" style={{ width: W, height: H, transform: `translate(-50%, -50%) scale(${scale})` }}>
        {out && out.i !== i && view(out.i, "out", { key: out.key, dir: out.dir })}
        {view(i, "on")}
      </div>
      <nav className="dk-nav" aria-label="slides">
        <button onClick={() => go(i - 1)} disabled={i === 0} aria-label={L.nav.prev}>
          ‹
        </button>
        <span>
          {i + 1} / {N}
        </span>
        <button onClick={() => go(i + 1)} disabled={i === N - 1} aria-label={L.nav.next}>
          ›
        </button>
        <button className="txt" onClick={() => setLang(lang === "ro" ? "en" : "ro")} title="L">
          {L.nav.lang}
        </button>
        <button className="txt" onClick={() => setNotes(!notes)} title="N">
          {L.nav.notes}
        </button>
        <button onClick={full} aria-label={L.nav.full} title="F">
          ⛶
        </button>
      </nav>
      <div className="dk-progress" style={{ width: ((i + 1) / N) * 100 + "%" }} />
      {notes && (
        <aside className="dk-notes">
          <b>
            {i + 1}. {SLIDES[i].id}
          </b>
          <p>{NOTES[lang][i]}</p>
          <small>{L.nav.help}</small>
        </aside>
      )}
    </div>
  );
}
function full() {
  if (document.fullscreenElement) document.exitFullscreen?.();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}

createRoot(document.getElementById("deck")).render(<Deck />);
