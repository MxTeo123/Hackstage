import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  ListMusic,
  Map,
  Wallet as WalletIcon,
  Compass,
  Heart,
  X,
  Flame,
} from "lucide-react";
import { useCrew, useLang, Invite, Buy, Hub, Share, Post, Shop, Wallet, Journey, JourneyCard, Chibi, Ugc, Accounts, Terms, Avatar, topBoost, paidTickets, appLink, Coin, Offers, OffersStrip, OfferPop } from "./crew";
import "./style.css";
const params = new URLSearchParams(location.search);
const ref = (params.get("ref") || "").trim().slice(0, 24);
const startSlot = params.get("slot");
const adParams = {
  seg: params.get("seg") || undefined,
  utm_source: params.get("utm_source") || undefined,
  utm_campaign: params.get("utm_campaign") || undefined,
};
if (ref || startSlot) history.replaceState(null, "", location.pathname);
// Beach, Please! line-up cut-outs for the artist question
const FACE = {
  ken: "/ken-carson-2027.webp",
  uzi: "/lil-uzi-vert-2027.webp",
  yeat: "/yeat-2027.webp",
  trippie: "/trippie-redd-2027-v3.webp",
  swae: "/swae-lee-2027.webp",
  rava: "/Rava.webp",
  puya: "/Puya.webp",
  deliric: "/Deliric.webp",
  satra: "/satra_benz_v2.webp",
  ukboys: "/uk-boys.webp",
};
const optionImg = (q, o) => (q.id.startsWith("q_artist") ? FACE[o.id] : null);
const artists = [
    "Rava",
    "Puya",
    "Deliric",
    "Șatra B.E.N.Z.",
    "DJ Moon",
    "UK Boys",
    "Lil Uzi Vert",
    "Yeat",
    "Swae Lee",
    "Trippie Redd",
    "Ken Carson",
  ],
  pics = [
    "Rava",
    "Puya",
    "Deliric",
    "satra_benz_v2",
    "djmoon",
    "uk-boys",
    "lil-uzi-vert-2027",
    "yeat-2027",
    "swae-lee-2027",
    "trippie-redd-2027-v3",
    "ken-carson-2027",
  ];
function Options({ items, value, change }) {
  return (
    <div className="options">
      {items.map((s, i) => (
        <button
          key={s}
          className={value === i ? "on" : ""}
          onClick={() => change(i)}
        >
          {s}
        </button>
      ))}
    </div>
  );
}
function Timer() {
  let [t, set] = useState(Date.now());
  useEffect(() => {
    let id = setInterval(() => set(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  let n = Math.max(
    0,
    Math.floor((Date.parse("2027-07-07T00:00:00+03:00") - t) / 1000),
  );
  return (
    <div className="timer">
      {["Days", "Hrs", "Min", "Sec"].map((l, i) => (
        <div key={l}>
          <strong>
            {String(
              Math.floor(n / [86400, 3600, 60, 1][i]) % [9999, 24, 60, 60][i],
            ).padStart(2, "0")}
          </strong>
          {l}
        </div>
      ))}
    </div>
  );
}
function Lineup() {
  let [mode, M] = useState(0),
    [stage, S] = useState(0),
    [q, Q] = useState(""),
    [i, I] = useState(6),
    [likes, L] = useState(JSON.parse(localStorage.bpFav || "[]"));
  function like(j) {
    const list = likes.includes(j)
      ? likes.filter((x) => x !== j)
      : [...likes, j];
    localStorage.bpFav = JSON.stringify(list);
    L(list);
  }
  const stages = ["2027 · Confirmed", "Wishlist", "All"];
  return (
    <section>
      <Options
        items={["Line-up", "Find", "My line-up"]}
        value={mode}
        change={(x) => {
          M(x);
          S(x === 2 ? 2 : 0);
          Q("");
        }}
      />
      {mode !== 1 && (
        <>
          <input
            placeholder="⌕  SEARCH ARTISTS..."
            value={q}
            onChange={(e) => Q(e.target.value)}
          />
          <Options items={stages} value={stage} change={S} />
          <p>
            {stage === 0
              ? "7–11 iulie · Zilele și orele urmează să fie anunțate."
              : stage === 1
                ? "Propuneri demo pentru următorul val de artiști."
                : "♥ Salvează artiștii preferați."}
          </p>{" "}
        </>
      )}
      <div className={"grid " + (mode === 1 ? "find" : "")}>
        {artists.map(
          (a, j) =>
            (mode === 1
              ? i === j
              : (!mode || likes.includes(j)) &&
                (stage === 2 || (stage === 0 ? j >= 6 : j < 6)) &&
                a.toLowerCase().includes(q.toLowerCase())) && (
              <button key={a} className="artist" onClick={() => like(j)}>
                <img src={"/" + pics[j] + ".webp"} />
                <Heart fill={likes.includes(j) ? "lime" : "#0008"} />
                <b>
                  {a}
                  <small>
                    {j >= 6 ? "2027 · Confirmed" : "Wishlist · Demo"}
                  </small>
                </b>
              </button>
            ),
        )}
        <p className="empty">
          Niciun rezultat. Apasă ♡ în Line-up pentru a salva artiști.
        </p>
      </div>
      {mode === 1 && (
        <center>
          <button onClick={() => I((i + 1) % artists.length)}>✕ Skip</button>{" "}
          <button
            className="on"
            onClick={() => {
              if (!likes.includes(i)) like(i);
              I((i + 1) % artists.length);
            }}
          >
            ♥ Save
          </button>
        </center>
      )}
      <a className="src" href="https://beach-please.ro/line-up">
        Line-up oficial ↗ · 12 dec 2026
      </a>
    </section>
  );
}
function App() {
  const crew = useCrew();
  const i18n = useLang("ro");
  const { L, lang, setLang } = i18n;
  const ro = lang !== "en";
  let [tab, T] = useState(0),
    [page, P] = useState(ref ? "invite" : startSlot ? "tickets" : ""),
    [arg, A] = useState(startSlot),
    [zoom, Z] = useState(1),
    [filter, F] = useState(0),
    [item, J] = useState("");
  function go(x, a) {
    P(x);
    A(a ?? null);
    document.querySelector("aside")?.scrollTo(0, 0);
  }
  const me = crew.me,
    user = crew.user,
    fest = crew.fest("bp"),
    boost = topBoost(crew, "bp"),
    mine = paidTickets(me).filter((x) => x.festival_id === "bp"),
    coins = me?.balances?.available.total || 0,
    locked = me?.balances?.pending.total || 0,
    from = fest ? Math.min(...fest.slots.map((s) => s.price)) : 129,
    nb = crew.fest("nibiru");
  const kit = { crew, i18n, fid: "bp", go };
  const categories = ["All", "Stages", "Activations", "Food & Drink"],
    cards = [
      [
        "Mainstage",
        "public.jpg",
        ro
          ? "Scena principală · Golden Circle oferă acces în fața scenei."
          : "Main stage · Golden Circle gets you right in front.",
      ],
      [
        "Essence",
        "essence.jpg",
        ro ? "Seturi DJ · zonă din ediția 2026." : "DJ sets · area from the 2026 edition.",
      ],
      ["Crew", "basketball.jpg", ""],
      [
        "Food Court",
        "62.jpg",
        ro
          ? "Cupoanele din Crew Shop se încarcă pe brățară și se aplică la standuri."
          : "Crew Shop coupons load onto your wristband and apply at the stands.",
      ],
    ];
  return (
    <main>
      <OfferPop {...kit} hidden={page === "offers" || page === "invite"} />
      {tab === 0 && (
        <>
          <div className="ticker">
            ▼ SECURE YOUR TICKET NOW ▼{" "}
            {boost
              ? `${L(boost).toUpperCase()} · ${boost.multiplier}× CREW COINS ▼ `
              : ""}
            PAYMENT IN INSTALLMENTS AVAILABLE ▼
          </div>
          <header>
            <div className="meta">
              <span>
                🇷🇴 7 - 11 JULY 2027<small>NIBIRU, BLACK SEA COAST</small>
              </span>
              <span>
                THE WORLD’S LARGEST<small>HIP-HOP FESTIVAL</small>
              </span>
            </div>
            <img className="logo" src="/logo.webp" />
            <label>TIME LEFT UNTIL BEACH, PLEASE!</label>
            <Timer />
            <button
              className="ticket on"
              onClick={() => go(mine.length ? "wallet" : "tickets")}
            >
              {mine.length ? "MY TICKET" : `Tickets · ${from} lei+`}
            </button>
            <div>
              <button onClick={() => go("wallet")}>Check in</button>{" "}
              <button onClick={() => go("wallet")}>
                {mine.length ? "Wristband" : "Top up"}
              </button>
            </div>
          </header>
          <JourneyCard {...kit} />
          <OffersStrip {...kit} />
          {crew.err && (
            <p className="cr-msg bad center">
              {ro
                ? "Crew Engine nu răspunde. Pornește crew_engine (portul 4180)."
                : "Crew Engine isn't responding. Start crew_engine (port 4180)."}
            </p>
          )}
          {boost && (
            <button className="news boost" onClick={() => go("tickets", boost.id)}>
              <small>
                <Flame size={12} /> {ro ? "ACUM ARE NEVOIE DE CREW" : "NEEDS THE CREW NOW"}
              </small>
              {L(boost)} · {boost.multiplier}× Crew Coins
              <br />
              <span>
                {ro
                  ? `Fiecare prieten care ia bilet pe ${L(boost)} îți aduce ${boost.multiplier}× coins. Acum e ${boost.multiplier}× și se poate schimba.`
                  : `Every friend who buys ${L(boost)} earns you ${boost.multiplier}× coins. It's ${boost.multiplier}× now and may change.`}
              </span>
            </button>
          )}
          <center>
            <h2>Announcements</h2>
            <button
              className="photo"
              onClick={() => {
                T(1);
                window.scrollTo(0, 0);
              }}
            >
              {ro ? "5 artiști confirmați ↗" : "5 confirmed artists ↗"}
            </button>
            <div className="faces">
              {artists.slice(6).map((a, j) => (
                <button
                  key={a}
                  onClick={() => {
                    T(1);
                    window.scrollTo(0, 0);
                  }}
                >
                  <img src={"/" + pics[j + 6] + ".webp"} />
                  {a}
                </button>
              ))}
            </div>
            <button className="news" onClick={() => go("tickets")}>
              <small>5 DAYS / 07–11 JUL 2027</small>
              {ro ? "Bilete pe zile · " : "Day tickets · "}
              {ro ? "prețul în coins se schimbă după nevoile festivalului →" : "coin prices follow what the festival needs →"}
            </button>
            <a className="news" href={appLink("nibiru", crew.cfg)}>
              <small>15–18 JUL / NIBIRU ARENA</small>
              {ro
                ? "După Beach, Please! · Galaxia, Nebula X, Stardust. Bilet Nibiru și cu coins BP ↗"
                : "After Beach, Please! · Galaxia, Nebula X, Stardust. A Nibiru ticket with BP coins too ↗"}
              {nb && topBoost(crew, "nibiru") && (
                <small>
                  {L(topBoost(crew, "nibiru"))} · {topBoost(crew, "nibiru").multiplier}× coins
                </small>
              )}
            </a>
          </center>
        </>
      )}
      {tab === 1 && <Lineup />}
      {tab === 2 && (
        <div className="map">
          <img src="/map.jpg" style={{ width: zoom * 100 + "%" }} />
          <button onClick={() => Z(zoom === 1 ? 2 : 1)}>
            Map 2026 · demo {zoom === 1 ? "+" : "−"}
          </button>
        </div>
      )}
      {tab === 3 && (
        <section>
          <article className="langbar">
            BEACH, PLEASE!
            <button onClick={() => setLang(ro ? "en" : "ro")}>
              {ro ? "🇬🇧 EN" : "🇷🇴 RO"}
            </button>
          </article>
          <Wallet {...kit} />
        </section>
      )}
      {tab === 4 && (
        <section>
          <h1>Discover</h1>
          <Options items={categories} value={filter} change={F} />
          {categories.slice(1).map(
            (s, i) =>
              (!filter || filter === i + 1) && (
                <div key={s}>
                  <h2>{s}</h2>
                  <div className="grid">
                    {cards
                      .filter((_, k) => [0, 0, 1, 2][k] === i)
                      .map(([name, img, desc]) => (
                        <button
                          key={name}
                          className="tile"
                          onClick={() => {
                            J([name, desc]);
                            go(desc ? "detail" : "crew");
                          }}
                        >
                          <img src={"/" + img} />
                          {name}
                        </button>
                      ))}
                  </div>
                </div>
              ),
          )}
        </section>
      )}
      <nav>
        {[House, ListMusic, Map, WalletIcon, Compass].map((Icon, i) => (
          <button
            key={i}
            className={tab === i ? "active" : ""}
            onClick={() => {
              T(i);
              window.scrollTo(0, 0);
            }}
          >
            <Icon />
            <small>{["Home", "Line-up", "Map", "Wallet", "Discover"][i]}</small>
          </button>
        ))}
      </nav>
      {page && (
        <aside key={page}>
          <div className="top">
            <label>HACKSTAGE / CREW</label>
            <span>
              {user && page !== "crew" && page !== "invite" && (
                <button className="pill av" onClick={() => go("crew")}>
                  <Avatar src={user.avatar} name={user.name || user.code} size={24} /> <Coin /> {coins}
                </button>
              )}
              <button className="pill" onClick={() => setLang(ro ? "en" : "ro")}>
                {ro ? "EN" : "RO"}
              </button>
              <button aria-label="Close" onClick={() => go("")}>
                <X />
              </button>
            </span>
          </div>
          {page === "invite" && (
            <Invite {...kit} code={ref} params={adParams} optionImg={optionImg} />
          )}
          {page === "tickets" && <Buy {...kit} slotId={arg} />}
          {page === "journey" && <Journey {...kit} optionImg={optionImg} />}
          {page === "chibi" && <Chibi {...kit} />}
          {page === "ugc" && <Ugc {...kit} />}
          {page === "accounts" && <Accounts {...kit} />}
          {page === "terms" && <Terms crew={crew} i18n={i18n} open />}
          {page === "crew" && <Hub {...kit} />}
          {page === "offers" && <Offers {...kit} />}
          {page === "share" && <Share {...kit} />}
          {page === "post" && <Post {...kit} />}
          {page === "shop" && <Shop {...kit} />}
          {page === "wallet" && <Wallet {...kit} />}
          {page === "detail" && (
            <>
              <h1>{item[0]}</h1>
              <p>{item[1]}</p>
              <button className="on" onClick={() => go("shop")}>
                Crew Shop
              </button>
            </>
          )}
        </aside>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")).render(<App />);
