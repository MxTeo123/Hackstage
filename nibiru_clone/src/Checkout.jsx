import catalog from "../catalog.json";
import React, { useState } from "react";
import { ChevronLeft } from "lucide-react";
import { useBuy } from "./crew";
const money = (v) => v.toFixed(2) + " RON";
// slot set → the pass is sold through the Crew Engine (crew discount, boosts, coins for the inviter);
// otherwise the local demo checkout (Berăria, Promenade) is used.
export default function Checkout({ item, close, buy, crew, i18n, slot, onCrew }) {
  const [id, name, date, price] = item;
  const engine = !!slot;
  const en = i18n.lang !== "ro";
  const b = useBuy(crew, i18n, "nibiru");
  const s = engine ? crew.fest("nibiru")?.slots.find((x) => x.id === slot) : null;
  const unit = s?.price ?? price;
  const max = engine ? 4 : 8;
  const [qty, setQty] = useState(1),
    [code, setCode] = useState(""),
    [promo, setPromo] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const sub = unit * qty;
  const total = engine ? sub - Math.round((sub * b.disc.pct) / 100) : sub * (promo?.length ? 0.9 : 1),
    fees = Math.round(total * 8) / 100;
  const working = busy || b.busy;
  async function pay() {
    if (engine) {
      const o = await b.pay(slot, qty);
      if (o) onCrew(o);
      return;
    }
    setBusy(true);
    try {
      await buy({ event: id, qty, promo: promo || "" });
    } catch (e) {
      setError(
        e.response?.status === 401
          ? "Session expired. Reload the page."
          : "Connection interrupted. Try again.",
      );
      setBusy(false);
    }
  }
  return (
    <>
      <div className="orderhead">
        <button onClick={close} aria-label="Back">
          <ChevronLeft size={19} />
        </button>
        <h2>Your order</h2>
      </div>
      <div className="summary">
        <details open>
          <summary>
            Order summary <span>DETAILS ⌃</span>
          </summary>
          <article>
            <b className="right">{money(sub)}</b>
            <small>
              {date} ·{" "}
              {id >= 101 ? "Berăria Nibiru" : id === 17 ? "Promenade" : "Arena"}
            </small>
            <p>{catalog.lineups[id]}</p>
            <b>
              {name.toUpperCase()} · {id === 17 ? "Any-Day" : "General Access"}
            </b>
            <small>{money(unit)}</small>
            {s && (
              <small className="crewline">
                {Math.round(s.fill * 100)}% {en ? "sold" : "vândut"}
                {s.multiplier > 1 &&
                  (en
                    ? ` · Crew boost ${s.multiplier}×: whoever invited you earns ${s.multiplier} coins`
                    : ` · Boost crew ${s.multiplier}×: cine te-a invitat primește ${s.multiplier} coins`)}
              </small>
            )}
            <div className="counter">
              <button
                disabled={working || qty === 1}
                onClick={() => setQty(qty - 1)}
              >
                −
              </button>
              <b>{qty}</b>
              <button
                disabled={working || qty === max}
                onClick={() => setQty(qty + 1)}
              >
                +
              </button>
              <button disabled={working} onClick={close}>
                Remove item
              </button>
            </div>
          </article>
          <article>
            {engine && b.disc.pct > 0 && (
              <p>
                {en ? "Crew discount" : "Reducere crew"} −{b.disc.pct}% <span>−{money(sub - total)}</span>
              </p>
            )}
            <p>
              Subtotal <span>{money(total - fees)}</span>
            </p>
            <p>
              Ticketing service charges <span>{money(fees)}</span>
            </p>
            <div className="sum">
              Total <span>{money(total)}</span>
            </div>
          </article>
        </details>
        {engine ? (
          b.discLine ? (
            <small className="crewline">✓ {b.discLine}</small>
          ) : b.first ? (
            <>
              <label htmlFor="promo">{en ? "Crew code" : "Cod crew"}</label>
              <div className="promo">
                <input
                  disabled={working}
                  id="promo"
                  placeholder={en ? "Friend's code, e.g. HACK" : "Codul unui prieten, ex. HACK"}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
                <button disabled={working || !code.trim()} onClick={() => b.applyCode(code)}>
                  Apply code
                </button>
              </div>
              <small>
                {en
                  ? `A friend's code gives you ${crew.cfg?.rules?.friendPct ?? 5}% off your first pass.`
                  : `Codul unui prieten îți dă −${crew.cfg?.rules?.friendPct ?? 5}% la primul bilet.`}
              </small>
            </>
          ) : (
            <small>{en ? "The crew discount only applies to your first pass." : "Reducerea crew se aplică doar la primul bilet."}</small>
          )
        ) : (
          <>
            <label htmlFor="promo">Promo code</label>
            <div className="promo">
              <input
                disabled={busy}
                id="promo"
                placeholder="Enter code"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  setPromo(null);
                }}
              />
              <button
                disabled={busy}
                onClick={() =>
                  setPromo(code.trim().toUpperCase() === "CREW10" ? "CREW10" : "")
                }
              >
                Apply code
              </button>
            </div>
            <small>
              {promo === null
                ? ""
                : promo
                  ? "10% discount applied"
                  : "Invalid code. Try CREW10."}
            </small>
          </>
        )}
      </div>
      <h4>CONTACT DETAILS</h4>
      <label>
        Email *<input readOnly value="guest@example.com" />
      </label>
      <div className="names">
        <label>
          First name *<input readOnly value={crew.user?.name || "Alex"} />
        </label>
        <label>
          Last name *<input readOnly value="Demo" />
        </label>
      </div>
      <label>
        Phone *<input readOnly value="+40 ••• ••• •••" />
      </label>
      <footer>
        {(error || (engine && b.msg)) && (
          <p role={b.msg?.ok ? "status" : "alert"} className={b.msg?.ok ? "okmsg" : ""}>
            {error || b.msg.text}
          </p>
        )}
        <button disabled={working || (engine && !s)} className="primary" onClick={pay}>
          {working ? "Processing…" : "Pay " + money(total) + " →"}
        </button>
        <small>HackStage demo · No money will be charged{engine ? " · Crew Engine" : ""}</small>
      </footer>
    </>
  );
}
