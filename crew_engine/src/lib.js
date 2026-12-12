import { useCallback, useEffect, useRef, useState } from "react";

export function navigate(to, replace = false) {
  if (replace) history.replaceState(null, "", to);
  else history.pushState(null, "", to);
  window.dispatchEvent(new Event("popstate"));
  window.scrollTo(0, 0);
}
export function useRoute() {
  const [loc, setLoc] = useState(() => ({ path: location.pathname, search: location.search }));
  useEffect(() => {
    const on = () => setLoc({ path: location.pathname, search: location.search });
    window.addEventListener("popstate", on);
    return () => window.removeEventListener("popstate", on);
  }, []);
  return loc;
}

// Server-sent events: one shared EventSource, many listeners.
// Hidden tabs close their stream (browsers allow ~6 connections per host over HTTP/1.1) and resync when visible.
let es = null;
let retry = null;
let dropped = false; // the stream broke: whatever happened meanwhile was missed, so listeners resync when it is back
const subs = new Set();
const broadcast = (e) => subs.forEach((f) => f(e));
function closeES() {
  clearTimeout(retry);
  if (es) es.close();
  es = null;
}
function ensureES() {
  if (es || document.visibilityState === "hidden" || !subs.size) return;
  es = new EventSource("/api/stream");
  es.onmessage = (m) => {
    let e;
    try {
      e = JSON.parse(m.data);
    } catch {
      return;
    }
    if (e.type === "hello" && dropped) {
      dropped = false;
      broadcast({ type: "resync" });
    }
    broadcast(e);
  };
  es.onerror = () => {
    dropped = true;
    closeES();
    retry = setTimeout(ensureES, 2500);
  };
}
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") closeES();
    else {
      ensureES();
      broadcast({ type: "resync" });
    }
  });
  window.addEventListener("pagehide", closeES);
  window.addEventListener("pageshow", () => ensureES());
}
export function useLive(onEvent, deps = []) {
  const ref = useRef(onEvent);
  ref.current = onEvent;
  useEffect(() => {
    const f = (e) => ref.current(e);
    subs.add(f);
    ensureES();
    return () => subs.delete(f);
  }, deps);
}

// load data + refresh on live events. `key` re-runs the loader when it changes.
// Live refresh is throttled, not debounced: the first event after a quiet spell reloads in ~80 ms, and a steady stream of
// events (a full room scanning at once) still reloads every `gap` ms instead of waiting for the stream to stop.
// One request at a time; an answer that arrives after a newer request was started is dropped.
export function useData(loader, { live = true, types = null, interval = 0, key = "", gap = 250 } = {}) {
  const [state, set] = useState({ data: null, error: null, loading: true });
  const fn = useRef(loader);
  fn.current = loader;
  const st = useRef(null);
  if (!st.current) {
    const s = { busy: false, dirty: false, timer: null, seq: 0, last: 0, alive: true, gap, waiters: [] };
    // resolves once data requested now is on screen (a caller that awaits reload() after a change sees that change)
    s.load = async () => {
      if (s.busy) {
        s.dirty = true;
        return new Promise((r) => s.waiters.push(r));
      }
      s.busy = true;
      s.dirty = false;
      const done = s.waiters;
      s.waiters = [];
      const my = ++s.seq;
      try {
        const data = await fn.current();
        if (s.alive && my === s.seq) set({ data, error: null, loading: false });
      } catch (error) {
        if (s.alive && my === s.seq) set((x) => ({ ...x, error, loading: false }));
      } finally {
        s.busy = false;
        s.last = Date.now();
        done.forEach((r) => r());
        if (s.dirty) s.soon();
      }
    };
    s.soon = () => {
      if (s.timer) return;
      if (!s.alive) return s.waiters.splice(0).forEach((r) => r());
      s.timer = setTimeout(() => {
        s.timer = null;
        s.load();
      }, Math.max(80, s.gap - (Date.now() - s.last)));
    };
    st.current = s;
  }
  st.current.gap = gap;
  const load = st.current.load;
  useEffect(() => {
    const s = st.current;
    s.seq++; // an answer for the previous key is stale
    load();
    if (interval) {
      const id = setInterval(load, interval);
      return () => clearInterval(id);
    }
  }, [interval, key]);
  useLive((e) => {
    if (!live || e.type === "hello") return;
    if (types && e.type !== "resync" && !types.includes(e.type)) return;
    st.current.soon();
  });
  useEffect(() => {
    const s = st.current;
    s.alive = true;
    return () => {
      s.alive = false;
      clearTimeout(s.timer);
      s.timer = null;
      s.waiters.splice(0).forEach((r) => r());
    };
  }, []);
  return { ...state, reload: load, setData: (d) => set((s) => ({ ...s, data: typeof d === "function" ? d(s.data) : d })) };
}

export const fmt = (n, lang = "ro") => new Intl.NumberFormat(lang === "ro" ? "ro-RO" : "en-GB").format(Math.round(n || 0));
export const compact = (n, lang = "ro") => new Intl.NumberFormat(lang === "ro" ? "ro-RO" : "en-GB", { notation: "compact", maximumFractionDigits: 1 }).format(n || 0);
export const pct = (x, d = 0) => (x * 100).toFixed(d) + "%";
export function dur(ms, t) {
  if (ms <= 0) return "0" + t("hours");
  const d = Math.floor(ms / 86400000);
  const h = Math.floor((ms % 86400000) / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return d ? `${d}d ${h}${t("hours")}` : h ? `${h}${t("hours")} ${m}m` : `${m}m`;
}
export function ago(ts, now, lang) {
  const s = Math.max(0, Math.round((now - ts) / 1000));
  const r = new Intl.RelativeTimeFormat(lang, { numeric: "auto", style: "short" });
  if (s < 60) return r.format(-s, "second");
  if (s < 3600) return r.format(-Math.round(s / 60), "minute");
  if (s < 86400) return r.format(-Math.round(s / 3600), "hour");
  return r.format(-Math.round(s / 86400), "day");
}
export function useNow(ms = 1000) {
  const [n, set] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => set(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return n;
}
export const FEST_COLOR = { bp: "#4fb52b", nibiru: "#a463f2" };
export const SERIES = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23"];
