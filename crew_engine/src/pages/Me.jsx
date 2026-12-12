import React, { useEffect, useMemo, useState } from "react";
import { Users, Camera, ShoppingBag, Wallet, Lock, Unlock, Check, Ticket, Sparkles, AtSign as Instagram, Music2, Link2, Send, Gift, ChevronRight, LogOut, ShieldCheck, X, Clock } from "lucide-react";
import { useI18n, errText } from "../i18n.jsx";
import { api } from "../api.js";
import { navigate, useData, useNow, dur, fmt, ago } from "../lib.js";
import { TopBar, QR, Coin, Badge, Modal, Seg, Spinner, CopyBtn, ShareBtn, Progress, useToast } from "../components/ui.jsx";
import { BoostBanner, Checkout, StoryCard, AiTag } from "./parts.jsx";

export default function Me() {
  const { t, lang } = useI18n();
  const [tab, setTab] = useState(() => new URLSearchParams(location.search).get("tab") || "crew");
  const me = useData(() => api("/me"));
  const cfg = useData(() => api("/config"), { types: ["purchase", "market", "rewards", "reset", "clock", "questions"] });
  const [checkout, setCheckout] = useState(false);
  const [skew, setSkew] = useState(0);
  useEffect(() => {
    if (me.data?.now) setSkew(me.data.now - Date.now());
  }, [me.data?.now]);
  useEffect(() => {
    history.replaceState(null, "", "/me" + (tab === "crew" ? "" : "?tab=" + tab));
  }, [tab]);

  if (me.loading || cfg.loading)
    return (
      <div className="page center">
        <Spinner size={32} />
      </div>
    );
  if (!me.data?.user) {
    navigate("/", true);
    return null;
  }
  const p = me.data;
  const c = cfg.data;
  const link = `${c.base}/j/${p.user.code}`;
  const ctx = { p, c, link, skew, reload: me.reload, setProfile: me.setData, openCheckout: () => setCheckout(true), setTab };
  return (
    <div className="page me">
      <TopBar />
      <section className="me-head">
        {p.user.avatar && <img className="me-av" src={p.user.avatar} alt="" />}
        <div>
          <h1>{t("hi", { name: p.user.name || p.user.code })}</h1>
          <Badge tone={p.track === "holder" ? "holder" : "creator"} icon={p.track === "holder" ? <Ticket size={13} /> : <Camera size={13} />}>
            {p.track === "holder" ? t("trackHolder") : t("trackCreator")}
          </Badge>
        </div>
        <div className="me-coins" onClick={() => setTab("shop")}>
          <Coin n={p.balances.available.total} size="lg" />
          {p.balances.pending.total > 0 && (
            <small>
              <Lock size={12} /> {p.balances.pending.total} {t("pending").toLowerCase()}
            </small>
          )}
        </div>
      </section>

      {tab === "crew" && <CrewTab {...ctx} />}
      {tab === "post" && <PostTab {...ctx} />}
      {tab === "shop" && <ShopTab {...ctx} />}
      {tab === "wallet" && <WalletTab {...ctx} />}

      <nav className="bottomnav">
        {[
          ["crew", Users, t("tabCrew")],
          ["post", Camera, t("tabPost")],
          ["shop", ShoppingBag, t("tabShop")],
          ["wallet", Wallet, t("tabWallet")],
        ].map(([id, Icon, label]) => (
          <button key={id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>
            <Icon size={20} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
      <Checkout open={checkout} onClose={() => setCheckout(false)} profile={p} initial={{ festival_id: p.recommendation?.festival_id, slot_id: p.recommendation?.slot_id }} onDone={(np) => me.setData(np)} />
    </div>
  );
}

function useServerNow(skew) {
  const n = useNow(1000);
  return n + skew;
}

// ---------------- CREW ----------------
function CrewTab({ p, c, link, skew, openCheckout, setTab }) {
  const { t, L, lang } = useI18n();
  const now = useServerNow(skew);
  const live = p.posts.filter((x) => x.status === "live").sort((a, b) => a.unlock_at - b.unlock_at)[0];
  const sharePct = c.rules.friendPct;
  return (
    <>
      <section className="card codecard">
        <div className="codecard-l">
          <small>{t("shareCode")}</small>
          <div className="code">{p.user.code}</div>
          <div className="link">{link.replace(/^https?:\/\//, "")}</div>
          <div className="row gap">
            <ShareBtn title="Crew" text={t("shareText", { code: p.user.code, pct: sharePct })} url={link} />
            <CopyBtn text={link} />
          </div>
        </div>
        <QR text={link} size={132} />
      </section>

      <BoostBanner festivals={c.festivals} compact />

      <section className="card coins">
        <div className="coins-row">
          <div>
            <small>{t("available")}</small>
            <Coin n={p.balances.available.total} size="lg" />
            <div className="split">
              <span>
                <i className="fdot bp" /> BP {p.balances.available.bp}
              </span>
              <span>
                <i className="fdot nibiru" /> Nibiru {p.balances.available.nibiru}
              </span>
            </div>
          </div>
          <div className={"locked " + (p.balances.pending.total ? "" : "zero")}>
            <small>
              <Lock size={12} /> {t("pending")}
            </small>
            <Coin n={p.balances.pending.total} />
            {p.balances.pending.total > 0 && (
              <p className="small">
                {live ? (
                  <>
                    <Clock size={12} /> {t("unlockIn", { t: dur(live.unlock_at - now, t) })}
                  </>
                ) : (
                  <a onClick={() => setTab("post")}>{t("pendingNoPost")}</a>
                )}
              </p>
            )}
          </div>
        </div>
      </section>

      {p.track === "creator" ? (
        <section className="card tiers">
          <div className="card-h">
            <h3>{t("tiersTitle")}</h3>
            <Badge tone={p.creator.unlocked ? "good" : ""} icon={p.creator.unlocked ? <Unlock size={13} /> : <Lock size={13} />}>
              {p.creator.unlocked ? t("tierUnlocked") : t("tierLocked")}
            </Badge>
          </div>
          <small className="muted">{t("tiersSub")}</small>
          <div className="ladder">
            {p.creator.tiers.map((tier) => (
              <div key={tier.n} className={"rung " + (p.creator.n >= tier.n ? "hit" : "")}>
                <b>{tier.pct}%</b>
                <span>{t("friendsN", { n: tier.n })}</span>
              </div>
            ))}
          </div>
          <Progress value={p.creator.n} max={3} />
          <button className="btn primary block" onClick={openCheckout}>
            <Ticket size={18} /> {t("buyTicket")} {p.discount.pct ? `· −${p.discount.pct}%` : ""}
          </button>
        </section>
      ) : (
        <section className="card tiers">
          <div className="card-h">
            <h3>{t("nextTitle")}</h3>
            <Badge tone="holder">{t("friendsN", { n: p.nextstep.n })}</Badge>
          </div>
          <small className="muted">{t("nextSub")}</small>
          <div className="perks">
            {p.nextstep.perks.map((k) => (
              <div key={k.id} className={"perk-row " + (k.reached ? "hit" : "")}>
                <i>{k.reached ? <Check size={14} /> : k.n}</i>
                <span>{L(k)}</span>
              </div>
            ))}
          </div>
          <button className="btn block" onClick={openCheckout}>
            <Ticket size={18} /> {t("buyTicket")}
          </button>
        </section>
      )}

      <section className="card friends">
        <h3>{t("friendsTitle")}</h3>
        {!p.friends.length && <p className="muted">{t("friendsEmpty")}</p>}
        {p.friends.map((f, i) => (
          <div key={i} className="friend">
            <div className="avatar">{f.avatar ? <img src={f.avatar} alt="" /> : (f.name || "?").slice(0, 1)}</div>
            <div className="friend-b">
              <b>{f.name}</b>
              <div className="steps">
                <span className="on">{t("stJoined")}</span>
                <span className={f.answered ? "on" : ""}>{t("stAnswered")}</span>
                <span className={f.status === "purchased" ? "on" : f.status === "refunded" ? "bad" : ""}>{f.status === "refunded" ? t("stRefunded") : t("stBought")}</span>
              </div>
            </div>
            {f.status === "purchased" && (
              <div className="friend-r">
                <Coin n={"+" + f.coins} />
                {f.multiplier > 1 && <small className="hot">{f.multiplier}×</small>}
              </div>
            )}
          </div>
        ))}
      </section>

      <section className="card how">
        <h3>
          <Sparkles size={16} /> {t("howTitle")}
        </h3>
        <ol>
          <li>{t("how1")}</li>
          <li>{t("how2")}</li>
          <li>{t("how3")}</li>
          <li>{t("how4")}</li>
        </ol>
      </section>
    </>
  );
}

// ---------------- POST ----------------
function PostTab({ p, c, link, skew, setProfile }) {
  const { t, L, lang } = useI18n();
  const toast = useToast();
  const now = useServerNow(skew);
  const [platform, setPlatform] = useState(p.user.social_platform || "instagram");
  const [handle, setHandle] = useState(p.user.social_handle || "");
  const [editing, setEditing] = useState(!p.user.social_handle);
  const [fid, setFid] = useState(p.recommendation?.festival_id || "bp");
  const [kind, setKind] = useState("story");
  const [ai, setAi] = useState(null);
  const [caption, setCaption] = useState("");
  const [gen, setGen] = useState(false);
  const [url, setUrl] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);
  const festival = c.festivals.find((f) => f.id === fid);

  const connect = async () => {
    try {
      setProfile(await api("/social/link", { method: "POST", body: { platform, handle } }));
      setEditing(false);
    } catch (e) {
      toast(errText(t, e), "bad");
    }
  };
  const write = async () => {
    setGen(true);
    try {
      const r = await api("/ai/caption", { method: "POST", body: { festival_id: fid, kind, lang } });
      setAi(r);
      setCaption(r.caption);
    } catch (e) {
      toast(errText(t, e), "bad");
    } finally {
      setGen(false);
    }
  };
  const submit = async () => {
    setSending(true);
    setResult(null);
    try {
      const r = await api("/posts", { method: "POST", body: { platform, kind, url, caption, festival_id: fid } });
      setResult(r.post);
      setProfile(r.profile);
      if (r.post.status === "live") setUrl("");
    } catch (e) {
      toast(errText(t, e), "bad");
    } finally {
      setSending(false);
    }
  };
  const P = platform === "tiktok" ? Music2 : Instagram;
  return (
    <>
      <section className="card">
        <h2>{t("postTitle")}</h2>
        <p className="muted">{t("postLead", { d: c.rules.holdDays })}</p>
      </section>

      <section className={"card stepcard " + (p.user.social_handle ? "done" : "")}>
        <div className="step-h">
          <i>1</i>
          <h3>{t("step1")}</h3>
          {p.user.social_handle && <Check size={18} className="okc" />}
        </div>
        {!editing && p.user.social_handle ? (
          <div className="row between">
            <span>
              <P size={16} /> {t("connected", { h: p.user.social_handle })}
            </span>
            <button className="btn ghost sm" onClick={() => setEditing(true)}>
              {lang === "ro" ? "Schimbă" : "Change"}
            </button>
          </div>
        ) : (
          <>
            <Seg value={platform} onChange={setPlatform} options={[{ value: "instagram", label: "Instagram", icon: <Instagram size={15} /> }, { value: "tiktok", label: "TikTok", icon: <Music2 size={15} /> }]} small />
            <div className="row gap">
              <input value={handle} onChange={(e) => setHandle(e.target.value)} placeholder={"@" + t("handle").toLowerCase()} />
              <button className="btn primary" onClick={connect}>
                <Link2 size={16} /> {t("connect")}
              </button>
            </div>
            <small className="muted">{t("demoOauth")}</small>
          </>
        )}
      </section>

      <section className="card stepcard">
        <div className="step-h">
          <i>2</i>
          <h3>{t("step2")}</h3>
        </div>
        <label>{t("festival")}</label>
        <Seg value={fid} onChange={setFid} options={c.festivals.map((f) => ({ value: f.id, label: f.name }))} small />
        <label>{t("format")}</label>
        <Seg value={kind} onChange={setKind} options={[["story", t("fStory")], ["reel", t("fReel")], ["post", t("fPost")], ["ugc", t("fUgc")]].map(([value, label]) => ({ value, label }))} small />
        <button className="btn ai block" onClick={write} disabled={gen}>
          {gen ? <Spinner /> : <Sparkles size={16} />} {ai ? t("genAiAgain") : t("genAi")}
        </button>
        {ai && (
          <>
            <div className="row between">
              <label>{t("caption")}</label>
              <AiTag source={ai.source} model={ai.model} />
            </div>
            <textarea rows={5} value={caption} onChange={(e) => setCaption(e.target.value)} />
            <CopyBtn text={caption} />
            {ai.shots?.length > 0 && (
              <>
                <label>{t("shots")}</label>
                <ol className="shots">
                  {ai.shots.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ol>
              </>
            )}
          </>
        )}
        <label>{t("storyCard")}</label>
        <StoryCard festival={festival} code={p.user.code} link={link} hook={ai?.hook} lang={lang} />
      </section>

      <section className="card stepcard">
        <div className="step-h">
          <i>3</i>
          <h3>{t("step3")}</h3>
        </div>
        <label>{t("postUrl")}</label>
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder={platform === "tiktok" ? "https://www.tiktok.com/@user/video/…" : t("postUrlPh")} inputMode="url" />
        {!ai && (
          <>
            <label>{t("caption")}</label>
            <textarea rows={3} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder={`${p.user.code} ${festival.tag} #reclamă`} />
          </>
        )}
        <button className="btn primary block" onClick={submit} disabled={sending || !url || !p.user.social_handle}>
          {sending ? <Spinner /> : <Send size={16} />} {sending ? t("checking") : t("submitPost")}
        </button>
        {result && <PostResult post={result} />}
      </section>

      {p.posts.length > 0 && (
        <section className="card">
          <h3>{t("yourPosts")}</h3>
          {p.posts.map((x) => (
            <div key={x.id} className="postrow">
              <Badge tone={{ live: "warn", verified: "good", rejected: "bad", removed: "bad" }[x.status]}>{t("st" + x.status[0].toUpperCase() + x.status.slice(1))}</Badge>
              <div className="postrow-b">
                <a href={x.url} target="_blank" rel="noreferrer">
                  {x.platform} · {x.kind}
                </a>
                <small className="muted">{ago(x.posted_at, now, lang)}</small>
              </div>
              {x.status === "live" && (
                <div className="postrow-r">
                  <Clock size={13} /> {dur(x.unlock_at - now, t)}
                  <Progress value={now - x.posted_at} max={x.unlock_at - x.posted_at} tone="warn" />
                </div>
              )}
              {x.status === "verified" && <ShieldCheck size={18} className="okc" />}
            </div>
          ))}
        </section>
      )}
    </>
  );
}

function PostResult({ post }) {
  const { t, L, lang } = useI18n();
  const ch = post.checks;
  const items = [
    ["url_ok", t("chkUrl")],
    ["has_code", t("chkCode")],
    ["has_tag", t("chkTag")],
    ["has_disclosure", t("chkDisc")],
  ];
  return (
    <div className={"postresult " + post.status}>
      <div className="row between">
        <b>{post.status === "live" ? "✓ " + t("stLive") : "✕ " + t("stRejected")}</b>
        {ch.ai && (
          <Badge tone="ai" icon={<Sparkles size={12} />}>
            {t("aiScore")} {ch.ai.score}
          </Badge>
        )}
      </div>
      <div className="checks">
        {items.map(([k, label]) => (
          <span key={k} className={ch.rules[k] ? "ok" : "no"}>
            {ch.rules[k] ? <Check size={13} /> : <X size={13} />} {label}
          </span>
        ))}
      </div>
      {ch.ai && <p className="small">{L(ch.ai, "summary")}</p>}
      {ch.ai?.[`issues_${lang}`]?.length > 0 && (
        <ul className="small">
          {ch.ai[`issues_${lang}`].map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------------- SHOP ----------------
function ShopTab({ p, c, setProfile }) {
  const { t, L, lang } = useI18n();
  const toast = useToast();
  const shop = useData(() => api("/shop"), { types: ["rewards", "purchase", "redeem", "verify", "clock", "market", "reset", "refund"] });
  const [filter, setFilter] = useState("all");
  const [slotPick, setSlotPick] = useState({});
  const [busy, setBusy] = useState(null);
  const [done, setDone] = useState(null);
  const fname = (id) => c.festivals.find((f) => f.id === id)?.name || id;
  const items = (shop.data?.items || []).filter((r) => filter === "all" || (filter === "cross" ? r.scope === "cross" : filter === "every" ? r.scope === "all" : r.scope === "festival" && r.festival_id === filter));
  const redeem = async (r) => {
    const slot_id = r.kind === "ticket" ? slotPick[r.id] || r.options.find((o) => o.cost === r.cost && !o.sold_out)?.slot_id : undefined;
    setBusy(r.id);
    try {
      const res = await api("/redeem", { method: "POST", body: { reward_id: r.id, slot_id } });
      setDone(res.redemption);
      setProfile(res.profile);
      shop.reload();
    } catch (e) {
      toast(errText(t, e), "bad");
    } finally {
      setBusy(null);
    }
  };
  return (
    <>
      <section className="card">
        <h2>{t("shopTitle")}</h2>
        <p className="muted">{t("shopLead")}</p>
        <div className="split big">
          <span>
            <i className="fdot bp" /> Beach, Please! <Coin n={p.balances.available.bp} />
          </span>
          <span>
            <i className="fdot nibiru" /> Nibiru <Coin n={p.balances.available.nibiru} />
          </span>
        </div>
      </section>
      <BoostBanner festivals={c.festivals} compact />
      <div className="chips">
        {[
          ["all", t("all")],
          ["bp", "Beach, Please!"],
          ["nibiru", "Nibiru"],
          ["cross", t("scopeCross")],
          ["every", t("scopeAll")],
        ].map(([v, l]) => (
          <button key={v} className={filter === v ? "on" : ""} onClick={() => setFilter(v)}>
            {l}
          </button>
        ))}
      </div>
      {!shop.data && <Spinner />}
      <div className="rewards">
        {items.map((r) => {
          const opt = r.kind === "ticket" ? r.options.find((o) => o.slot_id === slotPick[r.id]) : null;
          const cost = opt ? opt.cost : r.cost;
          const can = r.eligible && r.spendable >= cost;
          return (
            <div key={r.id} className={"reward " + (r.eligible ? "" : "dim")}>
              <div className="reward-img" style={{ backgroundImage: `url(${r.img})` }}>
                <Badge tone={r.scope}>{r.scope === "festival" ? t("scopeFestival", { f: fname(r.festival_id) }) : r.scope === "cross" ? t("scopeCross") : t("scopeAll")}</Badge>
                {r.match && <Badge tone="good">{t("forYou")}</Badge>}
              </div>
              <div className="reward-b">
                <h4>{L(r)}</h4>
                <p className="small muted">{lang === "en" ? r.den : r.dro}</p>
                {(r.note_ro || r.note_en) && (
                  <p className="note">
                    <Sparkles size={12} /> {lang === "en" ? r.note_en : r.note_ro}
                  </p>
                )}
                {r.kind === "ticket" && (
                  <select value={slotPick[r.id] || ""} onChange={(e) => setSlotPick({ ...slotPick, [r.id]: e.target.value })}>
                    <option value="">{t("pickDay")}</option>
                    {r.options.map((o) => (
                      <option key={o.slot_id} value={o.slot_id} disabled={o.sold_out}>
                        {L(o)} · {o.cost} {t("coinsShort")} {o.multiplier > 1 ? `🔥${o.multiplier}×` : ""}
                      </option>
                    ))}
                  </select>
                )}
                <small className="muted">{r.scope === "all" ? t("payAny") : t("payWith", { f: fname(r.pay_from[0]) })}</small>
                <div className="reward-f">
                  <div>
                    <Coin n={cost} />
                    {r.kind !== "ticket" && r.cost !== r.base_cost && <s className="muted small"> {t("was", { n: r.base_cost })}</s>}
                  </div>
                  {r.track === "holder" && <Badge>{t("holderOnly")}</Badge>}
                  <button className={"btn sm " + (can ? "primary" : "ghost")} disabled={!can || busy === r.id} onClick={() => redeem(r)}>
                    {busy === r.id ? <Spinner size={14} /> : null}
                    {can ? t("redeem") : r.eligible ? t("need", { n: cost - r.spendable }) : t("holderOnly")}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <Modal open={!!done} onClose={() => setDone(null)}>
        {done && (
          <div className="paid">
            <div className="paid-ic">
              <Gift size={30} />
            </div>
            <h2>{t("redeemed")}</h2>
            <p className="big">{L(done)}</p>
            <QR text={done.voucher} size={160} />
            <div className="code">{done.voucher}</div>
            <p className="muted">{done.wristband ? t("loadedOn", { id: done.wristband }) : t("voucherOnly")}</p>
            <button className="btn primary block" onClick={() => setDone(null)}>
              {t("close")}
            </button>
          </div>
        )}
      </Modal>
    </>
  );
}

// ---------------- WALLET ----------------
function WalletTab({ p, c, skew }) {
  const { t, L, lang } = useI18n();
  const now = useServerNow(skew);
  const logout = async () => {
    await api("/logout", { method: "POST" });
    navigate("/");
  };
  return (
    <>
      <section className="card">
        <h3>{t("tickets")}</h3>
        {!p.tickets.length && <p className="muted">{t("noTickets")}</p>}
        {p.tickets.map((x) => (
          <div key={x.id} className={"ticket " + x.festival_id + (x.status !== "paid" ? " void" : "")}>
            <img src={x.img} alt="" />
            <div>
              <b>{x.festival}</b>
              <span>
                {lang === "en" ? x.slot_en : x.slot_ro} × {x.qty}
              </span>
              <small className="muted">
                {x.source === "reward" ? t("reward") : `${fmt(x.total, lang)} lei ${t("paid")}`} {x.discount_pct && x.source !== "reward" ? `· −${x.discount_pct}%` : ""} {x.status !== "paid" ? "· " + x.status : ""}
              </small>
            </div>
          </div>
        ))}
      </section>
      {p.wristbands.map((w) => (
        <section key={w.id} className={"card wristband " + w.festival_id}>
          <div className="row between">
            <div>
              <small>{t("wristbands")}</small>
              <h3>
                <span className="nfc" /> {w.id}
              </h3>
              <small className="muted">{w.festival}</small>
            </div>
            <div className="wb-bal">
              <small>{t("balance")}</small>
              <b>{fmt(w.balance, lang)} lei</b>
            </div>
          </div>
          <div className="row between">
            <div className="wb-items">
              <small>{t("coupons")}</small>
              {!w.items.length && <span className="muted small">—</span>}
              {w.items.map((it) => (
                <div key={it.id} className={"wb-item " + (it.used_at ? "used" : "")}>
                  <span>{L(it)}</span>
                  {it.used_at && <small>{t("used")}</small>}
                </div>
              ))}
            </div>
            <QR text={w.id} size={84} />
          </div>
          {w.tx.length > 0 && (
            <div className="wb-tx">
              {w.tx.map((x) => (
                <div key={x.id} className="row between small">
                  <span>{x.vendor}</span>
                  <span>
                    {x.discount ? <s className="muted">{x.amount}</s> : null} <b>{x.charged} lei</b>
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      ))}
      {p.redemptions.length > 0 && (
        <section className="card">
          <h3>{t("vouchers")}</h3>
          {p.redemptions.map((r) => (
            <div key={r.id} className="voucher">
              <div>
                <b>{L(r)}</b>
                <small className="muted">
                  {r.voucher} · {r.source === "nextstep" ? "Next Step" : `${r.cost} ${t("coinsShort")}`} · {ago(r.created_at, now, lang)}
                </small>
              </div>
              <Badge tone={r.status === "used" ? "" : "good"}>{r.status}</Badge>
            </div>
          ))}
        </section>
      )}
      <button className="btn ghost block" onClick={logout}>
        <LogOut size={16} /> {t("newPerson")}
      </button>
    </>
  );
}
