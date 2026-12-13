import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  Ticket,
  MapPin,
  CalendarDays,
  UserRound,
  Bell,
  Search,
  ShoppingCart,
  X,
} from "lucide-react";
import { getSession, purchase } from "./api";
import Checkout from "./Checkout";
import { useCrew, useLang, Invite, Hub, Share, Post, Shop, Wallet, Bought, Journey, JourneyCard, Chibi, Ugc, Accounts, Terms, Avatar, topBoost, paidTickets, cimg, appLink, Coin, Offers, OffersStrip, OfferPop } from "./crew";
import catalog from "../catalog.json";
import "./style.css";

const { events, artists, locations, captions, shows, lineups } = catalog;
const all = [...events, ...shows, ...locations, ...artists];
const find = (id) => all.find((e) => e[0] === id);
const tabs = ["Home", "Tickets", "Locations", "Calendar", "Profile"];
// Nibiru Arena festivals sold through the Crew Engine (event id -> crew slot id)
const SLOT = { 19: "galaxia", 24: "nebula", 22: "rock", 23: "kpop", 20: "stardust", 21: "retro" };
const EVENT_OF = Object.fromEntries(Object.entries(SLOT).map(([e, s]) => [s, Number(e)]));
const CrewCtx = createContext(null);
const params = new URLSearchParams(location.search);
const ref = (params.get("ref") || "").trim().slice(0, 24);
const startSlot = EVENT_OF[params.get("slot")] ? params.get("slot") : null;
const adParams = {
  seg: params.get("seg") || undefined,
  utm_source: params.get("utm_source") || undefined,
  utm_campaign: params.get("utm_campaign") || undefined,
};
if (ref || startSlot) history.replaceState(null, "", location.pathname);
function Photo({ id, priority = false }) {
  return (
    <img
      loading={priority ? "eager" : "lazy"}
      src={"/media/" + id + (id >= 101 ? ".webp" : ".jpg")}
      alt=""
    />
  );
}
function Card({ item, open, priority }) {
  const [id, n, d, p] = item;
  const crew = useContext(CrewCtx);
  const s = SLOT[id] && crew?.fest("nibiru")?.slots.find((x) => x.id === SLOT[id]);
  return (
    <button className="card" onClick={() => open(item)}>
      {s?.multiplier > 1 && <i className="cr-chip hot boostchip">Crew {s.multiplier}×</i>}
      <Photo id={id} priority={priority} />
      <section>
        <b>{n}</b>
        <small>{d}</small>
        <em>
          {id === 17
            ? "Nibiru Promenade"
            : id >= 101
              ? "Berăria Nibiru"
              : "Nibiru Arena"}
        </em>
        {lineups[id] && <small>{lineups[id]}</small>}
        <strong>from {p} RON →</strong>
      </section>
    </button>
  );
}
function Tiles({ list, open }) {
  return (
    <div className="grid">
      {list.map((item) => (
        <button key={item[0]} className="tile" onClick={() => open(item)}>
          <Photo id={item[0]} />
          <b>{item[1]}</b>
          <small>{captions[item[0]] || "Summer 2026"}</small>
        </button>
      ))}
    </div>
  );
}
function Calendar({ open }) {
  const crew = useContext(CrewCtx);
  const weeks = [
    [1, "12 July – 18 July", 19, 15, 18],
    [2, "19 July – 25 July", 24, 22, 25],
    [3, "26 July – 1 August", 22, 31, 32],
    [4, "2 August – 8 August", 23, 6, 8],
    [5, "9 August – 15 August", 20, 13, 15],
    [7, "23 August – 29 August", 21, 27, 29],
  ];
  return (
    <>
      <h1>Calendar 2027</h1>
      <h3>24 June – 4 July · Berăria Nibiru</h3>
      <div className="row">
        {shows.map((e) => (
          <Card key={e[0]} item={e} open={open} />
        ))}
      </div>
      <a className="summer" href={appLink("bp", crew?.cfg)}>
        7 – 11 July · Beach, Please! ↗
      </a>
      {weeks.map(([w, range, id, start, end]) => (
        <React.Fragment key={w}>
          <h3>
            Week {w} <span>({range})</span>
          </h3>
          <div className="row week">
            {Array.from({ length: end - start + 1 }, (_, i) => {
              const d = new Date(2027, w <= 3 ? 6 : 7, start + i);
              return (
                <div key={i} className="day">
                  <div className="date">
                    <b>{d.toLocaleDateString("en-GB", { weekday: "long" })}</b>
                    {d.toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "long",
                    })}
                  </div>
                  <div className="grid">
                    <Card item={find(id)} open={open} />
                    <Card item={locations[0]} open={open} />
                  </div>
                </div>
              );
            })}
          </div>
        </React.Fragment>
      ))}
    </>
  );
}
function Home({ open, go, show, me }) {
  const crew = useContext(CrewCtx);
  const en = crew.lang !== "ro";
  const u = crew.user;
  const boost = topBoost(crew, "nibiru");
  const bpBoost = topBoost(crew, "bp");
  const [filter, set] = useState(0);
  const list = [
    events,
    shows,
    [locations[0]],
    events.slice(2).concat(events.slice(0, 2)),
  ][filter];
  return (
    <>
      <button className="summer" onClick={() => open(locations[0])}>
        <small>COSTINEȘTI　 /　 24 JUN – 05 SEP 2027</small>
        <b>Promenada Nibiru</b>Any-Day · 15 RON　 →
      </button>
      <JourneyCard {...crew.kit} />
      <OffersStrip {...crew.kit} />
      {crew.err && (
        <p className="cr-msg bad">{en ? "Crew Engine isn't responding (port 4180)." : "Crew Engine nu răspunde (portul 4180)."}</p>
      )}
      {crew.me?.referrer && !paidTickets(crew.me).length && (
        <strong>
          {crew.me.referrer.name} {en ? "invited you" : "te-a invitat"} · −{crew.me.discount.pct}% {en ? "off your first pass" : "la primul bilet"}
        </strong>
      )}
      <h2>
        Nibiru Events<button onClick={() => go(3)}>See all →</button>
      </h2>
      <div className="row filters">
        {["Featured", "Berăria", "Promenade", "Arena"].map((n, i) => (
          <button
            key={n}
            className={filter === i ? "active" : ""}
            onClick={() => set(i)}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="row" key={filter}>
        {list.map((e, i) => (
          <Card key={e[0]} item={e} priority={i < 2} open={open} />
        ))}
      </div>
      <h2>
        Berăria · Opening nights
        <button onClick={() => go(3)}>All 8 shows →</button>
      </h2>
      <div className="row">
        {shows.map((e) => (
          <Card key={e[0]} item={e} open={open} />
        ))}
      </div>
      <h2>On stage in 2027</h2>
      {events
        .filter((e) => lineups[e[0]])
        .map((e) => (
          <button key={e[0]} className="bill" onClick={() => open(e)}>
            <small>
              {e[1]} · {e[2]} →
            </small>
            {lineups[e[0]]}
          </button>
        ))}
      <h2>
        Summer 2026
        <button onClick={() => show("artists")}>See all artists →</button>
      </h2>
      <div className="row artists">
        {artists.map((a) => (
          <button key={a[0]} onClick={() => open(a)}>
            <Photo id={a[0]} />
            {a[1]}
          </button>
        ))}
      </div>
      <a className="summer bp" href={appLink("bp", crew.cfg)}>
        <small>7 – 11 JUL 2027 · BEACH, PLEASE!</small>
        <b>{en ? "Spend your coins at Beach, Please!" : "Cheltui coins la Beach, Please!"}</b>
        {en ? "Same crew account, coins work at both festivals" : "Același cont crew, coins merg la ambele festivaluri"}
        {bpBoost && ` · ${crew.L(bpBoost)} ${bpBoost.multiplier}×`} ↗
      </a>
      <h2>
        Nibiru Locations<button onClick={() => go(2)}>See all →</button>
      </h2>
      <Tiles list={locations} open={open} />
      <a className="source" href="https://nibiru.net/">
        Nibiru.net ↗ · 12 Dec 2026
      </a>
    </>
  );
}
function Sheet({ children, close, checkout }) {
  const dialog = useRef();
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      onCancel={close}
      className={checkout ? "checkout" : ""}
    >
      <button className="close" aria-label="Close" onClick={close}>
        <X size={19} />
      </button>
      {children}
    </dialog>
  );
}
function App() {
  const crew = useCrew();
  const i18n = useLang("en");
  const en = i18n.lang !== "ro";
  const [page, setPage] = useState(0),
    [me, setMe] = useState(null),
    [sheet, show] = useState(ref ? "invite" : startSlot ? "checkout" : ""),
    [item, setItem] = useState(startSlot ? find(EVENT_OF[startSlot]) : null),
    [order, setOrder] = useState(null),
    [query, setQuery] = useState(""),
    [light, setLight] = useState(localStorage.theme === "light"),
    [offline, setOffline] = useState(false);
  const version = useRef(0);
  const crewTickets = paidTickets(crew.me);
  const ownsSlot = (id) =>
    SLOT[id] && crewTickets.some((t) => t.festival_id === "nibiru" && t.slot_id === SLOT[id]);
  const paid = !!me?.orders.length || crewTickets.length > 0;
  useEffect(() => {
    document.documentElement.classList.toggle("light", light);
    localStorage.theme = light ? "light" : "dark";
  }, [light]);
  useEffect(() => {
    let stopped = false,
      timer,
      delay = 1500;
    async function sync() {
      const v = version.current;
      if (!document.hidden)
        try {
          const data = await getSession();
          if (!stopped && v === version.current) {
            setMe(data);
            setOffline(false);
            delay = 2500;
          }
        } catch {
          setOffline(true);
          delay = Math.min(15000, delay * 2);
        }
      if (!stopped) timer = setTimeout(sync, delay + Math.random() * 500);
    }
    sync();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, []);
  function go(i) {
    show("");
    setPage(i);
    scrollTo(0, 0);
  }
  function open(e) {
    setItem(e);
    show(
      me.orders.some((o) => o.event === e[0]) || ownsSlot(e[0])
        ? "pass"
        : e[3]
          ? "checkout"
          : "detail",
    );
  }
  // navigation requested by the shared crew kit
  function kitGo(p, slot) {
    if (p === "tickets") {
      const ev = slot && find(EVENT_OF[slot]);
      if (ev) {
        setItem(ev);
        show("checkout");
      } else go(0);
      return;
    }
    show(p);
  }
  async function buy(order) {
    const data = await purchase({ ...order, ref: "" });
    version.current++;
    setMe(data);
    go(1);
  }
  if (!me)
    return (
      <main>
        <h2>{offline ? "Reconnecting…" : "Nibiru"}</h2>
      </main>
    );
  const kit = { crew, i18n, fid: "nibiru", go: kitGo };
  const b = crew.me?.balances;
  const wallet = (
    <article className="crewwallet">
      <small>CREW WALLET · {crew.user ? crew.user.code : "DEMO"}</small>
      <h2>
        <Coin /> {b?.available.total || 0} Crew Coins
      </h2>
      {b && (
        <p>
          Beach, Please! {b.available.bp} · Nibiru {b.available.nibiru}
          {b.pending.total ? ` · ${b.pending.total} ${en ? "locked" : "blocate"} 🔒` : ""}
        </p>
      )}
      <div className="crewbtns">
        <button className="primary" onClick={() => show("crew")}>
          {crew.me?.track === "holder" || paid
            ? en
              ? "Bring your crew"
              : "Adu-ți gașca"
            : en
              ? "Invite friends, even without a ticket"
              : "Invită prieteni, chiar fără bilet"}
        </button>
        <button className="result" onClick={() => show("shop")}>
          Crew Shop →
        </button>
        <button className="result" onClick={() => show("wallet")}>
          {en ? "Wristband & tickets →" : "Brățară & bilete →"}
        </button>
      </div>
    </article>
  );
  const close = () => show("");
  return (
    <CrewCtx.Provider value={{ ...crew, lang: i18n.lang, L: i18n.L, kit }}>
      <main>
        <OfferPop {...kit} hidden={sheet === "offers" || sheet === "invite"} />
        {offline && <div className="notice">Reconnecting…</div>}
        {page !== 3 && (
          <header>
            <div className="logo" />
            <button
              className="search"
              onClick={() => {
                setQuery("");
                show("search");
              }}
            >
              <Search className="icon" />
              Search artists, events
            </button>
            {light && (
              <button aria-label="Cart" onClick={() => go(1)}>
                <ShoppingCart className="icon" />
              </button>
            )}
            <button
              aria-label="Notifications"
              onClick={() => show("notifications")}
            >
              <Bell className="icon" />
            </button>
            <button aria-label="Account" onClick={() => go(4)}>
              <UserRound className="icon" />
            </button>
          </header>
        )}
        <aside>HACKSTAGE DEMO</aside>
        {page === 0 && <Home {...{ open, go, show, me }} />}
        {page === 1 && (
          <>
            <h2>My tickets</h2>
            {!paid && <p>No tickets yet</p>}
            {crewTickets.map((t) => (
              <article key={t.id} className="pass crew">
                {t.festival_id === "nibiru" ? <Photo id={EVENT_OF[t.slot_id]} /> : <img src={cimg(t.img)} alt="" />}
                <div>
                  <b>{t.festival_id === "nibiru" ? find(EVENT_OF[t.slot_id])[1] : t.festival}</b>
                  <p>{en ? t.slot_en : t.slot_ro}</p>
                  <strong>
                    {t.qty} × Crew pass ·{" "}
                    {t.source === "reward" ? (en ? "paid with coins" : "plătit cu coins") : t.total.toFixed(2) + " RON"}
                    {t.discount_pct > 0 && t.source !== "reward" ? ` · −${t.discount_pct}%` : ""}
                  </strong>
                </div>
              </article>
            ))}
            {me.orders.map(({ event, qty, total }) => (
              <article key={event} className="pass">
                <Photo id={event} />
                <div>
                  <b>{find(event)[1]}</b>
                  <p>{find(event)[2]}</p>
                  <strong>
                    {qty} × Demo pass · {(total / 100).toFixed(2)} RON
                  </strong>
                </div>
              </article>
            ))}
            {wallet}
          </>
        )}
        {page === 2 && (
          <>
            <h2>Nibiru Locations</h2>
            <Tiles list={locations} open={open} />
          </>
        )}
        {page === 3 && <Calendar open={open} />}
        {page === 4 && (
          <>
            <h2>My profile</h2>
            {crew.user ? (
              <button className="profilehead" onClick={() => show("chibi")}>
                <Avatar src={crew.user.avatar} name={crew.user.name || crew.user.code} size={72} working={["queued", "working"].includes(crew.me.avatar_job?.status)} />
                <span>
                  <b>{crew.user.name || "HackStage guest"}</b>
                  <small>
                    {crew.user.code} · {crew.me.track === "holder" ? "Next Step" : "Creator"}
                    {crew.user.is_demo ? " · demo" : ""}
                  </small>
                  <em>{crew.user.avatar ? (en ? "Change your chibi →" : "Schimbă chibi-ul →") : en ? "Make your 3D chibi →" : "Fă-ți chibi-ul 3D →"}</em>
                </span>
              </button>
            ) : (
              <JourneyCard {...kit} />
            )}
            {wallet}
            <button className="result" onClick={() => show("post")}>
              {en ? "Post with your code (UGC, story, reel) →" : "Postează cu codul tău (UGC, story, reel) →"}
            </button>
            <button className="result" onClick={() => show("accounts")}>
              {en ? "Accounts on this phone · demo accounts →" : "Conturi pe acest telefon · conturi demo →"}
            </button>
            <button className="result" onClick={() => show("terms")}>
              {en ? "Terms for the AI chibi" : "Termeni pentru chibi-ul AI"}
            </button>
            <button className="result" onClick={() => i18n.setLang(en ? "ro" : "en")}>
              {en ? "Limba: Română" : "Language: English"}
            </button>
            <button className="result" onClick={() => setLight(!light)}>
              {light ? "Dark" : "Light"} mode
            </button>
          </>
        )}
      </main>
      <nav>
        {[House, Ticket, MapPin, CalendarDays, UserRound].map((Icon, i) => (
          <button
            key={i}
            aria-label={tabs[i]}
            className={page === i ? "active" : ""}
            onClick={() => go(i)}
          >
            <Icon className="icon" />
            {page === i && tabs[i]}
          </button>
        ))}
      </nav>
      {sheet && (
        <Sheet key={sheet} close={close} checkout={sheet === "checkout"}>
          {sheet === "checkout" && (
            <Checkout
              {...{ item, close, buy, crew, i18n }}
              slot={SLOT[item[0]] || null}
              onCrew={(o) => {
                setOrder(o);
                go(1);
                show("bought");
              }}
            />
          )}
          {sheet === "bought" && order && <Bought {...kit} order={order} />}
          {sheet === "invite" && <Invite {...kit} code={ref} params={adParams} />}
          {sheet === "crew" && <Hub {...kit} />}
          {sheet === "offers" && <Offers {...kit} />}
          {sheet === "journey" && <Journey {...kit} />}
          {sheet === "chibi" && <Chibi {...kit} />}
          {sheet === "ugc" && <Ugc {...kit} />}
          {sheet === "accounts" && <Accounts {...kit} />}
          {sheet === "terms" && <Terms crew={crew} i18n={i18n} open />}
          {sheet === "share" && <Share {...kit} />}
          {sheet === "post" && <Post {...kit} />}
          {sheet === "shop" && <Shop {...kit} />}
          {sheet === "wallet" && <Wallet {...kit} />}
          {sheet === "artists" && <Tiles list={artists} open={open} />}
          {sheet === "search" && (
            <>
              <h2>Search</h2>
              <input
                autoFocus
                placeholder="Search artists, events"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {all
                .filter((e) =>
                  (e[1] + " " + (lineups[e[0]] || ""))
                    .toLowerCase()
                    .includes(query.toLowerCase()),
                )
                .map((e) => (
                  <button className="result" key={e[0]} onClick={() => open(e)}>
                    {e[1]} {e[2]} →
                  </button>
                ))}
            </>
          )}
          {sheet === "notifications" && (
            <>
              <h2>Notifications</h2>
              {topBoost(crew, "nibiru") && (
                <p className="hotnote">
                  {i18n.L(topBoost(crew, "nibiru"))} · {topBoost(crew, "nibiru").multiplier}× Crew Coins{" "}
                  {en ? "for every friend who buys it. May change." : "pentru fiecare prieten care îl ia. Se poate schimba."}
                </p>
              )}
              {(crew.me?.friends || []).slice(0, 4).map((f, i) => (
                <p key={i}>
                  {f.name}{" "}
                  {f.status === "purchased"
                    ? `${en ? "bought a pass" : "și-a luat bilet"} · +${f.coins} coins`
                    : en
                      ? "joined your crew"
                      : "a intrat în crew-ul tău"}
                </p>
              ))}
              <p>24 Jun · BDLP opens Berăria Nibiru</p>
              <p>15–18 Jul · Becky G and Lucenzo at Galaxia</p>
              <p>31 Jul – 1 Aug · Europe at Rock Days</p>
            </>
          )}
          {(sheet === "pass" || sheet === "detail") && (
            <>
              <h2>{item[1]}</h2>
              <img
                className="cover"
                src={"/media/" + item[0] + (item[0] >= 101 ? ".webp" : ".jpg")}
              />
              <p>
                {sheet === "pass"
                  ? "Already in My tickets"
                  : captions[item[0]] || "Summer 2026 highlights"}
              </p>
              <button
                className="primary"
                onClick={() => (sheet === "pass" ? show("crew") : go(3))}
              >
                {sheet === "pass" ? "Bring your crew" : "Explore events"}
              </button>
            </>
          )}
        </Sheet>
      )}
    </CrewCtx.Provider>
  );
}
createRoot(document.getElementById("root")).render(<App />);
