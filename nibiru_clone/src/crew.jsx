// Crew Engine kit. The same file lives in beach_please_clone/src and nibiru_clone/src: keep both copies identical.
// It talks to the Crew Engine through this app's own server (/crew/api/* and /crew/img/* are proxied), so the
// crew account (cookie) is the same in Beach, Please!, Nibiru and the Crew Engine when they run on the same host.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import "./crew-motion.css";

export const APP_PORT = { bp: 4178, nibiru: 4179 };
const BTN = {
  bp: { primary: "on wide", secondary: "wide" },
  nibiru: { primary: "primary", secondary: "result" },
};

// ---------- api ----------
export async function crewApi(path, { method = "GET", body } = {}) {
  let r;
  try {
    r = await fetch("/crew/api" + path, {
      method,
      credentials: "same-origin",
      headers: { "x-crew": "1", ...(body ? { "content-type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw Object.assign(new Error("network"), { code: "network" });
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || "http"), { code: data.error || (r.status === 502 ? "crew_offline" : "generic"), status: r.status, data });
  return data;
}
export const cimg = (p) => (p && p.startsWith("/img/") ? "/crew" + p : p);

// ---------- state ----------
export function useCrew() {
  const [cfg, setCfg] = useState(null);
  const [me, setMeRaw] = useState(null);
  const [err, setErr] = useState(null);
  const ver = useRef(0);
  const load = useCallback(async () => {
    const v = ver.current;
    try {
      const [c, m] = await Promise.all([crewApi("/config"), crewApi("/me")]);
      setCfg(c);
      if (v === ver.current) setMeRaw(m);
      setErr(null);
    } catch (e) {
      setErr(e.code || "network");
    }
  }, []);
  const setMe = useCallback((p) => {
    ver.current++;
    setMeRaw(p);
  }, []);
  useEffect(() => {
    load();
    const id = setInterval(() => !document.hidden && load(), 4000);
    const vis = () => !document.hidden && load();
    document.addEventListener("visibilitychange", vis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [load]);
  const fest = useCallback((id) => cfg?.festivals.find((f) => f.id === id) || null, [cfg]);
  return { cfg, me, user: me?.user || null, err, reload: load, setMe, fest };
}

export function topBoost(crew, fid) {
  const f = crew.fest(fid);
  if (!f) return null;
  return [...f.slots].filter((s) => s.multiplier > 1 && s.left > 0).sort((a, b) => b.multiplier - a.multiplier || a.fill - b.fill)[0] || null;
}
export const paidTickets = (me) => (me?.tickets || []).filter((t) => t.status === "paid");

// Links: this app's own invite link, and the sibling festival app.
const LOCAL = ["localhost", "127.0.0.1"];
function lanHost(cfg) {
  if (!LOCAL.includes(location.hostname) || !cfg?.base) return location.hostname;
  const h = new URL(cfg.base).hostname;
  return LOCAL.includes(h) ? location.hostname : h;
}
export function inviteLink(code, cfg) {
  return `${location.protocol}//${lanHost(cfg)}${location.port ? ":" + location.port : ""}/?ref=${encodeURIComponent(code)}`;
}
export function appLink(fid, cfg) {
  const port = Number(location.port);
  if (Object.values(APP_PORT).includes(port)) return `${location.protocol}//${location.hostname}:${APP_PORT[fid]}/`;
  if (cfg?.apps?.[fid]) return cfg.apps[fid] + "/";
  return fid === "bp" ? "https://beach-please.ro/" : "https://nibiru.net/";
}

// ---------- i18n ----------
const DICT = {
  ro: {
    coins: "coins", crewCoins: "Crew Coins", loading: "Se încarcă…", back: "Înapoi", close: "Închide",
    offline: "Crew Engine nu răspunde. Pornește crew_engine (portul 4180).",
    mayChange: "Acum e {x} și se poate schimba.",
    boostNow: "{slot}: {m}× coins acum",
    boostWhy: "Festivalul are nevoie de oameni pe {slot}: fiecare prieten care ia bilet acolo îți aduce {m}× coins.",
    trackCreator: "Creator · fără bilet", trackHolder: "Next Step · ai bilet",
    day1: "1 zi", days: "{n} zile", hour1: "1 oră", hours: "{n} ore",
    friend1: "prieten", friends: "prieteni",
    // invite
    invKicker: "Invitație crew", invTitle: "{name} te-a invitat în", invCrew: "crew",
    invSub: "Două întrebări, câte un tap. Ai −{pct}% la primul bilet, iar {name} primește Crew Coins când îl iei.",
    invBad: "Codul {code} nu există. Poți intra și fără invitație.",
    invSame: "Ai intrat deja în crew cu invitația de la {name}.",
    yourName: "Numele tău (opțional)", joinBtn: "Intră în crew →",
    qCount: "Întrebarea {i} din {n}", skip: "Sari peste",
    revKicker: "Gata, ești în crew", revTitle: "Codul tău:",
    firstTicket: "la primul bilet", invitedBy: "te-a invitat {name}",
    recTitle: "Recomandat pentru tine", recTaste: "după gusturile tale", recNeed: "aici festivalul are nevoie de oameni",
    buyWith: "Ia bilet cu −{pct}% →", buyPlain: "Vezi biletele →", openApp: "Deschide aplicația {name} ↗", alsoCode: "Vreau și eu să invit prieteni",
    ref_self_referral: "Nu îți poți folosi propriul cod.", ref_already_referred: "Ai deja o invitație de la altcineva și rămâne prima.",
    ref_already_customer: "Ai deja bilet, deci nu mai poți fi invitat. Dar poți invita tu!", ref_invalid_code: "Codul nu există.",
    // tickets
    tkKicker: "Bilete 2027", tkTitle: "Alege", tkTitleEm: "ziua",
    tkSub: "Zilele cu boost aduc mai multe Crew Coins persoanei care te-a invitat. Plată simulată, demo HackStage.",
    sold: "{p} vândut", soldOut: "Sold out", qty: "Câte bilete",
    subtotal: "Subtotal", discount: "Reducere crew", total: "Total",
    discFriend: "−{pct}% · te-a invitat {name}", discCreator: "−{pct}% · nivelul tău de creator",
    discNone: "Ai un cod de la un prieten? −{pct}% la primul bilet.", discLater: "Reducerea crew se aplică doar la primul bilet.",
    codePh: "Cod prieten (ex. HACK)", apply: "Aplică", codeOk: "Cod aplicat: −{pct}% la primul bilet.",
    pay: "Cumpără · {x}", paying: "Se procesează…",
    boughtKicker: "Bilet confirmat", boughtTitle: "Ne vedem la",
    wbOn: "Brățara cashless {id} e activă (100 lei demo pe ea).",
    awardTo: "{name} a primit +{c} Crew Coins{boost} pentru că ai cumpărat prin invitație.",
    nextStepNow: "Acum ești în Next Step: adu un prieten și primești {perk}.",
    inviteNow: "Invită prieteni →", seeWallet: "Vezi biletul și brățara",
    // hub
    hubKicker: "Crew", hubTitle: "Crew-ul", hubTitleEm: "tău",
    coinsAvail: "coins de cheltuit", coinsPending: "{n} blocate până când postarea ta stă live 7 zile",
    coinsBy: "Beach, Please! {bp} · Nibiru {nb}",
    howEarn: "1 prieten care cumpără = 1 coin × boost-ul zilei pe care o alege. Cheltui coins pe bilete, mâncare pe brățară, merch sau la celălalt festival.",
    tiersTitle: "Reducerea ta la primul bilet",
    tiersLocked: "Se deblochează după ce postarea ta stă live 7 zile.", tiersOpen: "Deblocat: se aplică la primul tău bilet.",
    postNone: "Postează cu codul tău ca să deblochezi reducerea și coins-urile.",
    postLive: "Postarea e live · se deblochează în {d}", postVerified: "Postare verificată ✓ · coins deblocate",
    postRejected: "Postare respinsă. Corectează și trimite din nou.", postRemoved: "Postarea a dispărut înainte de 7 zile.",
    perksTitle: "Next Step · recompense pentru cei cu bilet",
    shareCta: "Creează story + QR", shopCta: "Crew Shop · {n} coins", postCta: "Postează (UGC, story, reel)", walletCta: "Bilete & brățară",
    friendsTitle: "Prietenii tăi", noFriends: "Încă nimeni. Trimite codul {code} sau arată QR-ul.",
    fJoined: "a intrat, încă n-a cumpărat", fBought: "a luat {slot} · +{c} coins", fRefunded: "a returnat biletul",
    startTitle: "Intră în", startEm: "crew",
    startSub: "Poți aduce prieteni chiar dacă n-ai încă bilet. Fiecare prieten care cumpără cu codul tău îți aduce Crew Coins.",
    startCreator: "Fără bilet: postezi cu codul tău și urci la −5%, −7%, −10% la biletul tău (1, 2, 3 prieteni).",
    startHolder: "Cu bilet: primești Next Step pe brățară, merch −15% și mâncare 30 lei.",
    startBtn: "Creează-mi codul →", haveCode: "Ai primit un cod? Scrie-l aici",
    // share
    storyGoing: "Vin la {fest}.", storyArtist: "Vreau {artist} la {fest}.", storyYou: "Tu vii?",
    storyOff: "−{pct}% la primul bilet cu codul meu",
    shareBtn: "Distribuie invitația", copyBtn: "Copiază linkul", copied: "Link copiat",
    copyManual: "Selectează linkul din câmp ca să-l copiezi.",
    shareText: "Hai în crew-ul meu la {fest}! −{pct}% la primul bilet cu codul {code}",
    afterPost: "Ai postat? Adaugă linkul postării →",
    // post
    postKicker: "UGC · story · reel · postare", postTitle: "Postează și", postEm: "deblochează",
    postSub: "Trebuie să conțină codul sau linkul tău, tag-ul {tag} și #reclamă (e o postare recompensată). După 7 zile live se deblochează coins-urile și reducerea. Prietenii pot folosi codul de acum.",
    step1: "1 · Conectează contul", handlePh: "username", connect: "Conectează", connected: "Conectat: {p} @{h}", change: "Schimbă",
    step2: "2 · Textul postării", aiBtn: "✦ Scrie-l cu AI", aiBusy: "AI-ul scrie…", hookLbl: "Text pe ecran", shotsLbl: "Cadre",
    step3: "3 · Linkul postării", urlPh: "https://www.instagram.com/reel/…",
    kind_story: "Story", kind_reel: "Reel / video", kind_ugc: "UGC", kind_post: "Postare",
    submit: "Trimite la verificare", checking: "Verificăm (reguli + AI)…",
    resLive: "Live! Coins și reducerea se deblochează pe {date}.", resRejected: "Respinsă. Corectează și trimite din nou.",
    ck_url_ok: "Link valid de {p}", ck_has_code: "Conține codul {code}", ck_has_link: "Conține linkul", ck_has_tag: "Tag-ul {tag}", ck_has_disclosure: "#reclamă / #ad",
    ckAi: "Verificare AI · scor {s}/100",
    simNote: "Demo: legarea contului și cele 7 zile sunt simulate (adminul poate avansa ceasul). În producție: Instagram Graph API / TikTok API.",
    // shop
    shopKicker: "Fiecare prieten adus e monedă", shopTitle: "Crew", shopEm: "Shop",
    shopSub: "Prețurile sunt dinamice: se schimbă după ce are nevoie festivalul. Ce vezi acum se poate schimba.",
    fHere: "{name}", fCross: "Cross ↔", fAll: "Toate festivalurile", fOther: "{name}",
    scope_festival: "Plătești cu coins {name}", scope_cross: "Cross · plătești cu coins {from}", scope_all: "Orice coins",
    dyn: "preț dinamic", holderOnly: "doar cu bilet", costFrom: "de la {n}",
    get: "Ia-l", need: "Îți mai trebuie {n}", pickDay: "Alege ziua", pickHint: "Zilele cu boost costă mai puțin acum.",
    redeemed: "Gata! Voucher {v}.", onWb: "Încărcat pe brățara {wb}.", voucherOnly: "Se încarcă pe brățară când ai bilet.",
    ticketFree: "Bilet adăugat în wallet, plătit cu coins.", have: "Ai {n} coins aici",
    // wallet
    walletKicker: "Wallet", walletTitle: "Biletele", walletEm: "tale", noTickets: "Încă n-ai bilete.",
    paidCoins: "plătit cu coins", checkin: "Arată QR-ul la intrare",
    wbTitle: "Brățara cashless", balance: "Sold", coupons: "Pe brățară", used: "folosit", activeLbl: "activ",
    txTitle: "Plăți la festival", noWb: "Brățara apare automat când ai bilet.", vouchers: "Vouchere",
    // AI offers (sales accelerators) and the national league
    offKicker: "Oferte AI · live", offTitle: "Unde are nevoie", offEm: "festivalul de tine",
    offSub: "AI-ul urmărește vânzările pe fiecare zi și festival. Unde nu vin bani, lansează o ofertă sau o provocare doar pentru crew. Se schimbă în timp real.",
    offNone: "Acum toate categoriile vând în ritm. Când una rămâne în urmă, AI-ul lansează aici o ofertă nouă.",
    offAll: "Toate ofertele AI ({n}) →", offNew: "Ofertă nouă de la AI", offSee: "Vezi", offHide: "Închide",
    offAi: "AI · live", offEnds: "încă {t}", offEnded: "s-a terminat", offSpots: "{n}/{m} au completat",
    offWhy: "De ce acum", offGet: "Primești", offTake: "Intru →", offIn: "Ești înăuntru", offDone: "Completat ✓",
    offOther: "la {name}", offOpen: "Deschide {name} ↗",
    k_flash: "Flash", k_ugc: "Provocare UGC", k_quest: "Crew Quest", k_battle: "Bătălia orașelor",
    actFlash: "Invită prieteni →", actUgc: "Postează acum →", actQuest: "Invită {n} prieteni →", actBattle: "Invită pentru {city} →",
    progQuest: "{n}/{m} prieteni au luat bilet", progFlash: "{n} prieteni au luat bilet cu boost-ul", progUgc: "Postarea ta o completează",
    offJoined: "Ești în {title}.", offCompleted: "{title} completată: {reward}.",
    lgKicker: "Liga națională Crew", lgTitle: "Orașul tău", lgEm: "contra țării",
    lgSub: "Un prieten care cumpără = 100 XP pentru orașul tău. 200 XP pe categoriile unde AI-ul are nevoie de vânzări. Provocările completate aduc XP în plus.",
    lgPick: "Pentru ce oraș joci?", lgYou: "Joci pentru {city} · locul {rank}", lgToday: "+{xp} azi", lgMembers: "{n} în crew", lgChange: "Schimbă orașul",
    err_offer_ended: "Oferta s-a terminat.", err_offer_full: "Toate locurile sunt luate.", err_pick_city: "Alege întâi orașul pentru care joci (jos, Liga națională).", err_unknown_city: "Oraș necunoscut.",
    // errors
    err_insufficient_coins: "Nu ai destui coins.", err_wrong_track: "Reward-ul e doar pentru cei cu bilet.",
    err_link_social_first: "Conectează întâi contul de Instagram/TikTok.", err_invalid_handle: "Username invalid.",
    err_rate_limited: "Prea multe încercări, mai așteaptă puțin.", err_sold_out: "Sold out.", err_no_session: "Intră întâi în crew.",
    err_crew_offline: "Crew Engine nu răspunde (portul 4180).", err_network: "Fără conexiune. Încearcă din nou.",
    err_generic: "Ceva n-a mers. Încearcă din nou.",
  },
  en: {
    coins: "coins", crewCoins: "Crew Coins", loading: "Loading…", back: "Back", close: "Close",
    offline: "Crew Engine isn't responding. Start crew_engine (port 4180).",
    mayChange: "It's {x} right now and may change.",
    boostNow: "{slot}: {m}× coins now",
    boostWhy: "The festival needs people on {slot}: every friend who buys there earns you {m}× coins.",
    trackCreator: "Creator · no ticket", trackHolder: "Next Step · ticket holder",
    day1: "1 day", days: "{n} days", hour1: "1 hour", hours: "{n} hours",
    friend1: "friend", friends: "friends",
    invKicker: "Crew invite", invTitle: "{name} invited you to the", invCrew: "crew",
    invSub: "Two questions, one tap each. You get {pct}% off your first ticket, and {name} earns Crew Coins when you buy.",
    invBad: "Code {code} doesn't exist. You can still join without an invite.",
    invSame: "You're already in {name}'s crew.",
    yourName: "Your name (optional)", joinBtn: "Join the crew →",
    qCount: "Question {i} of {n}", skip: "Skip",
    revKicker: "Done, you're in the crew", revTitle: "Your code:",
    firstTicket: "off your first ticket", invitedBy: "invited by {name}",
    recTitle: "Picked for you", recTaste: "based on your taste", recNeed: "the festival needs people here",
    buyWith: "Get a ticket with {pct}% off →", buyPlain: "See tickets →", openApp: "Open the {name} app ↗", alsoCode: "I want to invite friends too",
    ref_self_referral: "You can't invite yourself.", ref_already_referred: "Someone else invited you first, that invite stays.",
    ref_already_customer: "You already have a ticket, so you can't be invited. But you can invite others!", ref_invalid_code: "That code doesn't exist.",
    tkKicker: "Tickets 2027", tkTitle: "Pick your", tkTitleEm: "day",
    tkSub: "Boosted days earn more Crew Coins for whoever invited you. Simulated payment, HackStage demo.",
    sold: "{p} sold", soldOut: "Sold out", qty: "How many",
    subtotal: "Subtotal", discount: "Crew discount", total: "Total",
    discFriend: "{pct}% off · invited by {name}", discCreator: "{pct}% off · your creator tier",
    discNone: "Got a friend's code? {pct}% off your first ticket.", discLater: "The crew discount only applies to your first ticket.",
    codePh: "Friend's code (e.g. HACK)", apply: "Apply", codeOk: "Code applied: {pct}% off your first ticket.",
    pay: "Buy · {x}", paying: "Processing…",
    boughtKicker: "Ticket confirmed", boughtTitle: "See you at",
    wbOn: "Cashless wristband {id} is active (100 lei demo balance).",
    awardTo: "{name} earned +{c} Crew Coins{boost} because you came through their code.",
    nextStepNow: "You're on Next Step now: bring a friend and get {perk}.",
    inviteNow: "Invite friends →", seeWallet: "See ticket and wristband",
    hubKicker: "Crew", hubTitle: "Your", hubTitleEm: "crew",
    coinsAvail: "coins to spend", coinsPending: "{n} locked until your post has been live for 7 days",
    coinsBy: "Beach, Please! {bp} · Nibiru {nb}",
    howEarn: "1 friend who buys = 1 coin × the boost of the day they pick. Spend coins on tickets, food on your wristband, merch or the other festival.",
    tiersTitle: "Your first-ticket discount",
    tiersLocked: "Unlocks once your post has been live for 7 days.", tiersOpen: "Unlocked: applies to your first ticket.",
    postNone: "Post with your code to unlock your discount and coins.",
    postLive: "Post is live · unlocks in {d}", postVerified: "Post verified ✓ · coins unlocked",
    postRejected: "Post rejected. Fix it and send it again.", postRemoved: "The post went down before 7 days.",
    perksTitle: "Next Step · rewards for ticket holders",
    shareCta: "Make story + QR", shopCta: "Crew Shop · {n} coins", postCta: "Post (UGC, story, reel)", walletCta: "Tickets & wristband",
    friendsTitle: "Your friends", noFriends: "Nobody yet. Send code {code} or show the QR.",
    fJoined: "joined, hasn't bought yet", fBought: "got {slot} · +{c} coins", fRefunded: "returned the ticket",
    startTitle: "Join the", startEm: "crew",
    startSub: "You can bring friends even before you have a ticket. Every friend who buys with your code earns you Crew Coins.",
    startCreator: "No ticket: post with your code and climb to 5%, 7%, 10% off your own ticket (1, 2, 3 friends).",
    startHolder: "With a ticket: Next Step perks on your wristband, merch 15% off and 30 lei of food.",
    startBtn: "Create my code →", haveCode: "Got a code? Enter it here",
    storyGoing: "I'm going to {fest}.", storyArtist: "I want {artist} at {fest}.", storyYou: "Are you in?",
    storyOff: "{pct}% off your first ticket with my code",
    shareBtn: "Share invite", copyBtn: "Copy link", copied: "Link copied",
    copyManual: "Select the link in the field to copy it.",
    shareText: "Join my crew at {fest}! {pct}% off your first ticket with code {code}",
    afterPost: "Posted it? Add the post link →",
    postKicker: "UGC · story · reel · post", postTitle: "Post and", postEm: "unlock",
    postSub: "It needs your code or link, the {tag} tag and #ad (it's a rewarded post). After 7 days live your coins and discount unlock. Friends can use your code right away.",
    step1: "1 · Link your account", handlePh: "username", connect: "Link", connected: "Linked: {p} @{h}", change: "Change",
    step2: "2 · Your caption", aiBtn: "✦ Write it with AI", aiBusy: "AI is writing…", hookLbl: "On-screen text", shotsLbl: "Shots",
    step3: "3 · Post link", urlPh: "https://www.instagram.com/reel/…",
    kind_story: "Story", kind_reel: "Reel / video", kind_ugc: "UGC", kind_post: "Post",
    submit: "Send for review", checking: "Checking (rules + AI)…",
    resLive: "Live! Coins and discount unlock on {date}.", resRejected: "Rejected. Fix it and send it again.",
    ck_url_ok: "Valid {p} link", ck_has_code: "Has code {code}", ck_has_link: "Has your link", ck_has_tag: "Tag {tag}", ck_has_disclosure: "#ad / #reclamă",
    ckAi: "AI review · score {s}/100",
    simNote: "Demo: account linking and the 7 days are simulated (admin can move the clock). In production: Instagram Graph API / TikTok API.",
    shopKicker: "Every friend you bring is currency", shopTitle: "Crew", shopEm: "Shop",
    shopSub: "Prices are dynamic: they follow what the festival needs. What you see now may change.",
    fHere: "{name}", fCross: "Cross ↔", fAll: "All festivals", fOther: "{name}",
    scope_festival: "Paid with {name} coins", scope_cross: "Cross · paid with {from} coins", scope_all: "Any coins",
    dyn: "dynamic price", holderOnly: "ticket holders", costFrom: "from {n}",
    get: "Get it", need: "{n} more needed", pickDay: "Pick the day", pickHint: "Boosted days cost less right now.",
    redeemed: "Done! Voucher {v}.", onWb: "Loaded on wristband {wb}.", voucherOnly: "It loads onto your wristband once you have a ticket.",
    ticketFree: "Ticket added to your wallet, paid with coins.", have: "You have {n} coins here",
    walletKicker: "Wallet", walletTitle: "Your", walletEm: "tickets", noTickets: "No tickets yet.",
    paidCoins: "paid with coins", checkin: "Show this QR at the gate",
    wbTitle: "Cashless wristband", balance: "Balance", coupons: "On the wristband", used: "used", activeLbl: "active",
    txTitle: "Festival payments", noWb: "Your wristband appears once you have a ticket.", vouchers: "Vouchers",
    offKicker: "AI offers · live", offTitle: "Where the festival", offEm: "needs you",
    offSub: "The AI watches sales for every day and festival. Where money isn't coming in, it launches an offer or a challenge just for the crew. It changes in real time.",
    offNone: "Every category is selling on pace right now. When one falls behind, the AI launches a new offer here.",
    offAll: "All AI offers ({n}) →", offNew: "New offer from the AI", offSee: "See", offHide: "Close",
    offAi: "AI · live", offEnds: "{t} left", offEnded: "ended", offSpots: "{n}/{m} completed",
    offWhy: "Why now", offGet: "You get", offTake: "I'm in →", offIn: "You're in", offDone: "Completed ✓",
    offOther: "at {name}", offOpen: "Open {name} ↗",
    k_flash: "Flash", k_ugc: "UGC challenge", k_quest: "Crew Quest", k_battle: "City battle",
    actFlash: "Invite friends →", actUgc: "Post now →", actQuest: "Invite {n} friends →", actBattle: "Invite for {city} →",
    progQuest: "{n}/{m} friends bought", progFlash: "{n} friends bought with the boost", progUgc: "Your post completes it",
    offJoined: "You're in {title}.", offCompleted: "{title} completed: {reward}.",
    lgKicker: "National Crew League", lgTitle: "Your city", lgEm: "vs the country",
    lgSub: "A friend who buys = 100 XP for your city. 200 XP on the categories where the AI needs sales. Completed challenges add more.",
    lgPick: "Which city do you play for?", lgYou: "You play for {city} · rank {rank}", lgToday: "+{xp} today", lgMembers: "{n} in the crew", lgChange: "Change city",
    err_offer_ended: "This offer has ended.", err_offer_full: "Every spot is taken.", err_pick_city: "Pick your city first (below, National League).", err_unknown_city: "Unknown city.",
    err_insufficient_coins: "Not enough coins.", err_wrong_track: "This reward is for ticket holders only.",
    err_link_social_first: "Link your Instagram/TikTok account first.", err_invalid_handle: "Invalid username.",
    err_rate_limited: "Too many tries, wait a bit.", err_sold_out: "Sold out.", err_no_session: "Join the crew first.",
    err_crew_offline: "Crew Engine isn't responding (port 4180).", err_network: "No connection. Try again.",
    err_generic: "Something went wrong. Try again.",
  },
};

// strings for the journey, chibi avatars, accounts and the shop strip
const DICT2 = {
  ro: {
    jKicker: "HackStage · Crew", jTitle: "Start your", jEm: "journey",
    jcardKicker: "Crew · chibi AI · shop", jcardSub: "Contul tău crew, chibi-ul tău 3D de festival și coins pe care le cheltui în Crew Shop.",
    jcardBtn: "Start your journey →", jcardDemo: "sau intră într-un cont demo",
    jStep1: "Îți faci contul crew (fără parolă, rămâne pe telefonul ăsta).", jStep2: "Îți faci chibi-ul 3D din poza ta, cu AI.",
    jStep3: "Aduci prieteni: 1 prieten care cumpără = 1 coin, iar coins-urile le cheltui în Crew Shop.",
    jStart: "Creează contul →",
    jDemoTitle: "Sau intră într-un cont demo",
    jDemoSub: "Conturi pregătite prin engine-ul real: prietenii sunt simulați, dar coins-urile sunt câștigate normal, ca să încerci shop-ul imediat.",
    demoCreator: "Creator fără bilet", demoCreatorSub: "postare verificată · 3 prieteni · −10% · coins de cheltuit",
    demoHolder: "Am bilet · Next Step", demoHolderSub: "bilet + brățară · 2 prieteni · perk-uri pe brățară · coins",
    demoBusy: "Pregătim contul demo…", demoBadge: "demo",
    jStepOf: "Pasul {i} din {n}", later: "Mai târziu", next: "Continuă →",
    jDoneKicker: "Gata", jDoneTitle: "Bine ai venit în", jDoneEm: "crew",
    jNext: "Ce urmează",
    actShop: "Crew Shop", actInvite: "Invită", actChibi: "Chibi", actTickets: "Bilete",
    nextShop: "Crew Shop · {n} coins", nextInvite: "Invită prieteni (story + QR)", nextChibi: "Fă-ți chibi-ul",
    hiName: "Salut, {name}!", jcMake: "+ chibi", jcWorking: "chibi-ul tău se face…",
    // chibi
    chKicker: "Poza de profil", chTitle: "Chibi-ul tău", chEm: "de festival",
    chSub: "Încarci o poză cu tine și AI-ul te transformă într-un personaj 3D la festival. Durează cam 30–60 de secunde.",
    chUpload: "Alege o poză", chSelfie: "Fă un selfie", chWhere: "Unde vrei să apari?",
    chConsent: "Am cel puțin 16 ani, poza e cu mine și accept termenii de mai jos.", chTermsLink: "Termeni și condiții",
    chGo: "✦ Creează chibi-ul", chSending: "Se trimite poza…",
    chWorking: "AI-ul îți face chibi-ul… Poți naviga liniștit, apare singur aici și în profil.",
    chDone: "Chibi-ul tău e gata!", chFailed: "N-a mers de data asta. Încearcă altă poză sau alege unul gata făcut.",
    chGallery: "Sau alege un chibi gata făcut", chDelete: "Șterge chibi-ul",
    chNone: "Generarea din poză nu e activă acum. Alege un chibi gata făcut.", chBy: "Generat cu {p}", chForStory: "Pune chibi-ul pe story →",
    // terms
    termsTitle: "Termeni pentru chibi-ul AI",
    terms: [
      "Încarci o fotografie cu tine. Un model AI ({p}) o transformă într-un personaj chibi 3D la Beach, Please! sau Nibiru.",
      "Poza trebuie să fie a ta și să te arate doar pe tine, iar tu trebuie să ai cel puțin 16 ani. Nu încărca poze cu alte persoane, cu copii sau cu conținut sensibil.",
      "Păstrăm doar imaginea chibi generată, legată de contul tău crew. Fotografia originală nu e salvată pe serverul nostru: e trimisă furnizorului AI doar pentru generare.",
      "La Higgsfield, cererea și rezultatul sunt șterse imediat după generare, iar poza încărcată e ștearsă automat în cel mult 7 zile. La OpenAI, datele trimise prin API pot fi păstrate până la 30 de zile pentru prevenirea abuzurilor și nu sunt folosite la antrenare.",
      "Chibi-ul apare ca poză de profil în aplicațiile Beach, Please! și Nibiru, în lista prietenilor din crew-ul tău și pe ecranul mare din sală.",
      "Îl poți șterge oricând cu „Șterge chibi-ul”. Rezultatele AI pot fi imperfecte și nu țin loc de fotografie de identitate.",
      "Demo HackStage, nu un serviciu oficial Nibiru sau Beach, Please!. Datele sunt de test și pot fi resetate.",
    ],
    // accounts
    accTitle: "Conturi pe acest telefon", accSwitch: "Comută", accCurrent: "activ", accNew: "+ Cont nou",
    accDemoC: "+ Demo creator", accDemoH: "+ Demo cu bilet", accNote: "Apar doar conturile deschise în acest browser.", accContinue: "Continuă cu un cont de pe telefon",
    // shop strip
    stripTitle: "Ce iei cu coins-urile", stripCan: "poți lua", stripNeed: "mai ai nevoie de {n}", stripAll: "Tot shop-ul →",
    // story image
    storyImg: "Descarcă imaginea (chibi + QR)", storyImgBusy: "Se pregătește imaginea…", storyImgDone: "Imaginea e gata. Pune-o pe story împreună cu linkul.",
    storyMake: "Fă-ți chibi-ul ca să apară pe story", inviteChibi: "Fă-ți chibi-ul de festival ✦",
    // UGC: animate the chibi (demo: one mock clip for everyone, personalised with overlays)
    ugcKicker: "UGC · Animate", ugcTitle: "Animează-ți", ugcEm: "personajul",
    ugcSub: "AI-ul pune personajul tău într-un short de festival, în stilul ales, cu codul tău pe el. Îl postezi, iar prietenii tăi primesc −{pct}% la bilet.",
    ugcNeed: "Încă n-ai chibi. Îl faci dintr-un selfie în 30 de secunde.", ugcMakeChibi: "Fă-ți chibi-ul →", ugcGo: "✦ Animează",
    ugcS1: "Alegem șablonul de festival…", ugcS2: "Punem chibi-ul tău în cadru…", ugcS3: "Animăm cadrele…", ugcS4: "Adăugăm codul tău și muzica…",
    ugcCaption: "Vino cu mine la {fest}! Cu codul {code} ai −{pct}% la bilet 🎟️", ugcShare: "Distribuie", ugcSave: "Salvează video-ul",
    ugcSound: "Pornește sunetul", ugcMute: "Oprește sunetul", ugcPost: "Postează-l și câștigă coins →", ugcAgain: "Fă încă unul",
    ugcDemo: "Demo: la hackathon toată lumea vede același clip pentru fiecare stil; în producție clipul se generează cu personajul fiecăruia.",
    ugcCta: "✦ Animează chibi-ul · fă-ți UGC-ul", ugcCopied: "Textul și linkul au fost copiate.", ugcCode: "cod",
    stLbl: "Alege stilul", st_chibi: "Chibi 3D", st_memphis: "Memphis flat",
    err_consent_required: "Bifează acordul pentru termeni.", err_bad_photo: "Poza nu a putut fi citită. Încearcă o poză JPG sau PNG.",
    err_bad_photo_size: "Poza e prea mare sau prea mică.", err_too_large: "Poza e prea mare.", err_avatar_busy: "Chibi-ul tău e deja în lucru.",
    err_avatar_limit: "Ai atins limita de chibi-uri pe azi.", err_avatar_cap: "S-a atins limita zilnică a evenimentului. Alege un chibi gata făcut.",
    err_avatar_unavailable: "Generarea din poză nu e activă acum.", err_not_your_account: "Contul nu e pe acest telefon.", err_bad_demo: "Tip de cont demo necunoscut.",
    // every QR scan can start a fresh profile
    invHave: "Pe telefonul ăsta ești deja {name}. Scanarea asta îți face un profil nou.", invNew: "Fă-mi un profil nou →", invContinue: "Continuă ca {name}",
  },
  en: {
    jKicker: "HackStage · Crew", jTitle: "Start your", jEm: "journey",
    jcardKicker: "Crew · AI chibi · shop", jcardSub: "Your crew account, your 3D festival chibi and coins you spend in the Crew Shop.",
    jcardBtn: "Start your journey →", jcardDemo: "or open a demo account",
    jStep1: "Create your crew account (no password, it stays on this phone).", jStep2: "Make your 3D chibi from your photo, with AI.",
    jStep3: "Bring friends: 1 friend who buys = 1 coin, and you spend coins in the Crew Shop.",
    jStart: "Create my account →",
    jDemoTitle: "Or open a demo account",
    jDemoSub: "Accounts set up through the real engine: the friends are simulated, but the coins are earned the normal way, so you can try the shop right away.",
    demoCreator: "Creator without a ticket", demoCreatorSub: "verified post · 3 friends · 10% off · coins to spend",
    demoHolder: "Ticket holder · Next Step", demoHolderSub: "ticket + wristband · 2 friends · wristband perks · coins",
    demoBusy: "Setting up the demo account…", demoBadge: "demo",
    jStepOf: "Step {i} of {n}", later: "Later", next: "Continue →",
    jDoneKicker: "Done", jDoneTitle: "Welcome to the", jDoneEm: "crew",
    jNext: "What's next",
    actShop: "Crew Shop", actInvite: "Invite", actChibi: "Chibi", actTickets: "Tickets",
    nextShop: "Crew Shop · {n} coins", nextInvite: "Invite friends (story + QR)", nextChibi: "Make your chibi",
    hiName: "Hi, {name}!", jcMake: "+ chibi", jcWorking: "your chibi is being made…",
    chKicker: "Profile picture", chTitle: "Your festival", chEm: "chibi",
    chSub: "Upload a photo of yourself and the AI turns you into a 3D character at the festival. It takes about 30–60 seconds.",
    chUpload: "Choose a photo", chSelfie: "Take a selfie", chWhere: "Where do you want to be?",
    chConsent: "I'm 16 or older, the photo shows me and I accept the terms below.", chTermsLink: "Terms and conditions",
    chGo: "✦ Make my chibi", chSending: "Sending the photo…",
    chWorking: "The AI is making your chibi… Feel free to browse, it shows up here and on your profile by itself.",
    chDone: "Your chibi is ready!", chFailed: "That didn't work this time. Try another photo or pick a ready-made one.",
    chGallery: "Or pick a ready-made chibi", chDelete: "Delete my chibi",
    chNone: "Making a chibi from a photo is off right now. Pick a ready-made one.", chBy: "Made with {p}", chForStory: "Put your chibi on a story →",
    termsTitle: "Terms for the AI chibi",
    terms: [
      "You upload a photo of yourself. An AI model ({p}) turns it into a 3D chibi character at Beach, Please! or Nibiru.",
      "The photo must be yours and show only you, and you must be 16 or older. Don't upload photos of other people, of children or with sensitive content.",
      "We keep only the generated chibi image, linked to your crew account. The original photo is not saved on our server: it is sent to the AI provider only to make the image.",
      "At Higgsfield, the request and the result are deleted right after generation, and the uploaded photo is deleted automatically within 7 days. At OpenAI, data sent through the API may be kept for up to 30 days for abuse monitoring and is not used for training.",
      "The chibi shows as your profile picture in the Beach, Please! and Nibiru apps, in your crew's friend list and on the big screen in the room.",
      "You can delete it any time with “Delete my chibi”. AI results can be imperfect and are not an ID photo.",
      "HackStage demo, not an official Nibiru or Beach, Please! service. The data is test data and may be reset.",
    ],
    accTitle: "Accounts on this phone", accSwitch: "Switch", accCurrent: "active", accNew: "+ New account",
    accDemoC: "+ Demo creator", accDemoH: "+ Demo ticket holder", accNote: "Only accounts opened in this browser are listed.", accContinue: "Continue with an account on this phone",
    stripTitle: "What your coins get you", stripCan: "you can get it", stripNeed: "{n} more needed", stripAll: "Whole shop →",
    storyImg: "Download the image (chibi + QR)", storyImgBusy: "Preparing the image…", storyImgDone: "Image ready. Post it as a story together with your link.",
    storyMake: "Make your chibi to put it on your story", inviteChibi: "Make your festival chibi ✦",
    ugcKicker: "UGC · Animate", ugcTitle: "Animate your", ugcEm: "character",
    ugcSub: "AI puts your character in a festival short, in the style you pick, with your code on it. Post it and your friends get {pct}% off their ticket.",
    ugcNeed: "No chibi yet. Make one from a selfie in 30 seconds.", ugcMakeChibi: "Make your chibi →", ugcGo: "✦ Animate",
    ugcS1: "Picking the festival template…", ugcS2: "Putting your chibi in the shot…", ugcS3: "Animating the frames…", ugcS4: "Adding your code and the music…",
    ugcCaption: "Come with me to {fest}! Code {code} gets you {pct}% off your ticket 🎟️", ugcShare: "Share", ugcSave: "Save the video",
    ugcSound: "Sound on", ugcMute: "Sound off", ugcPost: "Post it and earn coins →", ugcAgain: "Make another one",
    ugcDemo: "Demo: at the hackathon everyone sees the same clip for each style; in production the clip is made with each person's own character.",
    ugcCta: "✦ Animate your chibi · make your UGC", ugcCopied: "The text and link are copied.", ugcCode: "code",
    stLbl: "Pick a style", st_chibi: "Chibi 3D", st_memphis: "Memphis flat",
    err_consent_required: "Tick the box to accept the terms.", err_bad_photo: "We couldn't read that photo. Try a JPG or PNG.",
    err_bad_photo_size: "The photo is too large or too small.", err_too_large: "The photo is too large.", err_avatar_busy: "Your chibi is already being made.",
    err_avatar_limit: "You've reached today's chibi limit.", err_avatar_cap: "The event's daily limit is reached. Pick a ready-made chibi.",
    err_avatar_unavailable: "Making a chibi from a photo is off right now.", err_not_your_account: "That account isn't on this phone.", err_bad_demo: "Unknown demo account type.",
    invHave: "This phone already has {name}. This scan makes you a new profile.", invNew: "Make me a new profile →", invContinue: "Continue as {name}",
  },
};
for (const l of ["ro", "en"]) Object.assign(DICT[l], DICT2[l]);

export function useLang(def) {
  const [lang, setLang] = useState(() => (["ro", "en"].includes(localStorage.crew_lang) ? localStorage.crew_lang : def));
  useEffect(() => {
    localStorage.crew_lang = lang;
  }, [lang]);
  const t = useCallback(
    (k, v) => {
      let s = DICT[lang][k] ?? DICT.en[k] ?? k;
      if (v) for (const [a, b] of Object.entries(v)) s = s.split("{" + a + "}").join(b);
      return s;
    },
    [lang],
  );
  const L = useCallback((o, pre = "") => (o ? o[pre + lang] ?? o[pre + "ro"] ?? o[pre + "en"] ?? "" : ""), [lang]);
  return { lang, setLang, t, L };
}
export const errText = (t, e) => {
  const k = "err_" + (e?.code || "generic");
  const s = t(k);
  return s === k ? t("err_generic") : s;
};
export const lei = (n, lang) => `${Math.round(n || 0).toLocaleString(lang === "en" ? "en-GB" : "ro-RO")} lei`;
const pctTxt = (x) => Math.round((x || 0) * 100) + "%";
const fWord = (t, n) => (n === 1 ? t("friend1") : t("friends"));
function inTime(t, ms) {
  const d = Math.ceil(ms / 864e5);
  if (d >= 1) return d === 1 ? t("day1") : t("days", { n: d });
  const h = Math.max(1, Math.ceil(ms / 36e5));
  return h === 1 ? t("hour1") : t("hours", { n: h });
}
const dateTxt = (ms, lang) => new Date(ms).toLocaleDateString(lang === "en" ? "en-GB" : "ro-RO", { day: "numeric", month: "short" });

// ---------- small pieces ----------
export function QR({ text, size = 200, className = "cr-qr" }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let live = true;
    QRCode.toDataURL(text, { width: size * 2, margin: 1 }).then((u) => live && setSrc(u));
    return () => {
      live = false;
    };
  }, [text, size]);
  return src ? <img className={className} src={src} width={size} height={size} alt="QR" /> : <div className={className} style={{ width: size, height: size }} />;
}
export const Coin = () => <i className="cr-coin" aria-hidden="true" />;
function Msg({ m }) {
  if (!m) return null;
  return (
    <p className={"cr-msg " + (m.ok ? "ok" : "bad")} role="status">
      {m.text}
    </p>
  );
}
export function Offline({ i18n }) {
  return <p className="cr-msg bad">{i18n.t("offline")}</p>;
}
export function BoostNote({ crew, i18n, fid }) {
  const b = topBoost(crew, fid);
  if (!b) return null;
  const { t, L } = i18n;
  return (
    <article className="cr-boost">
      <span className="cr-x">{b.multiplier}×</span>
      <div>
        <b>{t("boostNow", { slot: L(b), m: b.multiplier })}</b>
        <p>
          {t("boostWhy", { slot: L(b), m: b.multiplier })} {t("mayChange", { x: b.multiplier + "×" })}
        </p>
      </div>
    </article>
  );
}

// ---------- motion kit: progress bar, answer grid, confetti, letter-by-letter code ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const calm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
// a short buzz on Android phones (iOS Safari ignores it)
const buzz = (p) => {
  try {
    if (!calm()) navigator.vibrate?.(p);
  } catch {}
};
// progress across the whole flow: grows from the previous step to this one
function FlowBar({ at, of }) {
  const b = Math.min(1, Math.max(0, at / of));
  const a = Math.min(1, Math.max(0, (at - 1) / of));
  return (
    <div className="cr-flow" role="progressbar" aria-valuemin={0} aria-valuemax={of} aria-valuenow={at}>
      <i style={{ "--a": a, "--b": b }} />
    </div>
  );
}
// the tapped answer lights up, the others step back, then the next question slides in
function ChoiceGrid({ q, L, optionImg, picked, onPick }) {
  // artist cut-outs get the stage look; photos (and every other question) fill the card
  const faces = !!optionImg && q.options.every((o) => optionImg(q, o));
  return (
    <div className={"cr-choices " + (faces ? "cr-faces" : "cr-pics") + (!faces && q.id.startsWith("q_artist") ? " cr-ppl" : "") + (picked ? " picking" : "")}>
      {q.options.map((o, i) => (
        <button key={o.id} className={"cr-choice" + (picked === o.id ? " picked" : picked ? " unpicked" : "")} style={{ "--d": i }} aria-pressed={picked === o.id} onClick={() => !picked && onPick(o)}>
          <img src={(optionImg && optionImg(q, o)) || cimg(o.img)} alt="" />
          <b>{L(o)}</b>
          {picked === o.id && (
            <i className="cr-tick" aria-hidden="true">
              ✓
            </i>
          )}
        </button>
      ))}
    </div>
  );
}
const PAPER = 64;
export function Confetti() {
  const [on, setOn] = useState(() => !calm());
  const bits = useMemo(
    () =>
      Array.from({ length: PAPER }, (_, i) => {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.25;
        const v = 140 + Math.random() * 190;
        return { x: Math.cos(a) * v, y: Math.sin(a) * v, r: (Math.random() - 0.5) * 900, d: Math.random() * 0.18, t: 1.5 + Math.random() * 0.9, c: i % 4, s: 6 + Math.random() * 7, round: i % 5 === 0 };
      }),
    [],
  );
  useEffect(() => {
    if (!on) return;
    const id = setTimeout(() => setOn(false), 3000);
    return () => clearTimeout(id);
  }, [on]);
  if (!on) return null;
  return (
    <div className="cr-confetti" aria-hidden="true">
      {bits.map((b, i) => (
        <i
          key={i}
          className={"c" + b.c + (b.round ? " o" : "")}
          style={{ "--x": b.x + "px", "--y": b.y + "px", "--r": b.r + "deg", width: b.s, height: b.round ? b.s : b.s * 0.45, animationDelay: b.d + "s", animationDuration: b.t + "s" }}
        />
      ))}
    </div>
  );
}
// "ANA-GAE" appears one letter at a time
function FlipCode({ code }) {
  return (
    <em className="cr-flip" aria-label={code}>
      {[...(code || "")].map((ch, i) => (
        <span key={i} style={{ "--d": i }} aria-hidden="true">
          {ch}
        </span>
      ))}
    </em>
  );
}

// ---------- invite onboarding (?ref=CODE) ----------
const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
// the questions this app asks, in its order: Beach, Please! starts with its artist question, Nibiru with the music style
export function askFor(questions, fid) {
  const fit = (questions || []).filter((q) => !q.festival || q.festival === fid);
  const own = (q) => (q.festival ? 0 : 1);
  return fit.sort((a, b) => (fid === "nibiru" ? own(b) - own(a) : own(a) - own(b)) || a.sort - b.sort);
}
export function Invite({ crew, i18n, fid, code, params = {}, go, optionImg }) {
  const { t, L, lang } = i18n;
  const ui = BTN[fid];
  const [inv, setInv] = useState(null);
  const [step, setStep] = useState("intro");
  const [name, setName] = useState("");
  const [qs, setQs] = useState([]);
  const [qi, setQi] = useState(0);
  const [picked, setPicked] = useState(null);
  const [leaving, setLeaving] = useState(false);
  const [note, setNote] = useState("");
  const [rec, setRec] = useState(null);
  const [line, setLine] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);
  useEffect(() => {
    crewApi("/invite/" + encodeURIComponent(code))
      .then(setInv)
      .catch(() => setInv({ valid: false }));
  }, [code]);
  const pct = crew.cfg?.rules?.friendPct ?? 5;
  const me = crew.me;
  // a phone that already has a profile: this scan offers a fresh one (the old one stays under "Accounts on this phone")
  const had = step === "intro" ? me?.user : null;
  // steps: intro, one per question, reveal
  const total = (qs.length || askFor(crew.cfg?.questions, fid).length || 2) + 2;
  async function finish() {
    setStep("reveal");
    buzz([18, 60, 28]);
    crew.reload();
    crewApi("/ai/welcome", { method: "POST", body: { lang } })
      .then((x) => setLine(x.line || ""))
      .catch(() => {});
  }
  async function join(fresh) {
    setBusy(fresh ? "new" : "join");
    setMsg(null);
    try {
      // forget this phone's current profile for the session (it stays listed on the device), so /join creates a new one
      if (fresh) await crewApi("/accounts/new", { method: "POST" });
      const r = await crewApi("/join", {
        method: "POST",
        body: { code: inv?.valid ? inv.code : undefined, name: name.trim() || undefined, lang, seg: params.seg, utm_source: params.utm_source, utm_campaign: params.utm_campaign, festival_id: fid },
      });
      crew.setMe(r.profile);
      if (r.referral && !r.referral.ok && !(r.referral.reason === "already_referred" && r.profile.referrer?.code === inv?.code)) setNote(t("ref_" + r.referral.reason));
      setRec(r.profile.recommendation);
      const todo = askFor(r.questions, fid)
        .filter((q) => !r.profile.answers?.[q.id])
        .map((q) => ({ ...q, options: shuffle(q.options) }));
      setQs(todo);
      buzz(10);
      if (todo.length) setStep("q");
      else await finish();
    } catch (e) {
      setMsg({ text: errText(t, e) });
    } finally {
      setBusy("");
    }
  }
  async function answer(q, o) {
    if (busy) return;
    setBusy("answer");
    setMsg(null);
    if (o) {
      setPicked(o.id);
      buzz(12);
    }
    try {
      // the pick animation plays while the answer is saved, then the question slides out
      const show = sleep(o ? 460 : 0);
      if (o) {
        const r = await crewApi("/answer", { method: "POST", body: { question_id: q.id, option_id: o.id, festival_id: fid } });
        setRec(r.recommendation);
      }
      await show;
      setLeaving(true);
      await sleep(calm() ? 0 : 200);
      if (qi + 1 < qs.length) setQi(qi + 1);
      else await finish();
    } catch (e) {
      setMsg({ text: errText(t, e) });
    } finally {
      setLeaving(false);
      setPicked(null);
      setBusy("");
    }
  }
  if (!inv || (!me && !crew.err)) return <p className="cr-wait">{t("loading")}</p>;
  if (step === "intro")
    return (
      <div className="cr cr-invite cr-enter" key="intro">
        <FlowBar at={1} of={total} />
        <label className="cr-kicker">{t("invKicker")}</label>
        {inv.valid ? (
          <h1 className="cr-h">
            {t("invTitle", { name: inv.name })} <em>{t("invCrew")}</em>
          </h1>
        ) : (
          <h1 className="cr-h">
            {t("startTitle")} <em>{t("startEm")}</em>
          </h1>
        )}
        <p>{inv.valid ? t("invSub", { pct, name: inv.name }) : t("invBad", { code })}</p>
        {inv.valid && (
          <article className="cr-disc cr-shine">
            <strong>−{pct}%</strong> <span>{t("firstTicket")}</span>
          </article>
        )}
        {had && <p className="cr-have">{t("invHave", { name: had.name || had.code })}</p>}
        {(had || !me?.user?.name) && <input aria-label={t("yourName")} placeholder={t("yourName")} value={name} maxLength={32} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !busy && join(!!had)} />}
        <button className={ui.primary + " cr-go"} disabled={!!busy} onClick={() => join(!!had)}>
          {busy === "new" || busy === "join" ? t("loading") : had ? t("invNew") : t("joinBtn")}
        </button>
        {had && (
          <button className="cr-link" disabled={!!busy} onClick={() => join(false)}>
            {t("invContinue", { name: had.name || had.code })}
          </button>
        )}
        <Msg m={msg} />
      </div>
    );
  if (step === "q") {
    const q = qs[qi];
    return (
      <div className={"cr cr-invite cr-enter cr-slide" + (leaving ? " cr-leave" : "")} key={"q" + q.id}>
        <FlowBar at={qi + 2} of={total} />
        <label className="cr-kicker">{t("qCount", { i: qi + 1, n: qs.length })}</label>
        <h1 className="cr-h q">{L(q)}</h1>
        <ChoiceGrid {...{ q, L, optionImg, picked }} onPick={(o) => answer(q, o)} />
        <button className="cr-link" disabled={!!busy} onClick={() => answer(q, null)}>
          {t("skip")}
        </button>
        <Msg m={msg} />
      </div>
    );
  }
  const r = rec || me?.recommendation;
  const disc = me?.discount || { pct: 0 };
  const here = r && r.festival_id === fid;
  const otherName = r ? r.festival : "";
  return (
    <div className="cr cr-invite cr-enter cr-reveal" key="reveal">
      <Confetti />
      <FlowBar at={total} of={total} />
      <label className="cr-kicker">{t("revKicker")}</label>
      <h1 className="cr-h">
        {t("revTitle")} <FlipCode code={me?.user?.code} />
      </h1>
      {note && <p className="cr-note">{note}</p>}
      {line && <p className="cr-ai cr-fadein">✦ {line}</p>}
      {disc.pct > 0 && (
        <article className="cr-disc cr-stamp cr-shine">
          <strong>−{disc.pct}%</strong> <span>{t("firstTicket")}{me?.referrer ? " · " + t("invitedBy", { name: me.referrer.name }) : ""}</span>
        </article>
      )}
      {r && (
        <article className="cr-rec">
          <img src={cimg(r.img)} alt="" />
          <div>
            <small>
              {t("recTitle")} · {r.by_taste ? t("recTaste") : t("recNeed")}
            </small>
            <b>
              {r.festival} · {L(r)}
            </b>
            <span>
              {lei(r.price, lang)}
              {r.multiplier > 1 && <i className="cr-chip hot">{r.multiplier}× coins</i>}
            </span>
          </div>
        </article>
      )}
      {here || !r ? (
        <button className={ui.primary + " cr-go"} onClick={() => go("tickets", r?.slot_id)}>
          {disc.pct > 0 ? t("buyWith", { pct: disc.pct }) : t("buyPlain")}
        </button>
      ) : (
        <a className={ui.primary + " cr-a cr-go"} href={appLink(r.festival_id, crew.cfg) + "?slot=" + r.slot_id}>
          {t("openApp", { name: otherName })}
        </a>
      )}
      {!here && r && (
        <button className={ui.secondary} onClick={() => go("tickets")}>
          {t("buyPlain")}
        </button>
      )}
      <button className={ui.secondary} onClick={() => go("chibi")}>
        {t("inviteChibi")}
      </button>
      <button className={ui.secondary + " cr-ugc-cta"} onClick={() => go("ugc")}>
        {t("ugcCta")}
      </button>
      <button className={ui.secondary} onClick={() => go("crew")}>
        {t("alsoCode")}
      </button>
    </div>
  );
}

// ---------- buying a ticket through the Crew Engine ----------
export function useBuy(crew, i18n, fid) {
  const { t, lang } = i18n;
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const first = !paidTickets(crew.me).length;
  const disc = first ? crew.me?.discount || { pct: 0, kind: null } : { pct: 0, kind: null };
  async function ensureUser() {
    if (crew.user) return;
    crew.setMe(await crewApi("/start", { method: "POST", body: { lang } }));
  }
  async function applyCode(code) {
    setMsg(null);
    try {
      const r = await crewApi("/join", { method: "POST", body: { code: code.trim().toUpperCase(), lang } });
      crew.setMe(r.profile);
      if (r.referral?.ok) setMsg({ ok: true, text: t("codeOk", { pct: r.profile.discount.pct }) });
      else setMsg({ text: t("ref_" + (r.referral?.reason || "invalid_code")) });
    } catch (e) {
      setMsg({ text: errText(t, e) });
    }
  }
  async function pay(slot_id, qty) {
    setBusy(true);
    setMsg(null);
    try {
      await ensureUser();
      const r = await crewApi("/checkout", { method: "POST", body: { festival_id: fid, slot_id, qty } });
      crew.setMe(r.profile);
      return r.order;
    } catch (e) {
      setMsg({ text: errText(t, e) });
      return null;
    } finally {
      setBusy(false);
    }
  }
  const discLine = disc.pct
    ? disc.kind === "creator_tier"
      ? t("discCreator", { pct: disc.pct })
      : t("discFriend", { pct: disc.pct, name: crew.me?.referrer?.name || "" })
    : null;
  return { busy, msg, setMsg, disc, discLine, first, applyCode, pay };
}

export function Bought({ crew, i18n, fid, order, go }) {
  const { t, L, lang } = i18n;
  const ui = BTN[fid];
  const perk = crew.me?.nextstep?.perks?.[0];
  const a = order.award;
  return (
    <div className="cr cr-bought">
      <label className="cr-kicker">✓ {t("boughtKicker")}</label>
      <h1 className="cr-h">
        {t("boughtTitle")} <em>{order.festival}</em>
      </h1>
      <article className="cr-receipt">
        <b>
          {order.qty} × {lang === "en" ? order.slot_en : order.slot_ro}
        </b>
        <p>
          {t("subtotal")} <span>{lei(order.subtotal, lang)}</span>
        </p>
        {order.discount > 0 && (
          <p>
            {t("discount")} −{order.discount_pct}% <span>−{lei(order.discount, lang)}</span>
          </p>
        )}
        <p className="sum">
          {t("total")} <span>{lei(order.total, lang)}</span>
        </p>
      </article>
      <p>{t("wbOn", { id: order.wristband })}</p>
      {a && <p className="cr-note">{t("awardTo", { name: a.referrer, c: a.coins, boost: a.multiplier > 1 ? ` (boost ${a.multiplier}×)` : "" })}</p>}
      {perk && <p>{t("nextStepNow", { perk: L(perk).toLowerCase() })}</p>}
      <button className={ui.primary} onClick={() => go("share")}>
        {t("inviteNow")}
      </button>
      <button className={ui.secondary} onClick={() => go("wallet")}>
        {t("seeWallet")}
      </button>
    </div>
  );
}

// Day/slot picker + summary (used as the full ticket page in Beach, Please!).
export function Buy({ crew, i18n, fid, slotId, go }) {
  const { t, L, lang } = i18n;
  const ui = BTN[fid];
  const f = crew.fest(fid);
  const [sel, setSel] = useState(slotId || null);
  const [qty, setQty] = useState(1);
  const [code, setCode] = useState("");
  const [order, setOrder] = useState(null);
  const b = useBuy(crew, i18n, fid);
  const slots = f?.slots || [];
  const s = slots.find((x) => x.id === sel) || slots.find((x) => x.left > 0 && x.multiplier > 1) || slots.find((x) => x.left > 0);
  if (!f) return <p className="cr-wait">{crew.err ? t("offline") : t("loading")}</p>;
  if (order) return <Bought {...{ crew, i18n, fid, order, go }} />;
  const sub = (s?.price || 0) * qty;
  const off = Math.round((sub * b.disc.pct) / 100);
  return (
    <div className="cr cr-buy">
      <label className="cr-kicker">{t("tkKicker")}</label>
      <h1 className="cr-h">
        {t("tkTitle")} <em>{t("tkTitleEm")}</em>
      </h1>
      <p>{t("tkSub")}</p>
      <div className="cr-slots">
        {slots.map((x) => (
          <button key={x.id} className={"cr-slot" + (x.id === s?.id ? " on-slot" : "")} disabled={x.left <= 0} onClick={() => setSel(x.id)}>
            <span className="cr-slot-top">
              <b>{L(x)}</b>
              <strong>{lei(x.price, lang)}</strong>
            </span>
            <span className="cr-bar">
              <i style={{ width: pctTxt(x.fill) }} />
            </span>
            <small>
              {x.left <= 0 ? t("soldOut") : t("sold", { p: pctTxt(x.fill) })}
              {x.multiplier > 1 && <i className="cr-chip hot">{x.multiplier}× coins</i>}
            </small>
            {x.multiplier > 1 && x.id === s?.id && <em className="cr-why">{L(x, "reason_")}</em>}
          </button>
        ))}
      </div>
      <div className="cr-qty">
        <span>{t("qty")}</span>
        <button disabled={qty <= 1} onClick={() => setQty(qty - 1)}>
          −
        </button>
        <b>{qty}</b>
        <button disabled={qty >= 4} onClick={() => setQty(qty + 1)}>
          +
        </button>
      </div>
      {b.discLine ? (
        <p className="cr-note">{b.discLine}</p>
      ) : b.first ? (
        <div className="cr-code">
          <small>{t("discNone", { pct: crew.cfg?.rules?.friendPct ?? 5 })}</small>
          <div>
            <input placeholder={t("codePh")} value={code} onChange={(e) => setCode(e.target.value)} />
            <button disabled={!code.trim()} onClick={() => b.applyCode(code)}>
              {t("apply")}
            </button>
          </div>
        </div>
      ) : (
        <small className="cr-muted">{t("discLater")}</small>
      )}
      <article className="cr-receipt">
        <p>
          {t("subtotal")} <span>{lei(sub, lang)}</span>
        </p>
        {off > 0 && (
          <p>
            {t("discount")} −{b.disc.pct}% <span>−{lei(off, lang)}</span>
          </p>
        )}
        <p className="sum">
          {t("total")} <span>{lei(sub - off, lang)}</span>
        </p>
      </article>
      <button
        className={ui.primary}
        disabled={b.busy || !s}
        onClick={async () => {
          const o = await b.pay(s.id, qty);
          if (o) setOrder(o);
        }}
      >
        {b.busy ? t("paying") : t("pay", { x: lei(sub - off, lang) })}
      </button>
      <Msg m={b.msg} />
    </div>
  );
}

// ---------- crew hub ----------
export function Hub({ crew, i18n, fid, go }) {
  const { t, L, lang } = i18n;
  const ui = BTN[fid];
  const me = crew.me;
  if (!me) return <p className="cr-wait">{crew.err ? t("offline") : t("loading")}</p>;
  if (!me.user) return <Journey {...{ crew, i18n, fid, go }} />;
  const b = me.balances;
  const c = me.creator;
  const post = me.posts?.[0];
  const slotName = (f) => {
    const fe = crew.fest(f.festival_id);
    const s = fe?.slots.find((x) => x.id === f.slot_id);
    return s ? `${fe.name} · ${L(s)}` : "";
  };
  return (
    <div className="cr cr-hub">
      <div className="cr-hubhead">
        <button className="cr-avbtn" onClick={() => go("chibi")} aria-label={t("chTitle") + " " + t("chEm")}>
          <Avatar src={me.user.avatar} name={me.user.name || me.user.code} size={84} working={jobRunning(me)} />
          <i>{me.user.avatar ? "✎" : "+"}</i>
        </button>
        <div>
          <label className="cr-kicker">
            {t("hubKicker")} · {me.user.code}
            {me.user.is_demo ? " · " + t("demoBadge") : ""}
          </label>
          <h1 className="cr-h">
            {me.user.name ? (
              me.user.name
            ) : (
              <>
                {t("hubTitle")} <em>{t("hubTitleEm")}</em>
              </>
            )}
          </h1>
          <span className={"cr-chip track " + me.track}>{me.track === "holder" ? t("trackHolder") : t("trackCreator")}</span>
        </div>
      </div>
      {jobRunning(me) && <p className="cr-msg ok">{t("chWorking")}</p>}
      <article className="cr-coins">
        <div>
          <strong>
            <Coin /> {b.available.total}
          </strong>
          <small>{t("coinsAvail")}</small>
        </div>
        <p>{t("coinsBy", { bp: b.available.bp, nb: b.available.nibiru })}</p>
        {b.pending.total > 0 && <p className="cr-lock">🔒 {t("coinsPending", { n: b.pending.total })}</p>}
      </article>
      <OffersStrip {...{ crew, i18n, fid, go }} />
      <button className={ui.secondary + " cr-ugc-cta"} onClick={() => go("ugc")}>
        {t("ugcCta")}
      </button>
      <BoostNote {...{ crew, i18n, fid }} />
      {me.track === "creator" ? (
        <article className="cr-tiers">
          <small>{t("tiersTitle")}</small>
          <div className="cr-steps">
            {c.tiers.map((x) => (
              <div key={x.n} className={c.n >= x.n ? "hit" : ""}>
                <b>−{x.pct}%</b>
                <span>
                  {x.n} {fWord(t, x.n)}
                </span>
              </div>
            ))}
          </div>
          <progress max={c.tiers[c.tiers.length - 1].n} value={Math.min(c.n, c.tiers[c.tiers.length - 1].n)} />
          <p>{c.unlocked ? t("tiersOpen") : t("tiersLocked")}</p>
          <p className="cr-post-state">
            {!post
              ? t("postNone")
              : post.status === "live"
                ? t("postLive", { d: inTime(t, post.unlock_at - me.now) })
                : post.status === "verified"
                  ? t("postVerified")
                  : post.status === "removed"
                    ? t("postRemoved")
                    : t("postRejected")}
          </p>
        </article>
      ) : (
        <article className="cr-tiers">
          <small>{t("perksTitle")}</small>
          <ul className="cr-perks">
            {me.nextstep.perks.map((p) => (
              <li key={p.id} className={p.reached ? "hit" : ""}>
                <b>
                  {p.n} {fWord(t, p.n)}
                </b>
                <span>
                  {p.reached ? "✓ " : ""}
                  {L(p)}
                </span>
              </li>
            ))}
          </ul>
        </article>
      )}
      <button className={ui.primary} onClick={() => go("share")}>
        {t("shareCta")}
      </button>
      <div className="cr-row">
        <button className={ui.secondary} onClick={() => go("shop")}>
          {t("shopCta", { n: b.available.total })}
        </button>
        <button className={ui.secondary} onClick={() => go("post")}>
          {t("postCta")}
        </button>
      </div>
      <button className={ui.secondary} onClick={() => go("wallet")}>
        {t("walletCta")}
      </button>
      <p className="cr-muted">{t("howEarn")}</p>
      <h2 className="cr-h2">{t("friendsTitle")}</h2>
      {!me.friends.length && <p>{t("noFriends", { code: me.user.code })}</p>}
      <ul className="cr-friends">
        {me.friends.map((f, i) => (
          <li key={i} className={f.status}>
            <Avatar src={f.avatar} name={f.name} size={36} />
            <b>{f.name}</b>
            <span>
              {f.status === "purchased" ? t("fBought", { slot: slotName(f), c: f.coins }) : f.status === "refunded" ? t("fRefunded") : t("fJoined")}
            </span>
            {f.multiplier > 1 && <i className="cr-chip hot">{f.multiplier}×</i>}
          </li>
        ))}
      </ul>
      <League {...{ crew, i18n }} />
      <ShopStrip {...{ crew, i18n, fid, go }} />
      <Accounts {...{ crew, i18n, fid, go }} />
    </div>
  );
}

// ---------- story + QR ----------
export function Share({ crew, i18n, fid, go }) {
  const { t, L } = i18n;
  const ui = BTN[fid];
  const [msg, setMsg] = useState(null);
  const me = crew.me;
  if (!me?.user) return <Hub {...{ crew, i18n, fid, go }} />;
  const f = crew.fest(fid);
  const link = inviteLink(me.user.code, crew.cfg);
  const pct = crew.cfg?.rules?.friendPct ?? 5;
  const qa = crew.cfg?.questions?.find((q) => q.id.startsWith("q_artist"));
  const artist = qa?.options.find((o) => o.id === me.answers?.[qa.id]);
  const fest = f?.name || "";
  const text = t("shareText", { fest, pct, code: me.user.code });
  async function share() {
    try {
      if (navigator.share) await navigator.share({ text, url: link });
      else {
        await navigator.clipboard.writeText(text + " " + link);
        setMsg({ ok: true, text: t("copied") });
      }
    } catch (e) {
      if (e?.name !== "AbortError") setMsg({ text: t("copyManual") });
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setMsg({ ok: true, text: t("copied") });
    } catch {
      setMsg({ text: t("copyManual") });
    }
  }
  return (
    <div className="cr cr-share">
      <article className={"cr-story" + (me.user.avatar ? " withav" : "")}>
        <label>
          {me.user.social_handle ? "@" + me.user.social_handle : me.user.name || "Crew"} · {f?.tag}
        </label>
        {me.user.avatar && <img className="cr-story-av" src={cimg(me.user.avatar)} alt="" />}
        <h1>
          {artist ? t("storyArtist", { artist: L(artist), fest }) : t("storyGoing", { fest })}
          <br />
          <em>{t("storyYou")}</em>
        </h1>
        <QR text={link} size={150} className="cr-qr story" />
        <h2>{me.user.code}</h2>
        <small>{t("storyOff", { pct })}</small>
      </article>
      <input readOnly aria-label="link" onFocus={(e) => e.target.select()} value={link} />
      <button className={ui.primary} onClick={share}>
        {t("shareBtn")}
      </button>
      <div className="cr-row">
        <button className={ui.secondary} onClick={copy}>
          {t("copyBtn")}
        </button>
        <button className={ui.secondary} onClick={() => go("post")}>
          {t("afterPost")}
        </button>
      </div>
      <StoryImage {...{ crew, i18n, fid, go }} />
      <Msg m={msg} />
    </div>
  );
}

// ---------- posting (UGC / story / reel) ----------
export function Post({ crew, i18n, fid, go }) {
  const { t, lang } = i18n;
  const ui = BTN[fid];
  const me = crew.me;
  const u = me?.user;
  const [platform, setPlatform] = useState(u?.social_platform || "instagram");
  const [handle, setHandle] = useState(u?.social_handle || "");
  const [editing, setEditing] = useState(!u?.social_handle);
  const [kind, setKind] = useState("story");
  const [caption, setCaption] = useState("");
  const [cap, setCap] = useState(null);
  const [url, setUrl] = useState("");
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);
  if (!u) return <Hub {...{ crew, i18n, fid, go }} />;
  const f = crew.fest(fid);
  const link = inviteLink(u.code, crew.cfg);
  const fallback = `${t("shareText", { fest: f?.name || "", pct: crew.cfg?.rules?.friendPct ?? 5, code: u.code })}: ${link} ${f?.tag || ""} ${lang === "en" ? "#ad" : "#reclamă"}`;
  async function run(label, fn) {
    setBusy(label);
    setMsg(null);
    try {
      await fn();
    } catch (e) {
      setMsg({ text: errText(t, e) });
    } finally {
      setBusy("");
    }
  }
  const linkSocial = () =>
    run("link", async () => {
      crew.setMe(await crewApi("/social/link", { method: "POST", body: { platform, handle } }));
      setEditing(false);
    });
  const writeAi = () =>
    run("ai", async () => {
      const r = await crewApi("/ai/caption", { method: "POST", body: { festival_id: fid, kind, lang, link } });
      setCap(r);
      setCaption(r.caption);
    });
  const submit = () =>
    run("post", async () => {
      const r = await crewApi("/posts", { method: "POST", body: { platform, kind, url: url.trim(), caption: caption || fallback, festival_id: fid, link } });
      setRes(r.post);
      crew.setMe(r.profile);
    });
  const rules = res?.checks?.rules;
  return (
    <div className="cr cr-post">
      <label className="cr-kicker">{t("postKicker")}</label>
      <h1 className="cr-h">
        {t("postTitle")} <em>{t("postEm")}</em>
      </h1>
      <p>{t("postSub", { tag: f?.tag || "" })}</p>
      <h3 className="cr-step">{t("step1")}</h3>
      {editing ? (
        <>
          <div className="cr-seg">
            {["instagram", "tiktok"].map((p) => (
              <button key={p} className={platform === p ? "on-seg" : ""} onClick={() => setPlatform(p)}>
                {p === "instagram" ? "Instagram" : "TikTok"}
              </button>
            ))}
          </div>
          <div className="cr-code">
            <div>
              <input placeholder={"@" + t("handlePh")} value={handle} onChange={(e) => setHandle(e.target.value)} />
              <button disabled={!!busy || !handle.trim()} onClick={linkSocial}>
                {t("connect")}
              </button>
            </div>
          </div>
        </>
      ) : (
        <p className="cr-ok">
          ✓ {t("connected", { p: u.social_platform === "tiktok" ? "TikTok" : "Instagram", h: u.social_handle })}{" "}
          <button className="cr-link" onClick={() => setEditing(true)}>
            {t("change")}
          </button>
        </p>
      )}
      <h3 className="cr-step">{t("step2")}</h3>
      <div className="cr-seg">
        {["story", "reel", "ugc", "post"].map((k) => (
          <button key={k} className={kind === k ? "on-seg" : ""} onClick={() => setKind(k)}>
            {t("kind_" + k)}
          </button>
        ))}
      </div>
      <textarea className="cr-text" rows={4} value={caption} placeholder={fallback} onChange={(e) => setCaption(e.target.value)} />
      <button className={ui.secondary} disabled={!!busy} onClick={writeAi}>
        {busy === "ai" ? t("aiBusy") : t("aiBtn")}
      </button>
      {cap && (
        <div className="cr-ai">
          {cap.hook && (
            <p>
              <b>{t("hookLbl")}:</b> {cap.hook}
            </p>
          )}
          {!!cap.shots?.length && (
            <p>
              <b>{t("shotsLbl")}:</b> {cap.shots.join(" · ")}
            </p>
          )}
        </div>
      )}
      <StoryImage {...{ crew, i18n, fid, go }} />
      <h3 className="cr-step">{t("step3")}</h3>
      <input placeholder={platform === "tiktok" ? "https://www.tiktok.com/@…/video/…" : t("urlPh")} value={url} onChange={(e) => setUrl(e.target.value)} />
      <button className={ui.primary} disabled={!!busy || editing || !url.trim()} onClick={submit}>
        {busy === "post" ? t("checking") : t("submit")}
      </button>
      <Msg m={msg} />
      {res && (
        <article className={"cr-result " + res.status}>
          <b>{res.status === "live" ? t("resLive", { date: dateTxt(res.unlock_at, lang) }) : t("resRejected")}</b>
          <ul>
            {Object.entries(rules || {}).map(([k, v]) => (
              <li key={k} className={v ? "hit" : "miss"}>
                {v ? "✓" : "✗"} {t("ck_" + k, { p: res.platform === "tiktok" ? "TikTok" : "Instagram", code: u.code, tag: f?.tag || "" })}
              </li>
            ))}
            {res.checks?.ai && (
              <li className={res.checks.ai.safe ? "hit" : "miss"}>
                {res.checks.ai.safe ? "✓" : "✗"} {t("ckAi", { s: res.checks.ai.score })}
                {(lang === "en" ? res.checks.ai.issues_en : res.checks.ai.issues_ro)?.map((x, i) => (
                  <small key={i}>{x}</small>
                ))}
              </li>
            )}
          </ul>
        </article>
      )}
      <p className="cr-muted">{t("simNote")}</p>
    </div>
  );
}

// ---------- Crew Shop ----------
export function Shop({ crew, i18n, fid, go }) {
  const { t, L, lang } = i18n;
  const ui = BTN[fid];
  const [shop, setShop] = useState(null);
  const [filter, setFilter] = useState("here");
  const [pick, setPick] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => crewApi("/shop").then(setShop).catch(() => {}), []);
  const bal = crew.me?.balances?.available;
  useEffect(() => {
    load();
  }, [load, bal?.total]);
  const other = fid === "bp" ? "nibiru" : "bp";
  const name = (id) => crew.fest(id)?.name || id;
  const items = useMemo(() => {
    const all = shop?.items || [];
    if (filter === "here") return all.filter((x) => x.scope === "festival" && x.festival_id === fid);
    if (filter === "cross") return all.filter((x) => x.scope === "cross");
    if (filter === "all") return all.filter((x) => x.scope === "all");
    return all.filter((x) => x.scope === "festival" && x.festival_id === other);
  }, [shop, filter, fid, other]);
  async function redeem(item, slot_id) {
    if (!crew.user) return go("crew");
    setBusy(true);
    setMsg(null);
    try {
      const r = await crewApi("/redeem", { method: "POST", body: { reward_id: item.id, slot_id } });
      crew.setMe(r.profile);
      const x = r.redemption;
      setMsg({ ok: true, text: `${t("redeemed", { v: x.voucher })} ${item.kind === "ticket" ? t("ticketFree") : x.wristband ? t("onWb", { wb: x.wristband }) : ["food", "merch", "credit"].includes(item.kind) ? t("voucherOnly") : ""}` });
      setPick(null);
      load();
    } catch (e) {
      setMsg({ text: errText(t, e) });
    } finally {
      setBusy(false);
    }
  }
  const scopeTxt = (x) => (x.scope === "festival" ? t("scope_festival", { name: name(x.festival_id) }) : x.scope === "cross" ? t("scope_cross", { from: name(x.pay_from[0]) }) : t("scope_all"));
  if (pick)
    return (
      <div className="cr cr-shop">
        <label className="cr-kicker">{L(pick)}</label>
        <h1 className="cr-h">
          {t("pickDay")} <em>·</em>
        </h1>
        <p>{t("pickHint")}</p>
        <div className="cr-slots">
          {pick.options.map((o) => (
            <button key={o.slot_id} className="cr-slot" disabled={busy || o.sold_out || o.cost > pick.spendable} onClick={() => redeem(pick, o.slot_id)}>
              <span className="cr-slot-top">
                <b>{L(o)}</b>
                <strong>
                  <Coin /> {o.cost}
                </strong>
              </span>
              <small>{o.multiplier > 1 && <i className="cr-chip hot">{o.multiplier}× boost</i>}</small>
            </button>
          ))}
        </div>
        <button className={ui.secondary} onClick={() => setPick(null)}>
          {t("back")}
        </button>
        <Msg m={msg} />
      </div>
    );
  return (
    <div className="cr cr-shop">
      <label className="cr-kicker">{t("shopKicker")}</label>
      <h1 className="cr-h">
        {t("shopTitle")} <em>{t("shopEm")}</em>
      </h1>
      <p>{t("shopSub")}</p>
      {bal && (
        <article className="cr-coins slim">
          <strong>
            <Coin /> {bal.total}
          </strong>
          <p>{t("coinsBy", { bp: bal.bp, nb: bal.nibiru })}</p>
        </article>
      )}
      <div className="cr-seg">
        {[
          ["here", t("fHere", { name: name(fid) })],
          ["cross", t("fCross")],
          ["all", t("fAll")],
          ["other", t("fOther", { name: name(other) })],
        ].map(([k, label]) => (
          <button key={k} className={filter === k ? "on-seg" : ""} onClick={() => setFilter(k)}>
            {label}
          </button>
        ))}
      </div>
      <Msg m={msg} />
      {!shop && <p className="cr-wait">{t("loading")}</p>}
      <div className="cr-items">
        {items.map((x) => (
          <article key={x.id} className={"cr-item" + (x.affordable ? "" : " dim")}>
            <img src={cimg(x.img)} alt="" />
            <div>
              <small>{scopeTxt(x)}</small>
              <b>{L(x)}</b>
              <p>{L(x, "d")}</p>
              <div className="cr-item-foot">
                <span className="cr-cost">
                  <Coin /> {x.options ? t("costFrom", { n: x.cost }) : x.cost}
                </span>
                {x.dynamic && <i className="cr-chip hot">{t("dyn")}</i>}
                {!x.eligible && <i className="cr-chip">{t("holderOnly")}</i>}
              </div>
              <button className={x.affordable ? ui.primary : ui.secondary} disabled={busy || !x.affordable} onClick={() => (x.options ? setPick(x) : redeem(x))}>
                {x.affordable ? t("get") : !x.eligible ? t("holderOnly") : t("need", { n: Math.max(1, x.cost - x.spendable) })}
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

// ---------- wallet: tickets + wristband ----------
export function Wallet({ crew, i18n, fid, go }) {
  const { t, L, lang } = i18n;
  const ui = BTN[fid];
  const me = crew.me;
  const [open, setOpen] = useState(null);
  if (!me) return <p className="cr-wait">{crew.err ? t("offline") : t("loading")}</p>;
  if (!me.user) return <Journey {...{ crew, i18n, fid, go }} />;
  const tickets = [...paidTickets(me)].sort((a, b) => (b.festival_id === fid) - (a.festival_id === fid) || b.created_at - a.created_at);
  const wbs = [...(me.wristbands || [])].sort((a, b) => (b.festival_id === fid) - (a.festival_id === fid));
  const loose = (me.redemptions || []).filter((r) => r.status === "active" && !r.wristband_id);
  return (
    <div className="cr cr-wallet">
      <label className="cr-kicker">{t("walletKicker")}</label>
      <h1 className="cr-h">
        {t("walletTitle")} <em>{t("walletEm")}</em>
      </h1>
      {!tickets.length && (
        <>
          <p>{t("noTickets")}</p>
          <button className={ui.primary} onClick={() => go("tickets")}>
            {t("buyPlain")}
          </button>
        </>
      )}
      {tickets.map((x) => (
        <article key={x.id} className={"cr-ticket " + x.festival_id} onClick={() => setOpen(open === x.id ? null : x.id)}>
          <img src={cimg(x.img)} alt="" />
          <div>
            <small>{x.festival}</small>
            <b>
              {x.qty} × {lang === "en" ? x.slot_en : x.slot_ro}
            </b>
            <span>
              {x.source === "reward" ? t("paidCoins") : lei(x.total, lang)}
              {x.discount_pct > 0 && x.source !== "reward" ? ` · −${x.discount_pct}%` : ""}
            </span>
          </div>
          {open === x.id && (
            <div className="cr-checkin">
              <QR text={`CREW-TICKET:${x.id}`} size={150} />
              <small>{t("checkin")}</small>
            </div>
          )}
        </article>
      ))}
      <h2 className="cr-h2">{t("wbTitle")}</h2>
      {!wbs.length && <p>{t("noWb")}</p>}
      {wbs.map((w) => (
        <article key={w.id} className={"cr-wb " + w.festival_id}>
          <small>
            {w.festival} · {w.id}
          </small>
          <strong>{lei(w.balance, lang)}</strong>
          <span>{t("balance")}</span>
          {!!w.items.length && (
            <ul>
              {w.items.map((it) => (
                <li key={it.id} className={it.used_at ? "used" : ""}>
                  {L(it)} <i>{it.used_at ? t("used") : t("activeLbl")}</i>
                </li>
              ))}
            </ul>
          )}
          {!!w.tx.length && (
            <>
              <small>{t("txTitle")}</small>
              <ul>
                {w.tx.map((p) => (
                  <li key={p.id}>
                    {p.vendor} · {lei(p.charged ?? p.amount, lang)}
                    {p.discount ? ` (−${lei(p.discount, lang)})` : ""}
                  </li>
                ))}
              </ul>
            </>
          )}
        </article>
      ))}
      {!!loose.length && (
        <>
          <h2 className="cr-h2">{t("vouchers")}</h2>
          <ul className="cr-friends">
            {loose.map((r) => (
              <li key={r.id}>
                <b>{L(r)}</b>
                <span>{r.voucher}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <button className={ui.secondary} onClick={() => go("shop")}>
        {t("shopCta", { n: me.balances.available.total })}
      </button>
    </div>
  );
}

// ---------- avatar (chibi) ----------
const initials = (n) =>
  String(n || "?")
    .split(/[\s-]+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
export function Avatar({ src, name, size = 44, working = false, className = "" }) {
  return (
    <span className={"cr-av " + (working ? "working " : "") + className} style={{ width: size, height: size }}>
      {src ? <img src={cimg(src)} alt="" loading="lazy" /> : <b style={{ fontSize: size * 0.36 }}>{initials(name)}</b>}
    </span>
  );
}
const jobRunning = (me) => ["queued", "working"].includes(me?.avatar_job?.status);
const providerName = (p) => (p === "higgsfield" ? "Higgsfield AI" : p === "openai" ? "OpenAI" : p === "mock" ? "mock (test)" : "AI");

// phone photos are large: scale to ≤1024 px and re-encode as JPEG before upload (also drops EXIF/location)
async function shrinkPhoto(file, max = 1024) {
  let img;
  try {
    img = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    img = await new Promise((ok, bad) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = bad;
      i.src = URL.createObjectURL(file);
    });
  }
  const w = img.width || img.naturalWidth;
  const h = img.height || img.naturalHeight;
  const k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.86);
}

export function Terms({ crew, i18n, open = false }) {
  const { t } = i18n;
  const p = providerName(crew?.cfg?.avatars?.provider);
  return (
    <details className="cr-terms" open={open}>
      <summary>{t("termsTitle")}</summary>
      <ol>
        {t("terms").map((x, i) => (
          <li key={i}>{x.replace("{p}", p)}</li>
        ))}
      </ol>
    </details>
  );
}

export function Chibi({ crew, i18n, fid, go, embedded = false, onNext, flow }) {
  const { t } = i18n;
  const ui = BTN[fid];
  const me = crew.me;
  const info = crew.cfg?.avatars;
  const [photo, setPhoto] = useState(null);
  const [where, setWhere] = useState(fid);
  const [style, setStyle] = useStyle();
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);
  if (!me?.user) return <Journey {...{ crew, i18n, fid, go }} />;
  const u = me.user;
  const job = me.avatar_job;
  const working = jobRunning(me);
  const gallery = info ? [...info.gallery[fid === "nibiru" ? "nibiru" : "bp"], ...info.gallery[fid === "nibiru" ? "bp" : "nibiru"]] : [];
  async function choose(e) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setMsg(null);
    try {
      setPhoto(await shrinkPhoto(f));
    } catch {
      setMsg({ text: t("err_bad_photo") });
    }
  }
  async function act(label, fn) {
    setBusy(label);
    setMsg(null);
    try {
      await fn();
    } catch (e) {
      setMsg({ text: errText(t, e) });
    } finally {
      setBusy("");
    }
  }
  const make = () =>
    act("make", async () => {
      await crewApi("/avatar", { method: "POST", body: { photo, festival_id: where, consent: info.consent, style } });
      setPhoto(null);
      await crew.reload();
    });
  const pick = (img) => act("pick", async () => crew.setMe(await crewApi("/avatar/pick", { method: "POST", body: { img } })));
  const del = () => act("del", async () => crew.setMe(await crewApi("/avatar", { method: "DELETE" })));
  const shown = photo || u.avatar;
  return (
    <div className={"cr cr-chibi cr-enter" + (embedded ? " embedded" : "")}>
      {flow && <FlowBar at={flow.at} of={flow.of} />}
      {!embedded && <label className="cr-kicker">{t("chKicker")}</label>}
      <h1 className="cr-h">
        {t("chTitle")} <em>{t("chEm")}</em>
      </h1>
      <p>{t("chSub")}</p>
      <div className={"cr-chibi-hero" + (working ? " working" : "") + (photo ? " preview" : "")}>
        {shown ? <img src={photo || cimg(u.avatar)} alt="" /> : <b>{initials(u.name || u.code)}</b>}
        {working && <span className="cr-spin" aria-hidden="true" />}
      </div>
      {working && <p className="cr-msg ok">{t("chWorking")}</p>}
      {!embedded && u.avatar && !working && !photo && (
        <button className={ui.primary + " cr-ugc-cta"} onClick={() => go("ugc")}>
          {t("ugcCta")}
        </button>
      )}
      {!working && job?.status === "failed" && Date.now() - job.created_at < 15 * 60e3 && <p className="cr-msg bad">{t("chFailed")}</p>}
      {!working && job?.status === "done" && u.avatar?.startsWith("/img/u/") && Date.now() - job.done_at < 10 * 60e3 && (
        <p className="cr-msg ok">
          {t("chDone")}{" "}
          <button className="cr-link" onClick={() => go("share")}>
            {t("chForStory")}
          </button>
        </p>
      )}
      {info?.provider ? (
        <>
          <div className="cr-row">
            <label className={"cr-file " + ui.secondary}>
              {t("chUpload")}
              <input type="file" accept="image/*" onChange={choose} />
            </label>
            <label className={"cr-file " + ui.secondary}>
              {t("chSelfie")}
              <input type="file" accept="image/*" capture="user" onChange={choose} />
            </label>
          </div>
          {photo && (
            <>
              <StylePick t={t} value={style} onChange={setStyle} disabled={!!busy} />
              <small className="cr-lbl">{t("chWhere")}</small>
              <div className="cr-seg">
                {[
                  ["bp", "Beach, Please!"],
                  ["nibiru", "Nibiru"],
                ].map(([id, n]) => (
                  <button key={id} className={where === id ? "on-seg" : ""} onClick={() => setWhere(id)}>
                    {n}
                  </button>
                ))}
              </div>
              <label className="cr-check">
                <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                <span>{t("chConsent")}</span>
              </label>
              <Terms {...{ crew, i18n }} />
              <button className={ui.primary} disabled={!agree || !!busy || working} onClick={make}>
                {busy === "make" ? t("chSending") : t("chGo")}
              </button>
            </>
          )}
          <small className="cr-muted">{t("chBy", { p: providerName(info.provider) })}</small>
        </>
      ) : (
        <p className="cr-note">{t("chNone")}</p>
      )}
      <Msg m={msg} />
      <h2 className="cr-h2">{t("chGallery")}</h2>
      <div className="cr-gallery">
        {gallery.map((img) => (
          <button key={img} className={u.avatar === img ? "sel" : ""} disabled={!!busy} onClick={() => pick(img)}>
            <img src={cimg(img)} alt="" loading="lazy" />
          </button>
        ))}
      </div>
      {u.avatar && (
        <button className="cr-link" disabled={!!busy} onClick={del}>
          {t("chDelete")}
        </button>
      )}
      {embedded && (
        <button className={ui.primary} onClick={onNext}>
          {u.avatar || working ? t("next") : t("later")}
        </button>
      )}
      {!embedded && <Terms {...{ crew, i18n }} />}
    </div>
  );
}

// ---------- UGC: "Animate" turns the chibi into a festival short ----------
// Demo: every phone plays the same ready-made clip (static/ugc in each app, so phones get range requests),
// personalised with the person's chibi, name, festival and code. In production the clip is generated per person.
// the looks a visitor can pick, for the avatar and for the clip (files in static/ugc of each app)
export const STYLES = [
  { id: "chibi", thumb: "/ugc/style-chibi.webp", video: "/ugc/ugc-chibi.mp4", poster: "/ugc/ugc-chibi.webp" },
  { id: "memphis", thumb: "/ugc/style-memphis.webp", video: "/ugc/ugc-memphis.mp4", poster: "/ugc/ugc-memphis.webp" },
];
const styleOf = (id) => STYLES.find((s) => s.id === id) || STYLES[0];
function savedStyle() {
  try {
    return styleOf(localStorage.getItem("crew_style")).id;
  } catch {
    return STYLES[0].id;
  }
}
function useStyle() {
  const [style, set] = useState(savedStyle);
  const pick = (id) => {
    set(id);
    try {
      localStorage.setItem("crew_style", id);
    } catch {}
  };
  return [style, pick];
}
export function StylePick({ t, value, onChange, disabled }) {
  return (
    <div className="cr-style">
      <small className="cr-lbl">{t("stLbl")}</small>
      <div className="cr-style-row">
        {STYLES.map((s) => (
          <button key={s.id} type="button" className={value === s.id ? "on" : ""} disabled={disabled} onClick={() => onChange(s.id)} aria-pressed={value === s.id}>
            <img src={s.thumb} alt="" />
            <span>{t("st_" + s.id)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
const UGC_STEPS = ["ugcS1", "ugcS2", "ugcS3", "ugcS4"];
export function Ugc({ crew, i18n, fid, go }) {
  const { t } = i18n;
  const ui = BTN[fid];
  const me = crew.me;
  const [phase, setPhase] = useState("intro");
  const [step, setStep] = useState(0);
  const [muted, setMuted] = useState(true);
  const [msg, setMsg] = useState(null);
  const [style, setStyle] = useStyle();
  const look = styleOf(style);
  const run = useRef(0);
  const phoneEl = useRef(null);
  useEffect(() => () => run.current++, []);
  // the button that starts it sits below the phone: bring the phone back into view while it works and when it is done
  useEffect(() => {
    if (phase !== "intro") phoneEl.current?.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" });
  }, [phase]);
  if (!me?.user) return <Journey {...{ crew, i18n, fid, go }} />;
  const u = me.user;
  const pct = crew.cfg?.rules?.friendPct ?? 5;
  const fest = fid === "nibiru" ? "Nibiru" : "Beach, Please!";
  const caption = t("ugcCaption", { fest, code: u.code, pct });
  async function make() {
    const id = ++run.current;
    setMsg(null);
    setPhase("making");
    for (let i = 0; i < UGC_STEPS.length; i++) {
      setStep(i);
      await sleep(calm() ? 120 : 1300);
      if (id !== run.current) return;
    }
    setStep(UGC_STEPS.length);
    setPhase("done");
    buzz([18, 60, 28]);
  }
  async function share() {
    const link = inviteLink(u.code, crew.cfg);
    try {
      // the clip itself when the phone can share files (Instagram, TikTok, WhatsApp), otherwise text + link
      if (navigator.canShare) {
        const blob = await (await fetch(look.video)).blob();
        const file = new File([blob], "crew-ugc.mp4", { type: "video/mp4" });
        if (navigator.canShare({ files: [file] })) return await navigator.share({ files: [file], text: caption + " " + link });
      }
      if (navigator.share) return await navigator.share({ title: fest, text: caption, url: link });
      await navigator.clipboard.writeText(caption + " " + link);
      setMsg({ ok: true, text: t("ugcCopied") });
    } catch (e) {
      if (e?.name !== "AbortError") {
        try {
          await navigator.clipboard.writeText(caption + " " + link);
          setMsg({ ok: true, text: t("ugcCopied") });
        } catch {}
      }
    }
  }
  function save() {
    const a = document.createElement("a");
    a.href = look.video;
    a.download = "crew-ugc.mp4";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  return (
    <div className="cr cr-ugc cr-enter">
      <label className="cr-kicker">{t("ugcKicker")}</label>
      <h1 className="cr-h">
        {t("ugcTitle")} <em>{t("ugcEm")}</em>
      </h1>
      <p>{t("ugcSub", { pct })}</p>
      <div ref={phoneEl} className={"cr-ugc-phone " + phase}>
        {phase === "done" ? (
          <video key={"v" + look.id} src={look.video} poster={look.poster} autoPlay loop muted={muted} playsInline />
        ) : (
          <img key={"i" + look.id} className="still" src={look.poster} alt="" />
        )}
        {phase === "making" && (
          <div className="cr-ugc-making" aria-live="polite">
            <i className="scan" />
            <span className="ring" style={{ "--p": (step + 1) / UGC_STEPS.length }} />
            <b>{t(UGC_STEPS[Math.min(step, UGC_STEPS.length - 1)])}</b>
          </div>
        )}
        {u.avatar && (
          <span className="cr-ugc-me">
            <Avatar src={u.avatar} name={u.name || u.code} size={58} />
          </span>
        )}
        {phase === "done" && (
          <>
            <span className={"cr-ugc-tag " + fid}>{fest}</span>
            <div className="cr-ugc-cap">
              <b>@{(u.name || u.code).replace(/\s+/g, "").toLowerCase()}</b>
              <p>{caption}</p>
              <span className="code">
                {t("ugcCode")} {u.code} · −{pct}%
              </span>
            </div>
          </>
        )}
      </div>
      {phase === "intro" && (
        <>
          {!u.avatar && (
            <p className="cr-note">
              {t("ugcNeed")}{" "}
              <button className="cr-link" onClick={() => go("chibi")}>
                {t("ugcMakeChibi")}
              </button>
            </p>
          )}
          <StylePick t={t} value={style} onChange={setStyle} />
          <button className={ui.primary + " cr-go"} onClick={make}>
            {t("ugcGo")}
          </button>
        </>
      )}
      {phase === "making" && (
        <ol className="cr-ugc-steps">
          {UGC_STEPS.map((k, i) => (
            <li key={k} className={i < step ? "done" : i === step ? "on" : ""}>
              {t(k)}
            </li>
          ))}
        </ol>
      )}
      {phase === "done" && (
        <>
          <div className="cr-row">
            <button className={ui.primary} onClick={share}>
              {t("ugcShare")}
            </button>
            <button className={ui.secondary} onClick={save}>
              {t("ugcSave")}
            </button>
          </div>
          <button className={ui.secondary} onClick={() => setMuted(!muted)}>
            {muted ? "🔊 " + t("ugcSound") : "🔇 " + t("ugcMute")}
          </button>
          <button className={ui.secondary} onClick={() => go("post")}>
            {t("ugcPost")}
          </button>
          <button className="cr-link" onClick={make}>
            {t("ugcAgain")}
          </button>
        </>
      )}
      <Msg m={msg} />
      <small className="cr-muted">{t("ugcDemo")}</small>
    </div>
  );
}

// ---------- accounts on this phone ----------
export function Accounts({ crew, i18n, fid, go, compact = false }) {
  const { t } = i18n;
  const ui = BTN[fid];
  const [list, setList] = useState(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);
  const code = crew.user?.code;
  useEffect(() => {
    crewApi("/accounts")
      .then((r) => setList(r.accounts))
      .catch(() => setList([]));
  }, [code]);
  async function act(label, fn) {
    setBusy(label);
    setMsg(null);
    try {
      await fn();
    } catch (e) {
      setMsg({ text: errText(t, e) });
    } finally {
      setBusy("");
    }
  }
  const sw = (c) => act(c, async () => crew.setMe(await crewApi("/accounts/switch", { method: "POST", body: { code: c } })));
  const fresh = () =>
    act("new", async () => {
      await crewApi("/accounts/new", { method: "POST" });
      crew.setMe({ user: null });
      go("journey");
    });
  const demo = (kind) =>
    act(kind, async () => {
      crew.setMe(await crewApi("/demo", { method: "POST", body: { kind, festival_id: fid, lang: i18n.lang } }));
      go("crew");
    });
  const rows = (list || []).filter((a) => !compact || !a.current);
  if (compact && !rows.length) return null;
  return (
    <section className="cr-accounts">
      <h2 className="cr-h2">{compact ? t("accContinue") : t("accTitle")}</h2>
      <ul>
        {rows.map((a) => (
          <li key={a.code} className={a.current ? "cur" : ""}>
            <Avatar src={a.avatar} name={a.name || a.code} size={40} />
            <span>
              <b>
                {a.name || a.code}
                {a.is_demo && <i className="cr-chip">{t("demoBadge")}</i>}
              </b>
              <small>
                {a.code} · {a.coins} coins · {a.track === "holder" ? "Next Step" : "Creator"}
              </small>
            </span>
            {a.current ? (
              <em>{t("accCurrent")}</em>
            ) : (
              <button disabled={!!busy} onClick={() => sw(a.code)}>
                {busy === a.code ? "…" : t("accSwitch")}
              </button>
            )}
          </li>
        ))}
      </ul>
      {!compact && (
        <div className="cr-acc-actions">
          <button className={ui.secondary} disabled={!!busy} onClick={fresh}>
            {t("accNew")}
          </button>
          <button className={ui.secondary} disabled={!!busy} onClick={() => demo("creator")}>
            {busy === "creator" ? t("demoBusy") : t("accDemoC")}
          </button>
          <button className={ui.secondary} disabled={!!busy} onClick={() => demo("holder")}>
            {busy === "holder" ? t("demoBusy") : t("accDemoH")}
          </button>
        </div>
      )}
      {!compact && <small className="cr-muted">{t("accNote")}</small>}
      <Msg m={msg} />
    </section>
  );
}

// ---------- the photo questions (used by the journey) ----------
function Questions({ crew, i18n, fid, optionImg, kicker, onDone, flow }) {
  const { t, L } = i18n;
  const [qs] = useState(() =>
    askFor(crew.cfg?.questions, fid)
      .filter((q) => !crew.me?.answers?.[q.id])
      .map((q) => ({ ...q, options: shuffle(q.options) })),
  );
  const [qi, setQi] = useState(0);
  const [picked, setPicked] = useState(null);
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  useEffect(() => {
    if (!qs.length) onDone();
  }, []);
  if (!qs.length) return null;
  async function answer(q, o) {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    if (o) {
      setPicked(o.id);
      buzz(12);
    }
    try {
      const show = sleep(o ? 460 : 0);
      if (o) await crewApi("/answer", { method: "POST", body: { question_id: q.id, option_id: o.id, festival_id: fid } });
      await show;
      setLeaving(true);
      await sleep(calm() ? 0 : 200);
      if (qi + 1 < qs.length) setQi(qi + 1);
      else {
        await crew.reload();
        onDone();
      }
    } catch (e) {
      setMsg({ text: errText(t, e) });
    } finally {
      setLeaving(false);
      setPicked(null);
      setBusy(false);
    }
  }
  const q = qs[qi];
  return (
    <div className={"cr cr-invite cr-enter cr-slide" + (leaving ? " cr-leave" : "")} key={"q" + q.id}>
      {flow && <FlowBar at={flow.at + qi} of={flow.at + qs.length} />}
      <label className="cr-kicker">
        {kicker} · {t("qCount", { i: qi + 1, n: qs.length })}
      </label>
      <h1 className="cr-h q">{L(q)}</h1>
      <ChoiceGrid {...{ q, L, optionImg, picked }} onPick={(o) => answer(q, o)} />
      <button className="cr-link" disabled={busy} onClick={() => answer(q, null)}>
        {t("skip")}
      </button>
      <Msg m={msg} />
    </div>
  );
}

// ---------- "Start your journey": account → chibi → taste → welcome ----------
function ChibiStack({ crew, n = 4 }) {
  const g = crew.cfg?.avatars?.gallery;
  if (!g) return null;
  const pics = [g.bp[0], g.nibiru[2], g.bp[3], g.nibiru[5], g.bp[5]].slice(0, n);
  return (
    <span className="cr-stack" aria-hidden="true">
      {pics.map((p) => (
        <img key={p} src={cimg(p)} alt="" />
      ))}
    </span>
  );
}

export function Journey({ crew, i18n, fid, go, optionImg }) {
  const { t, lang } = i18n;
  const ui = BTN[fid];
  const [step, setStep] = useState(() => (crew.user ? "done" : "start"));
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);
  // confetti only when the welcome screen is reached by going through the journey
  const [fresh, setFresh] = useState(false);
  const me = crew.me;
  const jTotal = 3 + (askFor(crew.cfg?.questions, fid).length || 2);
  if (!me) return <p className="cr-wait">{crew.err ? t("offline") : t("loading")}</p>;
  async function act(label, fn) {
    setBusy(label);
    setMsg(null);
    try {
      await fn();
    } catch (e) {
      setMsg({ text: errText(t, e) });
    } finally {
      setBusy("");
    }
  }
  const create = () =>
    act("start", async () => {
      crew.setMe(await crewApi("/start", { method: "POST", body: { name: name.trim() || undefined, lang, fresh: true } }));
      setStep("chibi");
    });
  const withCode = () =>
    act("code", async () => {
      const r = await crewApi("/join", { method: "POST", body: { code: code.trim().toUpperCase(), name: name.trim() || undefined, lang } });
      crew.setMe(r.profile);
      if (!r.referral?.ok) setMsg({ text: t("ref_" + (r.referral?.reason || "invalid_code")) });
      setStep("chibi");
    });
  const demo = (kind) =>
    act(kind, async () => {
      crew.setMe(await crewApi("/demo", { method: "POST", body: { kind, festival_id: fid, lang } }));
      setFresh(true);
      buzz([18, 60, 28]);
      setStep("done");
    });
  if (step === "start" || !me.user)
    return (
      <div className="cr cr-journey cr-enter" key="start">
        <FlowBar at={1} of={jTotal} />
        <label className="cr-kicker">{t("jKicker")}</label>
        <h1 className="cr-h">
          {t("jTitle")} <em>{t("jEm")}</em>
        </h1>
        <ChibiStack crew={crew} n={5} />
        <ol className="cr-jsteps">
          <li>{t("jStep1")}</li>
          <li>{t("jStep2")}</li>
          <li>{t("jStep3")}</li>
        </ol>
        <input aria-label={t("yourName")} placeholder={t("yourName")} value={name} maxLength={32} onChange={(e) => setName(e.target.value)} />
        <button className={ui.primary} disabled={!!busy} onClick={create}>
          {t("jStart")}
        </button>
        <div className="cr-code">
          <small>{t("haveCode")}</small>
          <div>
            <input placeholder={t("codePh")} value={code} onChange={(e) => setCode(e.target.value)} />
            <button disabled={!!busy || !code.trim()} onClick={withCode}>
              {t("apply")}
            </button>
          </div>
        </div>
        <Msg m={msg} />
        <h2 className="cr-h2">{t("jDemoTitle")}</h2>
        <p className="cr-muted">{t("jDemoSub")}</p>
        <div className="cr-demos">
          {[
            ["creator", 0],
            ["holder", 3],
          ].map(([kind, i]) => (
            <button key={kind} className="cr-demo" disabled={!!busy} onClick={() => demo(kind)}>
              {crew.cfg?.avatars && <img src={cimg(crew.cfg.avatars.gallery[fid === "nibiru" ? "nibiru" : "bp"][i])} alt="" />}
              <b>{kind === "creator" ? t("demoCreator") : t("demoHolder")}</b>
              <small>{busy === kind ? t("demoBusy") : kind === "creator" ? t("demoCreatorSub") : t("demoHolderSub")}</small>
            </button>
          ))}
        </div>
        <Accounts {...{ crew, i18n, fid, go }} compact />
      </div>
    );
  if (step === "chibi") return <Chibi {...{ crew, i18n, fid, go }} embedded flow={{ at: 2, of: jTotal }} onNext={() => setStep("taste")} />;
  if (step === "taste") return <Questions {...{ crew, i18n, fid, optionImg }} flow={{ at: 3 }} kicker={t("jStepOf", { i: 3, n: 3 })} onDone={() => (buzz([18, 60, 28]), setFresh(true), setStep("done"))} />;
  const u = me.user;
  const b = me.balances;
  return (
    <div className="cr cr-journey done cr-enter" key="done">
      {fresh && <Confetti />}
      {fresh && <FlowBar at={jTotal} of={jTotal} />}
      <label className="cr-kicker">{t("jDoneKicker")}</label>
      <h1 className="cr-h">
        {t("jDoneTitle")} <em>{t("jDoneEm")}</em>
      </h1>
      <article className="cr-me">
        <Avatar src={u.avatar} name={u.name || u.code} size={96} working={jobRunning(me)} />
        <div>
          <b>
            {u.name || u.code}
            {u.is_demo && <i className="cr-chip">{t("demoBadge")}</i>}
          </b>
          <small>
            {u.code} · {me.track === "holder" ? t("trackHolder") : t("trackCreator")}
          </small>
          <strong>
            <Coin /> {b.available.total} coins{b.pending.total ? ` · 🔒 ${b.pending.total}` : ""}
          </strong>
        </div>
      </article>
      {jobRunning(me) && <p className="cr-msg ok">{t("chWorking")}</p>}
      <h2 className="cr-h2">{t("jNext")}</h2>
      <button className={ui.primary} onClick={() => go("shop")}>
        {t("nextShop", { n: b.available.total })}
      </button>
      <div className="cr-row">
        <button className={ui.secondary} onClick={() => go("share")}>
          {t("nextInvite")}
        </button>
        <button className={ui.secondary} onClick={() => go(u.avatar ? "crew" : "chibi")}>
          {u.avatar ? t("hubTitle") + " " + t("hubTitleEm") : t("nextChibi")}
        </button>
      </div>
      <ShopStrip {...{ crew, i18n, fid, go }} />
    </div>
  );
}

// ---------- home card: "Start your journey" or your profile + what your coins get you ----------
export function JourneyCard({ crew, i18n, fid, go }) {
  const { t } = i18n;
  const me = crew.me;
  const u = crew.user;
  if (!me) return null;
  if (!u)
    return (
      <div className="cr-jcard">
        <button className="cr-jstart cr-shine" onClick={() => go("journey")}>
          <ChibiStack crew={crew} />
          <small>{t("jcardKicker")}</small>
          <b>START YOUR JOURNEY</b>
          <span>{t("jcardSub")}</span>
          <i>{t("jcardBtn")}</i>
        </button>
        <button className="cr-link" onClick={() => go("journey")}>
          {t("jcardDemo")}
        </button>
      </div>
    );
  const b = me.balances;
  const working = jobRunning(me);
  return (
    <div className="cr-jcard me">
      <button className="cr-jme" onClick={() => go("crew")}>
        <Avatar src={u.avatar} name={u.name || u.code} size={64} working={working} />
        <span>
          <small>
            {u.code} · {me.track === "holder" ? "Next Step" : "Creator"}
            {u.is_demo ? " · " + t("demoBadge") : ""}
          </small>
          <b>{t("hiName", { name: u.name || u.code })}</b>
          <em>
            <Coin /> {b.available.total} coins{b.pending.total ? ` · 🔒 ${b.pending.total}` : ""}
            {working ? " · " + t("jcWorking") : ""}
          </em>
        </span>
      </button>
      <div className="cr-jacts">
        <button onClick={() => go("shop")}>{t("actShop")}</button>
        <button onClick={() => go("share")}>{t("actInvite")}</button>
        <button onClick={() => go("chibi")}>{u.avatar ? t("actChibi") : t("jcMake")}</button>
      </div>
      <ShopStrip {...{ crew, i18n, fid, go }} />
    </div>
  );
}

export function ShopStrip({ crew, i18n, fid, go }) {
  const { t, L } = i18n;
  const [items, setItems] = useState(null);
  const coins = crew.me?.balances?.available?.total ?? 0;
  const code = crew.user?.code;
  useEffect(() => {
    let live = true;
    crewApi("/shop")
      .then((r) => live && setItems(r.items))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [coins, code]);
  if (!items) return null;
  const list = items.filter((r) => r.eligible && (r.festival_id === fid || r.scope !== "festival")).slice(0, 6);
  if (!list.length) return null;
  return (
    <div className="cr-strip">
      <div className="cr-strip-h">
        <small>{t("stripTitle")}</small>
        <button onClick={() => go("shop")}>{t("stripAll")}</button>
      </div>
      <div className="cr-strip-row">
        {list.map((r) => (
          <button key={r.id} className={"cr-sitem" + (r.affordable ? " can" : "")} onClick={() => go("shop")}>
            <img src={cimg(r.img)} alt="" loading="lazy" />
            <b>{L(r)}</b>
            <span>
              <Coin /> {r.cost} · {r.affordable ? t("stripCan") : t("stripNeed", { n: Math.max(1, r.cost - r.spendable) })}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------- AI offers: the sales accelerators the engine launches where a category is not selling ----------
// Offers come with /me (with this fan's progress) or, before an account exists, with /config.
// Times use the engine's clock (the demo clock can run ahead), so the countdown follows the simulation.
const KIND_ICON = { flash: "⚡", ugc: "🎬", quest: "👯", battle: "🏙️" };
export function liveOffers(crew, fid) {
  const list = crew.me?.offers || crew.cfg?.offers || [];
  return [...list].sort((a, b) => (b.festival_id === fid) - (a.festival_id === fid) || b.starts_at - a.starts_at);
}
const engineNow = (crew) => crew.me?.now || crew.cfg?.now || Date.now();
const cityName = (crew, L, id) => {
  const c = (crew.me?.league?.cities || crew.cfg?.cities || []).find((x) => x.id === id);
  return c ? L(c) : "";
};

function OfferCard({ o, crew, i18n, fid, go, compact = false, onMsg }) {
  const { t, L } = i18n;
  const ui = BTN[fid];
  const [busy, setBusy] = useState(false);
  const [why, setWhy] = useState(false);
  const left = o.ends_at - engineNow(crew);
  const e = o.entry;
  const other = o.festival_id !== fid;
  const fname = o.festival || "";
  async function take() {
    if (!crew.user) return go("journey");
    setBusy(true);
    try {
      crew.setMe(await crewApi(`/accel/${o.id}/join`, { method: "POST", body: {} }));
      buzz(20);
      onMsg?.({ ok: true, text: t("offJoined", { title: L(o, "title_") }) });
    } catch (err) {
      onMsg?.({ text: errText(t, err) });
    } finally {
      setBusy(false);
    }
  }
  const act = () => (o.kind === "ugc" ? go("post") : go("share"));
  const actTxt =
    o.kind === "ugc" ? t("actUgc") : o.kind === "quest" ? t("actQuest", { n: o.goal }) : o.kind === "battle" ? t("actBattle", { city: cityName(crew, L, crew.user?.city) || "?" }) : t("actFlash");
  const prog =
    !e || e.status === "done"
      ? null
      : o.kind === "quest"
        ? t("progQuest", { n: e.progress, m: o.goal })
        : o.kind === "ugc"
          ? t("progUgc")
          : t("progFlash", { n: e.progress });
  return (
    <article className={"cr-offer k-" + o.kind + (compact ? " compact" : "") + (e?.status === "done" ? " done" : "")}>
      <div className="cr-offer-top">
        <span className="cr-aichip">✦ {t("offAi")}</span>
        <span className="cr-offer-kind">
          {KIND_ICON[o.kind]} {t("k_" + o.kind)}
          {o.kind === "flash" ? " " + o.multiplier + "×" : ""}
        </span>
        <span className="cr-offer-left">{left > 0 ? t("offEnds", { t: inTime(t, left) }) : t("offEnded")}</span>
      </div>
      <div className="cr-offer-main">
        {o.img && <img src={cimg(o.img)} alt="" loading="lazy" />}
        <div>
          <b className="cr-offer-t">{L(o, "title_")}</b>
          {other && <small className="cr-offer-other">{t("offOther", { name: fname })}</small>}
          {!compact && <p>{L(o, "body_")}</p>}
        </div>
      </div>
      <p className="cr-offer-get">
        🎁 <span>{t("offGet")}:</span> {L(o, "reward_")}
      </p>
      <div className="cr-offer-bar" aria-hidden="true">
        <i style={{ width: Math.min(100, (o.claims / Math.max(1, o.max_claims)) * 100) + "%" }} />
      </div>
      <small className="cr-offer-spots">{t("offSpots", { n: o.claims, m: o.max_claims })}</small>
      {!compact && (
        <button className="cr-offer-whyb" onClick={() => setWhy(!why)} aria-expanded={why}>
          ✦ {t("offWhy")} {why ? "▴" : "▾"}
        </button>
      )}
      {why && <p className="cr-offer-why">{L(o, "why_")}</p>}
      {prog && <p className="cr-offer-prog">{prog}</p>}
      {e?.status === "done" ? (
        <p className="cr-offer-ok">{t("offDone")}</p>
      ) : other ? (
        <a className={ui.secondary + " cr-offer-go"} href={appLink(o.festival_id, crew.cfg)}>
          {t("offOpen", { name: fname })}
        </a>
      ) : e ? (
        <button className={ui.primary + " cr-offer-go"} onClick={act}>
          {actTxt}
        </button>
      ) : (
        <button className={ui.primary + " cr-offer-go"} onClick={take} disabled={busy || left <= 0}>
          {t("offTake")}
        </button>
      )}
    </article>
  );
}

// the home screen and the crew hub: the two newest offers and a link to all of them
export function OffersStrip({ crew, i18n, fid, go }) {
  const { t } = i18n;
  const [msg, setMsg] = useState(null);
  const list = liveOffers(crew, fid);
  if (!list.length) return null;
  return (
    <div className="cr-offers-strip">
      <div className="cr-strip-h">
        <small>✦ {t("offKicker")}</small>
        <button onClick={() => go("offers")}>{t("offAll", { n: list.length })}</button>
      </div>
      {list.slice(0, 2).map((o) => (
        <OfferCard key={o.id} {...{ o, crew, i18n, fid, go }} compact onMsg={setMsg} />
      ))}
      <Msg m={msg} />
    </div>
  );
}

export function Offers({ crew, i18n, fid, go }) {
  const { t } = i18n;
  const [msg, setMsg] = useState(null);
  const list = liveOffers(crew, fid);
  return (
    <div className="cr cr-offers cr-enter">
      <label className="cr-kicker">✦ {t("offKicker")}</label>
      <h1 className="cr-h">
        {t("offTitle")} <em>{t("offEm")}</em>
      </h1>
      <p className="cr-muted">{t("offSub")}</p>
      <Msg m={msg} />
      {!list.length && <p className="cr-msg ok">{t("offNone")}</p>}
      {list.map((o) => (
        <OfferCard key={o.id} {...{ o, crew, i18n, fid, go }} onMsg={setMsg} />
      ))}
      <League {...{ crew, i18n, onMsg: setMsg }} />
    </div>
  );
}

// a new offer slides in from the top, wherever the fan is in the app
export function OfferPop({ crew, i18n, fid, go, hidden = false }) {
  const { t, L } = i18n;
  const [pop, setPop] = useState(null);
  const list = liveOffers(crew, fid);
  const ids = list.map((o) => o.id).join(",");
  useEffect(() => {
    if (!crew.cfg) return;
    let seen = [];
    try {
      seen = JSON.parse(localStorage.crew_seen_offers || "[]");
    } catch {}
    const fresh = list.filter((o) => !seen.includes(o.id)).sort((a, b) => b.starts_at - a.starts_at)[0];
    try {
      localStorage.crew_seen_offers = JSON.stringify([...new Set([...seen, ...list.map((o) => o.id)])].slice(-60));
    } catch {}
    if (fresh) {
      setPop(fresh);
      buzz([30, 40, 30]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, !!crew.cfg]);
  useEffect(() => {
    if (!pop) return;
    const id = setTimeout(() => setPop(null), 7000);
    return () => clearTimeout(id);
  }, [pop]);
  if (!pop || hidden) return null;
  return (
    <div className={"cr-pop k-" + pop.kind} role="status">
      <span className="cr-pop-ic">{KIND_ICON[pop.kind]}</span>
      <div>
        <small>✦ {t("offNew")}</small>
        <b>{L(pop, "hook_") || L(pop, "title_")}</b>
      </div>
      <button
        onClick={() => {
          setPop(null);
          go("offers");
        }}
      >
        {t("offSee")}
      </button>
      <button className="cr-pop-x" onClick={() => setPop(null)} aria-label={t("offHide")}>
        ×
      </button>
    </div>
  );
}

// the national league: cities ranked by XP, the fan picks the city they play for
export function League({ crew, i18n, onMsg }) {
  const { t, L, lang } = i18n;
  const lg = crew.me?.league;
  const [pick, setPick] = useState(false);
  if (!lg) return null;
  const top = lg.top || [];
  const max = Math.max(1, ...top.map((c) => c.xp));
  async function choose(city) {
    try {
      crew.setMe(await crewApi("/city", { method: "POST", body: { city } }));
      setPick(false);
    } catch (err) {
      onMsg?.({ text: errText(t, err) });
    }
  }
  const fmt = (n) => Math.round(n).toLocaleString(lang === "en" ? "en-GB" : "ro-RO");
  return (
    <article className="cr-league">
      <small className="cr-kicker">🏆 {t("lgKicker")}</small>
      <h2 className="cr-h q">
        {t("lgTitle")} <em>{t("lgEm")}</em>
      </h2>
      <p className="cr-muted">{t("lgSub")}</p>
      {lg.city && lg.mine && !pick ? (
        <p className="cr-league-you">
          {t("lgYou", { city: L(lg.mine), rank: lg.mine.rank })}{" "}
          <button className="cr-link" onClick={() => setPick(true)}>
            {t("lgChange")}
          </button>
        </p>
      ) : (
        <div className="cr-league-pick">
          <b>{t("lgPick")}</b>
          <div>
            {lg.cities.map((c) => (
              <button key={c.id} className={lg.city === c.id ? "on" : ""} onClick={() => choose(c.id)}>
                {L(c)}
              </button>
            ))}
          </div>
        </div>
      )}
      <ol className="cr-league-list">
        {top.map((c) => (
          <li key={c.id} className={c.id === lg.city ? "me" : ""}>
            <span className="r">{c.rank}</span>
            <span className="n">
              {L(c)}
              <small>{t("lgMembers", { n: c.members })}</small>
            </span>
            <i>
              <b style={{ width: (c.xp / max) * 100 + "%" }} />
            </i>
            <span className="x">
              {fmt(c.xp)} XP{c.day > 0 && <em>{t("lgToday", { xp: fmt(c.day) })}</em>}
            </span>
          </li>
        ))}
      </ol>
    </article>
  );
}

// ---------- story image: chibi + QR + code, 1080×1920, ready for Instagram/TikTok ----------
const loadImg = (src) =>
  new Promise((ok, bad) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = bad;
    i.src = src;
  });
function wrap(g, text, maxW) {
  const out = [];
  let line = "";
  for (const w of String(text).split(/\s+/)) {
    const test = line ? line + " " + w : w;
    if (g.measureText(test).width > maxW && line) {
      out.push(line);
      line = w;
    } else line = test;
  }
  if (line) out.push(line);
  return out;
}
async function storyPng({ fid, avatar, handle, title, em, code, link, off }) {
  const W = 1080;
  const H = 1920;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  const nb = fid === "nibiru";
  const acc = nb ? "#ff8fd8" : "#39ff14";
  const acc2 = nb ? "#a46bff" : "#ff00ea";
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, nb ? "#2a0f4a" : "#03170a");
  bg.addColorStop(1, "#000");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  for (const [x, y, r, col] of [
    [160, 260, 420, acc2],
    [920, 1500, 520, acc],
  ]) {
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, col + "55");
    rg.addColorStop(1, col + "00");
    g.fillStyle = rg;
    g.fillRect(0, 0, W, H);
  }
  const font = getComputedStyle(document.body).fontFamily || "sans-serif";
  g.textAlign = "center";
  g.fillStyle = acc;
  g.font = `700 38px ${font}`;
  g.fillText(handle, W / 2, 110);
  const box = { x: 190, y: 150, s: 700 };
  g.save();
  g.beginPath();
  g.roundRect(box.x, box.y, box.s, box.s, 56);
  g.clip();
  if (avatar) {
    const img = await loadImg(cimg(avatar));
    g.drawImage(img, box.x, box.y, box.s, box.s);
  } else {
    g.fillStyle = "#222";
    g.fillRect(box.x, box.y, box.s, box.s);
  }
  g.restore();
  g.lineWidth = 10;
  g.strokeStyle = acc;
  g.beginPath();
  g.roundRect(box.x, box.y, box.s, box.s, 56);
  g.stroke();
  g.fillStyle = "#fff";
  g.font = `800 66px ${font}`;
  let y = 950;
  for (const l of wrap(g, title.toUpperCase(), 940).slice(0, 3)) {
    g.fillText(l, W / 2, y);
    y += 76;
  }
  g.fillStyle = acc;
  g.font = `900 84px ${font}`;
  g.fillText(em.toUpperCase(), W / 2, y + 16);
  const qr = await loadImg(await QRCode.toDataURL(link, { width: 340, margin: 1 }));
  const qy = y + 70;
  g.fillStyle = "#fff";
  g.beginPath();
  g.roundRect(W / 2 - 190, qy, 380, 380, 28);
  g.fill();
  g.drawImage(qr, W / 2 - 170, qy + 20, 340, 340);
  g.fillStyle = acc;
  g.font = `900 92px ${font}`;
  g.fillText(code, W / 2, qy + 490);
  g.fillStyle = "#fff";
  g.font = `600 36px ${font}`;
  g.fillText(off, W / 2, qy + 550);
  g.fillStyle = "#888";
  g.font = `500 26px ${font}`;
  g.fillText("HackStage demo · Crew Engine", W / 2, H - 40);
  return new Promise((ok) => c.toBlob(ok, "image/png"));
}

export function StoryImage({ crew, i18n, fid, go }) {
  const { t, L } = i18n;
  const ui = BTN[fid];
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const me = crew.me;
  const u = me?.user;
  if (!u) return null;
  const f = crew.fest(fid);
  const fest = f?.name || "";
  const pct = crew.cfg?.rules?.friendPct ?? 5;
  const qa = crew.cfg?.questions?.find((q) => q.id.startsWith("q_artist"));
  const artist = qa?.options.find((o) => o.id === me.answers?.[qa.id]);
  const link = inviteLink(u.code, crew.cfg);
  async function make() {
    setBusy(true);
    setMsg(null);
    try {
      const blob = await storyPng({
        fid,
        avatar: u.avatar,
        handle: `${u.social_handle ? "@" + u.social_handle : u.name || "Crew"} · ${f?.tag || ""}`,
        title: artist ? t("storyArtist", { artist: L(artist), fest }) : t("storyGoing", { fest }),
        em: t("storyYou"),
        code: u.code,
        link,
        off: t("storyOff", { pct }),
      });
      const file = new File([blob], `crew-${u.code}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], text: t("shareText", { fest, pct, code: u.code }) + " " + link });
        } catch (e) {
          if (e?.name !== "AbortError") throw e;
        }
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }
      setMsg({ ok: true, text: t("storyImgDone") });
    } catch (e) {
      setMsg({ text: errText(t, e) });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="cr-storyimg">
      <button className={ui.secondary} disabled={busy} onClick={make}>
        {busy ? t("storyImgBusy") : t("storyImg")}
      </button>
      {!u.avatar && (
        <button className="cr-link" onClick={() => go("chibi")}>
          {t("storyMake")}
        </button>
      )}
      <Msg m={msg} />
    </div>
  );
}
