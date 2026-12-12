const $ = (s) => document.querySelector(s),
  params = new URLSearchParams(location.search);
let bp = params.get("brand") === "bp",
  i = Number(location.hash.slice(1)) || 0;
let s, link;
function reset(first = false) {
  s = {
    artist: -1,
    goal: -1,
    crew: 0,
    mission: 0,
    claimed: [],
    xp: [0, 0, 0, 0],
    paid: false,
    joined: false,
    shared: false,
    n: 0,
    mode: 0,
    rate: 40,
    cost: 12,
    margin: 70,
  };
  if (!first) go(0);
}
const regions = ["București", "Cluj", "Constanța", "Iași"],
  scores = [1270, 1410, 1350, 1190];
const missions = [
  "Pune un story cu tagul brandului",
  "Invită 3 prieteni care cumpără",
  "Publică un clip de 10 secunde cu gașca",
  "Arată într-un story artistul votat",
  "Convinge un prieten să răspundă la sondaj",
];
const points = [40, 180, 60, 40, 15];
const btn = (text, action, cls = "cta") =>
  '<button class="' + cls + '" onclick="' + action + '">' + text + "</button>";
const next = (text, action = "go(i+1)") => btn(text, action);
const box = (title, text) =>
  '<div class="box"><h3>' + title + "</h3><p>" + text + "</p></div>";
const row = (a, b) =>
  '<div class="row"><b>' + a + "</b><strong>" + b + "</strong></div>";
const bar = (n) => '<div class="bar"><i style="width:' + n + '%"></i></div>';
function choices(list, key, tags = false) {
  return (
    '<div class="' +
    (tags ? "tags" : "") +
    '">' +
    list
      .map((x, j) =>
        btn(
          x,
          "pick(&quot;" + key + "&quot;," + j + ")",
          (tags ? "" : "option") + (s[key] === j ? " on" : ""),
        ),
      )
      .join("") +
    "</div>"
  );
}
function pick(key, j) {
  s[key] = s[key] === j && !["crew", "mode"].includes(key) ? -1 : j;
  render();
}
function go(j) {
  if (j === 10) return reset();
  i = (j + 10) % 10;
  history.replaceState(null, "", "#" + i);
  render();
  scrollTo(0, 0);
}
function brand(v) {
  bp = v;
  history.replaceState(null, "", "?brand=" + (v ? "bp" : "nibiru"));
  reset();
}
function draw() {
  s.mission = (s.mission + 1 + Math.floor(Math.random() * 4)) % 5;
  render();
}
function claim() {
  if (!s.claimed.includes(s.mission)) {
    s.claimed.push(s.mission);
    s.xp[s.crew] += points[s.mission];
  }
  render();
}
async function copy(b) {
  try {
    await navigator.clipboard.writeText(link);
    b.textContent = "Link copiat ✓";
  } catch {
    const t = document.createElement("input");
    t.value = link;
    b.after(t);
    t.select();
    if (document.execCommand("copy")) {
      t.remove();
      b.textContent = "Link copiat ✓";
    }
  }
}
function enter() {
  const input = $("#code");
  if (input.value.trim().toUpperCase() !== (bp ? "ALI-BP" : "ALI-NBR")) {
    input.setCustomValidity("Folosește codul demo afișat.");
    input.reportValidity();
    return;
  }
  s.joined = true;
  go(3);
}
function render() {
  const name = bp ? "Beach, Please!" : "Nibiru",
    other = bp ? "Nibiru" : "Beach, Please!",
    code = bp ? "ALI-BP" : "ALI-NBR",
    price = bp ? 750 : 399;
  const pics = bp
    ? ["public.jpg", "essence.jpg", "basketball.jpg"]
    : ["62.jpg", "17.jpg", "60.jpg"];
  const artists = bp
    ? ["Travis Scott", "Central Cee", "Don Toliver"]
    : ["Black Coffee", "Tiësto", "Peggy Gou"];
  const goals = [
    "Reduceri la mâncare",
    "Experiențe cu gașca",
    "Acces la alte evenimente",
  ];
  const artist = artists[s.artist] || "artistul preferat";
  const rewards = bp
    ? ["10% la un meniu", "Acces rapid cu gașca", "25 lei la Nibiru"]
    : ["10% la food court", "O tură la Hype Play", "30 lei la Beach, Please!"];
  const reward = rewards[s.goal] || "10% la apă",
    condition =
      [
        "Minimum 50 lei, maximum 8 lei.",
        "După 3 prieteni confirmați, în limita locurilor.",
        bp
          ? "La un concert de minimum 250 lei."
          : "La un abonament de minimum 600 lei.",
      ][s.goal] || "Maximum 3 lei la o achiziție de 20 lei.";
  const creator = bp
    ? "20 lei pentru primul abonament"
    : "15 lei pentru primul concert";
  const bonus = s.claimed.reduce((sum, j) => sum + points[j], 0);
  const table = regions
    .map((r, j) => [r, scores[j] + s.xp[j]])
    .sort((a, b) => b[1] - a[1]);
  const target = regions[s.crew];
  const story = [
    "Cine vine cu mine?",
    "Pe cine aducem pe scenă?",
    "Orașul meu vine la festival.",
  ][s.mode];
  const poster = (title, tag, img = 0) =>
    '<div class="poster" style="--img:url(assets/' +
    pics[img] +
    ')"><label>' +
    tag +
    "</label><b>" +
    title +
    "</b></div>";
  const direct = location.origin
    .replace("localhost", "172.20.10.13")
    .replace("127.0.0.1", "172.20.10.13");
  link =
    direct +
    location.pathname +
    "?brand=" +
    (bp ? "bp" : "nibiru") +
    "&ref=" +
    code +
    "#2";
  const qr = qrcode(0, "M");
  qr.addData(link);
  qr.make();
  const example =
    btn("Food", "s.goal=0;render()", "") +
    btn("Gașcă", "s.goal=1;render()", "") +
    btn("Cross-sell", "s.goal=2;render()", "");
  const gain = Math.round(((s.rate / 100) * s.margin - s.cost) * 100);
  const range = (title, key, max, suffix) =>
    '<div><div class="inputlabel">' +
    title +
    "<b>" +
    s[key] +
    suffix +
    '</b></div><input aria-label="' +
    title +
    '" type="range" min="0" max="' +
    max +
    '" value="' +
    s[key] +
    '" onchange="s.' +
    key +
    '=Number(this.value);render()"></div>';
  const slides = [
    [
      "01 / Înainte de bilet",
      "Primul fan poate fi <em>creator.</em>",
      "Ali încă nu are bilet. Își face un story pentru " +
        name +
        " și poate câștiga o reducere dacă un prieten cumpără.",
      "Schimbă brandul din bara de sus pentru a vedea celălalt traseu.",
      poster("Vii cu mine?", "CREW LEAGUE · 2027") +
        "<h2>Începe fără bilet.</h2><p>Ai nevoie doar de o idee pentru primul story. Noi îți dăm codul.</p>" +
        box("Prima ta recompensă", creator + " după prima vânzare validată.") +
        next("Creează un story →"),
    ],
    [
      "02 / UGC",
      "Un story devine <em>invitație.</em>",
      "Ali alege un mesaj și adaugă linkul în story. Prietenii intră prin link, QR sau cod.",
      "Scanarea deschide sondajul invitatului în aceeași rețea. Distribuirea pe social media este simulată.",
      choices(["Invitație", "Vot", "Oraș"], "mode", true) +
        poster(
          story,
          "@" + (bp ? "beachplease" : "nibiru") + " · " + code,
          s.mode,
        ) +
        '<div class="qrwrap"><div class="qr">' +
        qr.createSvgTag(4, 10) +
        "</div><div><h3>" +
        code +
        "</h3><p>Codul lui Ali</p>" +
        btn("Copiază link", "copy(this)", "box") +
        "</div></div>" +
        next("Simulează story-ul →", "s.shared=true;go(2)"),
    ],
    [
      "03 / Invitatul",
      "Două întrebări. <em>Atât.</em>",
      "Ana vine din story-ul lui Ali. Votează un artist și alege ce i-ar face experiența mai bună. Poate sări peste ambele întrebări.",
      "Voturile sunt sugestii pentru ediția viitoare. Artiștii din sondaj nu reprezintă un line-up confirmat.",
      "<label>Invitație de la Ali · " +
        code +
        '</label><input id="code" oninput="this.setCustomValidity(&quot;&quot;)" aria-label="Cod de invitație" value="' +
        code +
        '"><h2>Tu ce ai alege?</h2><h3>1. Pe cine vrei pe scenă?</h3>' +
        choices(artists, "artist") +
        "<h3>2. Ce avantaj preferi?</h3>" +
        choices(goals, "goal") +
        next("Vezi oferta mea →", "enter()") +
        btn("Sari peste întrebări", "s.goal=-1;s.artist=-1;enter()", ""),
    ],
    [
      "04 / Oferta Anei",
      "Preferința schimbă <em>oferta.</em>",
      "Motorul selectează un beneficiu după răspunsul Anei. Votul pentru artist personalizează conținutul pe care îl va vedea.",
      "Compară simulările<br>" + example,
      "<label>Selecția ta · " +
        name +
        "</label>" +
        poster(
          s.artist < 0 ? "Descoperă programul" : "Ai votat " + artist,
          "VOT PENTRU 2027",
          1,
        ) +
        "<h2>" +
        reward +
        "</h2><p>" +
        condition +
        "</p>" +
        box(
          "De ce această ofertă?",
          goals[s.goal] || "Ai sărit peste sondaj. Primești oferta standard.",
        ) +
        next("Vezi biletul →"),
    ],
    [
      "05 / Conversie",
      "O vânzare, <em>două beneficii.</em>",
      "Ana primește avantajul ales. Ali poate folosi voucherul la primul lui bilet. Un click singur nu deblochează bani.",
      "Pentru probă, confirmă achiziția. În producție, beneficiile rămân în așteptare până la validarea plății.",
      "<label>" +
        code +
        " · " +
        (s.paid ? "Confirmat" : "Comandă demo") +
        "</label><h2>" +
        name +
        "</h2>" +
        row(bp ? "Abonament GA" : "Concert · GA", price + " lei") +
        box("Ana · cumpărător", reward + ". " + condition) +
        box(
          "Ali · creator",
          creator + ", minimum " + (bp ? 500 : 200) + " lei.",
        ) +
        "<p>Fără plată reală. Cupoanele sunt pentru o achiziție ulterioară.</p>" +
        (s.paid
          ? next("Formează o echipă →")
          : next(
              "Confirmă achiziția demo",
              "s.paid=true;s.n=Math.max(1,s.n);render()",
            )),
    ],
    [
      "06 / Crew",
      "Din prieteni în <em>coechipieri.</em>",
      "Ali poate continua să invite oameni înainte să cumpere. Ana își poate începe propriul traseu cu un cod nou.",
      "Fiecare prieten contează o singură dată. Următoarele achiziții sunt simulări.",
      "<label>Echipa lui Ali</label><h2>" +
        target +
        " Crew</h2>" +
        choices(regions, "crew", true) +
        '<div class="amount">' +
        s.n +
        " / 3</div>" +
        bar((s.n / 3) * 100) +
        box(
          s.n === 3 ? "Bonus de grup deblocat" : "Obiectivul echipei",
          bp
            ? "Fotografie de grup la zona foto."
            : "O rundă de jocuri la Hype Play.",
        ) +
        "<p>" +
        [
          "Nicio achiziție încă.",
          "Ana a intrat în echipă.",
          "Ana și Vlad au intrat în echipă.",
          "Ana, Vlad și Mara au intrat în echipă.",
        ][s.n] +
        "</p>" +
        (s.n < 3
          ? next("Simulează un prieten +", "s.n++;s.paid=true;render()")
          : next("Intră în ligă →")),
    ],
    [
      "07 / Regional Crew",
      "Ce oraș urcă <em>pe primul loc?</em>",
      "Alege o regiune și trage o provocare. După verificare, punctele se adaugă echipei.",
      "Clasament ilustrativ. În demo poți simula verificarea fiecărei misiuni o singură dată.",
      choices(regions, "crew", true) +
        "<div>" +
        table
          .map(
            ([r, v], j) =>
              '<div class="row rank ' +
              (r === target ? "mine" : "") +
              '"><b>0' +
              (j + 1) +
              "　" +
              r +
              "</b><b>" +
              v +
              " XP</b></div>",
          )
          .join("") +
        "</div>" +
        box(
          "Misiunea zilei · +" + points[s.mission] + " XP",
          missions[s.mission] +
            (s.mission === 0 ? " @" + (bp ? "beachplease" : "nibiru") : ""),
        ) +
        btn("Altă provocare ↻", "draw()", "") +
        (s.claimed.includes(s.mission)
          ? next("Vezi beneficiile →")
          : next("Simulează validarea", "claim()")),
    ],
    [
      "08 / Cross-selling",
      "Următoarea oprire, <em>" + other + ".</em>",
      "Ana poate rămâne la " +
        name +
        " sau poate descoperi " +
        other +
        ". Sistemul propune o singură ofertă pentru următoarea achiziție.",
      "Alege o rută. Un eveniment cu locuri libere poate susține un stimulent mai mare decât unul aproape epuizat.",
      poster(other, "OFERTĂ PARTENERĂ", 2) +
        box(
          "În același brand",
          bp
            ? "Acces anticipat la presale 2028."
            : "10% la următorul concert, maximum 25 lei.",
        ) +
        box(
          "În celălalt brand",
          rewards[2] + ". " + (bp ? "Minimum 250 lei." : "Minimum 600 lei."),
        ) +
        next("Rămân la " + name, "s.route=name;go(8)") +
        btn("Descopăr " + other, "s.route=other;go(8)", ""),
    ],
    [
      "09 / Date pentru organizator",
      "Ce aflăm <em>dintr-un story?</em>",
      "Separăm interesul online de vânzările confirmate. Un vot ajută programarea artistică, iar o achiziție validează contribuția creatorului.",
      "Aceste valori reflectă doar scenariul local. Nu colectăm date din rețele sociale.",
      "<label>Raport demo · " +
        code +
        "</label><h2>Traseul lui Ali</h2>" +
        row("Story simulat", s.shared ? 1 : 0) +
        row("Invitat în onboarding", s.joined ? 1 : 0) +
        row("Achiziții atribuite", s.n) +
        row("Puncte din misiuni", bonus + " XP") +
        box("Votul Anei", artists[s.artist] || "Fără vot") +
        box("Preferința declarată", goals[s.goal] || "Nespecificată") +
        row("Ruta aleasă", s.route || "—") +
        next("Testează marja →"),
    ],
    [
      "10 / Economie",
      "Când merită <em>recompensa?</em>",
      "Pentru 100 de vânzări atribuite, estimăm câte au fost generate în plus. Din contribuția lor scădem costul ambelor recompense pentru toate cele 100.",
      "Simulare fără costuri fixe. Dacă rezultatul este negativ, reducem stimulentul sau oprim oferta.",
      '<label>100 de comenzi · ipoteze</label><h2>Contribuție estimată</h2><div class="amount">' +
        gain.toLocaleString("ro-RO") +
        " lei</div>" +
        range("Vânzări suplimentare", "rate", 100, "%") +
        range("Contribuție per bilet", "margin", 250, " lei") +
        range("Cost total cupoane / comandă", "cost", 80, " lei") +
        box(
          gain > 0 ? "Candidat pentru test" : "Oprește oferta",
          "Prag de rentabilitate la " +
            (s.margin
              ? ((100 * s.cost) / s.margin).toFixed(1) + "% incrementalitate."
              : "o marjă mai mare."),
        ) +
        next("Încearcă " + other + " →", "brand(!bp)"),
    ],
  ];
  i = slides[i] ? i : 0;
  const [topic, title, desc, more, html] = slides[i];
  document.body.classList.toggle("bp", bp);
  $("main").style.setProperty("--photo", "url(assets/" + pics[i % 3] + ")");
  $("#brands").innerHTML =
    btn("Nibiru", "brand(false)", bp ? "" : "active") +
    btn("Beach, Please!", "brand(true)", bp ? "active" : "");
  $("#topic").textContent = topic;
  $("h1").innerHTML = title;
  $("#desc").textContent = desc;
  $("#extra").innerHTML = more;
  $("#screen").innerHTML =
    '<div class="row"><img class="logo" alt="' +
    name +
    '" src="assets/logo.' +
    (bp ? "webp" : "svg") +
    '"><small>DEMO · ' +
    name +
    "</small></div>" +
    html;
  $("#counter").textContent = i + 1 + " / 10";
  $("nav").innerHTML = slides
    .map(
      ([t], j) =>
        '<button title="' +
        t +
        '" aria-label="' +
        t +
        '" class="' +
        (j <= i ? "done" : "") +
        '" onclick="go(' +
        j +
        ')"></button>',
    )
    .join("");
  $("#next").textContent = i === 9 ? "Reia ↺" : "Continuă →";
}
onkeydown = (e) => {
  if (
    e.target.tagName !== "INPUT" &&
    ["ArrowRight", "ArrowLeft"].includes(e.key)
  )
    go(i + (e.key === "ArrowRight" ? 1 : -1));
};
reset(true);
render();
