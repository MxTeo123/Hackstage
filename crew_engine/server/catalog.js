// Static catalog: festivals, slots (days / events), shop rewards, question bank, ad segments.
// Prices and capacities are demo values for the HackStage prototype.

export const FESTIVALS = [
  {
    id: "bp",
    name: "Beach, Please!",
    short: "BP",
    place: "Costinești",
    color: "#7cfc4c",
    logo: "/img/bp/logo.webp",
    hero: "/img/bp/crowd.jpg",
    tag: "#BeachPleaseCrew",
    slots: [
      { id: "d1", start: "2027-07-07", ro: "Ziua 1", en: "Day 1", capacity: 45000, base_sold: 39800, price: 129, img: "/img/bp/crowd.jpg" },
      { id: "d2", start: "2027-07-08", ro: "Ziua 2", en: "Day 2", capacity: 45000, base_sold: 21400, price: 129, img: "/img/bp/crowd.jpg" },
      { id: "d3", start: "2027-07-09", ro: "Ziua 3", en: "Day 3", capacity: 45000, base_sold: 41200, price: 149, img: "/img/bp/crowd.jpg" },
      { id: "d4", start: "2027-07-10", ro: "Ziua 4", en: "Day 4", capacity: 45000, base_sold: 26300, price: 149, img: "/img/bp/crowd.jpg" },
      { id: "d5", start: "2027-07-11", ro: "Ziua 5", en: "Day 5", capacity: 45000, base_sold: 43900, price: 149, img: "/img/bp/crowd.jpg" },
    ],
  },
  {
    id: "nibiru",
    name: "Nibiru",
    short: "NBR",
    place: "Nibiru Arena",
    color: "#c77dff",
    logo: "/img/nibiru/logo.svg",
    hero: "/img/nibiru/5.jpg",
    tag: "#NibiruCrew",
    slots: [
      { id: "galaxia", start: "2027-07-15", ro: "Galaxia · 15–18 iul", en: "Galaxia · Jul 15–18", capacity: 12000, base_sold: 10100, price: 539, img: "/img/nibiru/19.jpg" },
      { id: "nebula", start: "2027-07-22", ro: "Nebula X · 22–25 iul", en: "Nebula X · Jul 22–25", capacity: 12000, base_sold: 5200, price: 199, img: "/img/nibiru/24.jpg" },
      { id: "rock", start: "2027-07-31", ro: "Rock Days · 31 iul–1 aug", en: "Rock Days · Jul 31–Aug 1", capacity: 8000, base_sold: 3900, price: 239, img: "/img/nibiru/22.jpg" },
      { id: "kpop", start: "2027-08-06", ro: "K-Pop Days · 6–8 aug", en: "K-Pop Days · Aug 6–8", capacity: 9000, base_sold: 8300, price: 439, img: "/img/nibiru/23.jpg" },
      { id: "stardust", start: "2027-08-13", ro: "Stardust · 13–15 aug", en: "Stardust · Aug 13–15", capacity: 10000, base_sold: 4100, price: 239, img: "/img/nibiru/20.jpg" },
      { id: "retro", start: "2027-08-27", ro: "Retrograde · 27–29 aug", en: "Retrograde · Aug 27–29", capacity: 10000, base_sold: 7400, price: 469, img: "/img/nibiru/21.jpg" },
    ],
  },
];

// Creator (no ticket yet): discount on own ticket, unlocked after the post stays live 7 days.
export const CREATOR_TIERS = [
  { n: 1, pct: 5 },
  { n: 2, pct: 7 },
  { n: 3, pct: 10 },
];
export const FRIEND_PCT = 5; // the invited friend's discount on the first ticket
export const POST_HOLD_DAYS = 7;

// Ticket holders: "Next Step" perks issued automatically at referral milestones.
export const NEXT_STEP = [
  { n: 1, id: "ns1", kind: "merch", pct: 15, cap: 60, category: "merch", ro: "Merch −15% pe brățară", en: "Merch −15% on your wristband" },
  { n: 2, id: "ns2", kind: "food", amount: 30, category: "food", ro: "Cupon mâncare 30 lei pe brățară", en: "30 lei food coupon on your wristband" },
  { n: 3, id: "ns3", kind: "upgrade", ro: "Upgrade Fast Lane", en: "Fast Lane upgrade" },
  { n: 5, id: "ns5", kind: "experience", ro: "Intrare la tragerea pentru backstage tour", en: "Backstage tour raffle entry" },
];

// Shop rewards. cost = Crew Coins. 1 friend who buys = 1 coin × the boost of the slot they bought.
// scope: festival (pay with that festival's coins), cross (item at festival_id, paid with pay_from coins), all (any coins).
export const REWARDS = [
  { id: "bp_day_ticket", festival_id: "bp", scope: "festival", kind: "ticket", track: "both", base_cost: 4, segments: ["students", "hiphop"], img: "/img/bp/crowd.jpg",
    ro: "Bilet de o zi Beach, Please!", en: "Beach, Please! day ticket",
    dro: "Alegi ziua. Zilele cu boost costă mai puțini coins.", den: "Pick your day. Boosted days cost fewer coins." },
  { id: "nb_ticket", festival_id: "nibiru", scope: "festival", kind: "ticket", track: "both", base_cost: 5, segments: ["ravers", "squad"], img: "/img/nibiru/62.jpg",
    ro: "Bilet la un festival Nibiru", en: "Ticket to a Nibiru festival",
    dro: "Galaxia, Nebula X, Rock Days, K-Pop Days, Stardust sau Retrograde.", den: "Galaxia, Nebula X, Rock Days, K-Pop Days, Stardust or Retrograde." },
  { id: "bp_food30", festival_id: "bp", scope: "festival", kind: "food", amount: 30, category: "food", track: "both", base_cost: 1, segments: ["foodies", "students"], img: "/img/bp/essence.jpg",
    ro: "Cupon mâncare 30 lei", en: "30 lei food coupon",
    dro: "Se încarcă direct pe brățara cashless.", den: "Loads straight onto your cashless wristband." },
  { id: "bp_merch30", festival_id: "bp", scope: "festival", kind: "merch", pct: 30, cap: 90, category: "merch", track: "both", base_cost: 1, segments: ["hiphop", "squad"], img: "/img/bp/basketball.jpg",
    ro: "Merch −30%", en: "Merch −30%",
    dro: "La standul oficial, plafon 90 lei.", den: "At the official stand, capped at 90 lei." },
  { id: "bp_wb50", festival_id: "bp", scope: "festival", kind: "credit", amount: 50, track: "holder", base_cost: 2, segments: ["foodies", "squad"], img: "/img/bp/crowd.jpg",
    ro: "Credit brățară 50 lei", en: "50 lei wristband credit",
    dro: "Bani pe brățară, pentru orice bar sau food truck.", den: "Wristband cash for any bar or food truck." },
  { id: "bp_golden", festival_id: "bp", scope: "festival", kind: "upgrade", track: "holder", base_cost: 4, segments: ["premium", "hiphop"], img: "/img/bp/crowd.jpg",
    ro: "Upgrade Golden Circle (1 zi)", en: "Golden Circle upgrade (1 day)",
    dro: "În fața scenei principale.", den: "Right in front of the main stage." },
  { id: "nb_hype", festival_id: "nibiru", scope: "festival", kind: "experience", track: "both", base_cost: 1, segments: ["squad", "students"], img: "/img/nibiru/58.jpg",
    ro: "Tură gratuită la Hype Play", en: "Free Hype Play session",
    dro: "Pentru tine și gașcă.", den: "For you and your crew." },
  { id: "nb_beer", festival_id: "nibiru", scope: "festival", kind: "food", amount: 40, category: "food", track: "both", base_cost: 1, segments: ["foodies"], img: "/img/nibiru/56.jpg",
    ro: "2 drinks la The Beer Garden", en: "2 drinks at The Beer Garden",
    dro: "40 lei pe brățară, categoria food & drinks.", den: "40 lei on your wristband, food & drinks." },
  { id: "x_bp2nb", festival_id: "nibiru", scope: "cross", pay_from: "bp", kind: "ticket", track: "both", base_cost: 4, segments: ["squad", "ravers"], img: "/img/nibiru/5.jpg",
    ro: "Cross: bilet Nibiru plătit cu coins Beach, Please!", en: "Cross: Nibiru ticket paid with Beach, Please! coins",
    dro: "Ai adus prieteni la BP? Mergi gratis la Nibiru.", den: "Brought friends to BP? Go to Nibiru for free." },
  { id: "x_nb2bp", festival_id: "bp", scope: "cross", pay_from: "nibiru", kind: "upgrade", track: "both", base_cost: 2, segments: ["squad", "premium"], img: "/img/bp/crowd.jpg",
    ro: "Cross: Fast Lane la BP cu coins Nibiru", en: "Cross: BP Fast Lane with Nibiru coins",
    dro: "Coins câștigate la Nibiru, folosite la Beach, Please!", den: "Coins earned at Nibiru, spent at Beach, Please!" },
  { id: "all_fastlane", festival_id: "all", scope: "all", kind: "upgrade", track: "holder", base_cost: 3, segments: ["premium", "squad"], img: "/img/nibiru/62.jpg",
    ro: "Crew Pass: Fast Lane la ambele festivaluri", en: "Crew Pass: Fast Lane at both festivals",
    dro: "Intri primul, oriunde.", den: "Skip the line, everywhere." },
  { id: "all_meet", festival_id: "all", scope: "all", kind: "experience", track: "both", base_cost: 2, segments: ["hiphop", "premium"], img: "/img/artists/yeat-2027.jpg",
    ro: "Tragere meet & greet cu artistul votat", en: "Meet & greet raffle with your voted artist",
    dro: "Fiecare intrare e un bilet la tragere.", den: "Each entry is one raffle ticket." },
  { id: "all_crewdrop", festival_id: "all", scope: "all", kind: "merch", track: "both", base_cost: 3, segments: ["hiphop", "students"], img: "/img/bp/basketball.jpg",
    ro: "Crew drop: tricou exclusiv", en: "Crew drop: exclusive tee",
    dro: "Ediție limitată, doar pentru crew.", den: "Limited run, crew only." },
];

// Question bank for the QR entry. `festival` says which app asks it (null: both apps).
// Beach, Please! asks its artist question, then the genre; Nibiru asks the genre first, then its own artist question.
// The artists below never played Beach, Please! (checked against the 2022–2027 line-ups), so the votes say who to book next.
// Photos: Wikimedia Commons (free licences), credits in public/img/artists/CREDITS.md.
export const QUESTIONS = [
  {
    id: "q_artist", festival: "bp", active: 1, sort: 1,
    ro: "Pe cine vrei să vezi anul viitor la Beach, Please!?", en: "Who do you want to see next year at Beach, Please!?",
    options: [
      { id: "kendrick", ro: "Kendrick Lamar", en: "Kendrick Lamar", img: "/img/artists/kendrick-lamar.jpg" },
      { id: "drake", ro: "Drake", en: "Drake", img: "/img/artists/drake.jpg" },
      { id: "tyler", ro: "Tyler, The Creator", en: "Tyler, The Creator", img: "/img/artists/tyler-the-creator.jpg" },
      { id: "metro", ro: "Metro Boomin", en: "Metro Boomin", img: "/img/artists/metro-boomin.jpg" },
      { id: "doechii", ro: "Doechii", en: "Doechii", img: "/img/artists/doechii.jpg" },
    ],
  },
  {
    id: "q_genre", festival: null, active: 1, sort: 2,
    ro: "Pentru ce gen de muzică ai merge la un festival?", en: "Which music would get you to a festival?",
    options: [
      { id: "hiphop", ro: "Hip-hop / Trap", en: "Hip-hop / Trap", img: "/img/genres/hiphop.jpg" },
      { id: "techno", ro: "Techno / EDM", en: "Techno / EDM", img: "/img/genres/techno.jpg" },
      { id: "house", ro: "House / Afro", en: "House / Afro", img: "/img/genres/house.jpg" },
      { id: "pop", ro: "Pop / Latin", en: "Pop / Latin", img: "/img/genres/pop.jpg" },
      { id: "other", ro: "Altele: rock, indie…", en: "Other: rock, indie…", img: "/img/genres/other.jpg" },
    ],
  },
  {
    id: "q_artist_nb", festival: "nibiru", active: 1, sort: 3,
    ro: "Pe cine vrei să vezi anul viitor la Nibiru?", en: "Who do you want to see next year at Nibiru?",
    options: [
      { id: "fredagain", ro: "Fred again..", en: "Fred again..", img: "/img/artists/fred-again.jpg" },
      { id: "peggygou", ro: "Peggy Gou", en: "Peggy Gou", img: "/img/artists/peggy-gou.jpg" },
      { id: "badbunny", ro: "Bad Bunny", en: "Bad Bunny", img: "/img/artists/bad-bunny.jpg" },
      { id: "imaginedragons", ro: "Imagine Dragons", en: "Imagine Dragons", img: "/img/artists/imagine-dragons.jpg" },
      { id: "straykids", ro: "Stray Kids", en: "Stray Kids", img: "/img/artists/stray-kids.jpg" },
    ],
  },
  {
    id: "q_artist_ro", festival: "bp", active: 0, sort: 4,
    ro: "Ce artist român vrei pe scena mare?", en: "Which Romanian artist do you want on the main stage?",
    options: [
      { id: "rava", ro: "Rava", en: "Rava", img: "/img/artists/Rava.jpg" },
      { id: "puya", ro: "Puya", en: "Puya", img: "/img/artists/Puya.jpg" },
      { id: "deliric", ro: "Deliric", en: "Deliric", img: "/img/artists/Deliric.jpg" },
      { id: "satra", ro: "Șatra B.E.N.Z.", en: "Șatra B.E.N.Z.", img: "/img/artists/satra-benz.jpg" },
      { id: "ukboys", ro: "UK Boys", en: "UK Boys", img: "/img/artists/uk-boys.webp" },
    ],
  },
  {
    id: "q_nibiru", festival: "nibiru", active: 0, sort: 5,
    ro: "Ce festival Nibiru te tentează?", en: "Which Nibiru festival tempts you?",
    options: [
      { id: "galaxia", ro: "Galaxia", en: "Galaxia", img: "/img/nibiru/19.jpg" },
      { id: "nebula", ro: "Nebula X", en: "Nebula X", img: "/img/nibiru/24.jpg" },
      { id: "rock", ro: "Rock Days", en: "Rock Days", img: "/img/nibiru/22.jpg" },
      { id: "kpop", ro: "K-Pop Days", en: "K-Pop Days", img: "/img/nibiru/23.jpg" },
      { id: "stardust", ro: "Stardust", en: "Stardust", img: "/img/nibiru/20.jpg" },
    ],
  },
  {
    id: "q_perk", festival: null, active: 0, sort: 6,
    ro: "Ce te-ar convinge să vii cu gașca?", en: "What would get your crew to come?",
    options: [
      { id: "food", ro: "Mâncare & drinks", en: "Food & drinks", img: "/img/bp/essence.jpg" },
      { id: "fastlane", ro: "Fast Lane", en: "Fast Lane", img: "/img/nibiru/62.jpg" },
      { id: "merch", ro: "Merch", en: "Merch", img: "/img/bp/basketball.jpg" },
      { id: "vip", ro: "VIP / Golden Circle", en: "VIP / Golden Circle", img: "/img/bp/crowd.jpg" },
      { id: "cross", ro: "Bilet la alt festival", en: "Ticket to another festival", img: "/img/nibiru/5.jpg" },
    ],
  },
];
// The order each app asks its questions in: Nibiru starts with the music style, Beach, Please! with the artist.
export const FESTIVAL_IDS = ["bp", "nibiru"];
export function questionsFor(questions, festival) {
  const fit = questions.filter((q) => !q.festival || !festival || q.festival === festival);
  const own = (q) => (q.festival ? 0 : 1);
  if (festival === "nibiru") return fit.sort((a, b) => own(b) - own(a) || a.sort - b.sort);
  return fit.sort((a, b) => own(a) - own(b) || a.sort - b.sort);
}

// Ad audience profiles. Seed stats are illustrative.
export const SEGMENTS = [
  { id: "hiphop", ro: "Fani hip-hop", en: "Hip-hop heads", affinity: "bp", prefers: ["ticket", "merch"], spend: 9200, impressions: 410000, clicks: 9800, joins: 1460, purchases: 402 },
  { id: "ravers", ro: "Techno & house", en: "Techno & house ravers", affinity: "nibiru", prefers: ["ticket", "upgrade"], spend: 7400, impressions: 300000, clicks: 6100, joins: 910, purchases: 233 },
  { id: "foodies", ro: "Foodies & chill", en: "Foodies & chill", affinity: "bp", prefers: ["food", "credit"], spend: 3900, impressions: 210000, clicks: 4700, joins: 820, purchases: 121 },
  { id: "squad", ro: "Organizatori de gașcă", en: "Squad planners", affinity: "nibiru", prefers: ["experience", "upgrade"], spend: 5100, impressions: 180000, clicks: 5200, joins: 1010, purchases: 318 },
  { id: "students", ro: "Studenți, buget mic", en: "Students on a budget", affinity: "bp", prefers: ["food", "ticket"], spend: 4300, impressions: 260000, clicks: 7900, joins: 1290, purchases: 205 },
  { id: "premium", ro: "Premium / VIP", en: "Premium / VIP", affinity: "bp", prefers: ["upgrade", "experience"], spend: 6100, impressions: 90000, clicks: 1700, joins: 260, purchases: 96 },
];

// The genre answer refines the taste profile when no ad segment came in.
export const GENRE_SEGMENT = { hiphop: "hiphop", techno: "ravers", house: "ravers", pop: "squad", other: "students" };
// Where each taste fits best.
export const GENRE_FIT = {
  hiphop: { festival_id: "bp", slot_id: null },
  techno: { festival_id: "nibiru", slot_id: "nebula" },
  house: { festival_id: "nibiru", slot_id: "stardust" },
  pop: { festival_id: "nibiru", slot_id: "galaxia" },
  other: { festival_id: "nibiru", slot_id: "rock" },
};

// National crew league: every crew member can play for a city. lon/lat place the city on the deck's map of Romania,
// w is how often simulated people come from there.
export const CITIES = [
  { id: "buc", ro: "București", en: "Bucharest", lon: 26.1, lat: 44.43, w: 30 },
  { id: "cluj", ro: "Cluj-Napoca", en: "Cluj-Napoca", lon: 23.6, lat: 46.77, w: 16 },
  { id: "iasi", ro: "Iași", en: "Iași", lon: 27.59, lat: 47.16, w: 12 },
  { id: "tm", ro: "Timișoara", en: "Timișoara", lon: 21.23, lat: 45.75, w: 11 },
  { id: "cta", ro: "Constanța", en: "Constanța", lon: 28.63, lat: 44.18, w: 10 },
  { id: "bv", ro: "Brașov", en: "Brașov", lon: 25.61, lat: 45.65, w: 9 },
  { id: "cv", ro: "Craiova", en: "Craiova", lon: 23.8, lat: 44.32, w: 6 },
  { id: "sb", ro: "Sibiu", en: "Sibiu", lon: 24.15, lat: 45.79, w: 6 },
];
export const cityById = (id) => CITIES.find((c) => c.id === id);
export const festivalById = (id) => FESTIVALS.find((f) => f.id === id);
export const HOST = { id: "host", code: "HACK", name: "HackStage Crew" };
