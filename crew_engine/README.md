# Crew Engine · Nibiru × Beach, Please!

Referral system for festivals: every friend you bring in is a **coin** in a shop (tickets, food on the wristband, merch, perks). The rewards change with what the festival needs right now, and an **AI engine (OpenAI)** decides which days get a boost and where the "refer this" ads go.

🇷🇴 [Română](#română) · 🇬🇧 [English](#english)

---

## Română

### Pornire rapidă (laptop în sala de hackathon)

```bash
cd crew_engine
npm install
cp .env.example .env      # pune OPENAI_API_KEY (opțional: fără cheie merge pe reguli)
npm run all               # Crew Engine 4180 + Beach, Please! 4178 + Nibiru 4179
```

`npm run all` pornește cele trei servere într-un singur terminal și le oprește pe toate la Control+C. Construiește interfața unei aplicații doar dacă lipsește `dist/` (`npm run all -- --build` le reconstruiește pe toate). Prima dată rulează `npm ci` și în `beach_please_clone` și `nibiru_clone`. `npm start` pornește doar Crew Engine.

În terminal apar linkurile. Telefoanele trebuie să fie pe același Wi-Fi ca laptopul.

| Ce | Link |
|---|---|
| Aplicația **Beach, Please!** | `http://<IP-LAN>:4178/` |
| Aplicația **Nibiru** | `http://<IP-LAN>:4179/` |
| **QR pentru sală** (prieten invitat de HackStage) | îl arată `/stage`; implicit duce la `http://<IP-LAN>:4178/?ref=HACK` (vezi mai jos) |
| Ecran mare / proiector | `http://<IP-LAN>:4180/stage` |
| Admin (PIN implicit `hackstage`) | `http://<IP-LAN>:4180/admin` |
| Contul meu (după ce ai intrat) | `http://<IP-LAN>:4180/me` |

Pagina `/stage` afișează chiar ea QR-ul. Taste: `1` `2` `3` `4` / săgeți = slide (4 = Chibi wall), `a` = auto-rotire, `r` = doar sala ↔ toate, `f` = fullscreen.

### În aplicațiile Beach, Please! și Nibiru

Sistemul nu e o aplicație separată pentru public: e construit în interfața celor două aplicații de festival.

- **Cum se leagă.** Serverul fiecărei aplicații are un proxy `/crew/*` către Crew Engine (`CREW_URL`, implicit `http://127.0.0.1:4180`). Telefonul vorbește doar cu aplicația deschisă.
- **Un singur cont crew.** Cookie-ul nu depinde de port, deci pe același host (IP-ul laptopului) contul, coins-urile, biletele și brățara sunt aceleași în Beach, Please! și în Nibiru.
- **Ce apare în fiecare aplicație** (RO/EN, în stilul ei):
  - linkul `?ref=COD` deschide invitația, cele 2 întrebări cu poze și recomandarea AI. Dacă recomandarea e pentru celălalt festival, un buton duce în cealaltă aplicație;
  - checkout-ul biletelor (Beach, Please!: zilele 1–5; Nibiru: festivalurile din Arena) arată cât s-a vândut și boost-ul zilei, primește codul crew și aplică reducerea calculată de engine;
  - pe acasă: banda cu boost-ul, cardul Crew (cod, coins, traseu) și cardul către celălalt festival;
  - Crew hub (creator sau Next Step), story + QR, postare cu caption scris de AI, Crew Shop și Wallet (bilete cu QR de check-in, brățara cu sold și vouchere).
- **Ce a rămas la fel.** API-urile vechi (`/api/v1`) merg în continuare. La Nibiru, evenimentele din Berărie și Promenadă folosesc checkout-ul vechi.
- **Unde duce QR-ul din sală.** Admin → Demo controls → „Unde duce QR-ul din sală”: Auto / Beach, Please! / Nibiru / Crew Engine. Auto înseamnă aplicația Beach, Please! dacă răspunde, altfel pagina Crew Engine `/j/HACK`. Alegerea rămâne și după resetarea datelor demo.
- **Dacă engine-ul e oprit**, aplicațiile merg mai departe și arată „Crew Engine nu răspunde” în locul cardurilor crew.

### Start your journey, conturi demo și chibi AI

Pe ecranul principal al ambelor aplicații, primul card e **„Start your journey”**:
1. **Contul crew**: un nume (opțional) și gata. Nu are parolă: rămâne pe telefonul respectiv. Cine are un cod de la un prieten îl scrie acolo.
2. **Chibi-ul 3D**: încarci o poză sau faci un selfie, alegi Beach, Please! sau Nibiru și accepți termenii. AI-ul face un personaj chibi 3D cu tine la festival. Durează cam 30–60 de secunde și devine poza de profil. Poza apare în crew hub, în lista de prieteni, pe cardul de story (imagine 1080×1920 cu QR, gata de pus pe Instagram), pe `/stage` (slide-ul **Chibi wall** și nodurile din rețea) și în admin.
3. **Gustul**: cele 2 întrebări cu poze.

La final, cardul de pe acasă arată profilul, coins-urile și ce poți lua din **Crew Shop** cu ele.

- **Conturi demo.** Pe același ecran există „Creator fără bilet” și „Am bilet · Next Step”. Contul e creat prin engine-ul real, cu prieteni simulați:
  - creatorul are o postare verificată, 3 prieteni care au cumpărat și reducerea de −10%;
  - holder-ul are bilet, brățară, 2 prieteni și perk-uri pe brățară.

  Coins-urile se pot cheltui imediat în shop.
- **Mai multe conturi pe un telefon.** „Conturi pe acest telefon” (Beach, Please!: jos în crew hub; Nibiru: în Profil): comuți între ele, faci unul nou sau încă un demo. Apar doar conturile deschise în acel browser.
- **Furnizorul AI.** Primul configurat câștigă:
  - **Higgsfield**, cu `HF_API_KEY_ID` + `HF_API_KEY_SECRET` (cheile se fac la open.higgsfield.ai; model implicit `alibaba/qwen-image-3/edit`);
  - **OpenAI** (`gpt-image-2`, cu `OPENAI_API_KEY`);
  - fără niciunul, oamenii pot alege doar un chibi din **galeria gata făcută** (12 personaje fictive, 6 BP + 6 Nibiru, din `public/img/chibi`, generate cu `scripts/make-chibis.mjs`).

  Admin → Demo controls → „Avatare chibi 3D (AI)” arată furnizorul activ și ultimele generări.
- **Confidențialitate.** Poza originală nu se scrie pe disc: e redusă în telefon la ≤1024 px (fără EXIF/locație), stă în memorie cât durează generarea și merge doar la furnizor. La Higgsfield, cererea cere retenția minimă (1 h) și e ștearsă imediat după rezultat. Se păstrează doar chibi-ul (în `data/avatars`), iar omul îl poate șterge oricând. Termenii (16+, poza e cu tine, ce se păstrează, unde apare) sunt în aplicație și trebuie acceptați înainte de generare.
- **Limite.** 5 chibi-uri pe zi de persoană și 300 pe eveniment (`AVATAR_USER_DAILY`, `AVATAR_DAILY_CAP`); 3 generări în paralel (`AVATAR_PARALLEL`); pozele de peste 4 MB sunt refuzate.

### Ce face, pe scurt

- **Intrare prin QR**: persoana devine „prieten invitat” și răspunde la 2 întrebări cu poze: artistul pe care vrea să-l vadă la anul la Beach, Please! (5 fețe) și genul preferat (5 imagini, inclusiv „altceva”). Primește apoi o recomandare de zi sau scenă (scrisă de AI), propriul cod și QR. Reducerea de 5% se aplică la prima comandă.
- **Două trasee de crew**
  - **Fără bilet (creator)**: își leagă contul de Instagram/TikTok și postează cu link, QR sau cod, tag-ul festivalului și `#reclamă`. Reward-urile se deblochează după **7 zile** de postare live. Nivelurile pentru reducerea la propriul bilet: 1 prieten = 5%, 2 = 7%, 3 = 10%. Prietenii folosesc codul chiar din prima zi.
  - **Cu bilet („Next Step”)**: merch −15% și 30 lei de mâncare încărcați direct pe **brățara cashless**, plus Fast Lane și tombolă backstage.
- **Coins = monedă**: un prieten care cumpără aduce 1 coin × boost-ul zilei pe care a cumpărat-o (1×, 2× sau 3×). În shop sunt trei tipuri de reward:
  - **per festival**: plătești cu coins de la același festival;
  - **cross**, Nibiru ↔ Beach Please: coins de la un festival cumpără la celălalt;
  - **all festivals**: orice coins.
- **Reward-uri dinamice**: zilele sub-vândute primesc boost, iar biletele pe acele zile costă mai puțini coins. Utilizatorul vede mereu textul „acum e X, se poate schimba”.
- **AI (OpenAI)** citește vânzările pe zile, rezultatele pe segmente de ads (CPA, CTR, conversie) și voturile din sală. Apoi propune:
  - boost-uri pe zile;
  - costuri de reward;
  - împărțirea bugetului de ads pe segmente și canale, cu hook-uri RO/EN.
  
  Adminul apasă **Aplică**. AI-ul mai scrie caption-uri pentru postări, verifică brand-safety pe postări și scrie mesajul de bun venit. Dacă AI-ul nu răspunde, un motor de reguli face același lucru, așa că demo-ul nu se blochează.

### Scenariu demo (~5 minute)

1. Proiectorul arată `/stage`, iar oamenii din sală scanează QR-ul. Voturile, contoarele și rețeaua de referral se actualizează live.
2. Pe telefon: votezi, apoi **Cumpără** (plată simulată). Codul HACK primește coins *în așteptare*, pentru că postarea gazdei nu are încă 7 zile.
3. În admin, din bara de sus, dai **+7 zile**. Verificatorul validează postarea și coins-urile devin disponibile.
4. **Wallet gazdă (HACK)** te loghează ca gazdă (10 coins după +7 zile):
   - în **Shop** iei întâi un bilet de zi; pe ziua cu boost 3× costă 2 coins în loc de 4, iar biletul vine cu brățara cashless;
   - apoi iei voucherul de mâncare de 30 lei (1 coin), care se încarcă direct pe brățară;
   - din admin, la **Brățări / POS**, faci o plată de 45 lei la mâncare: cuponul scade 30 lei, se plătesc 15 lei.
5. Admin → **AI Engine** → **Rulează AI Engine** (~10 s), apoi **Aplică planul live**. Boost-urile și costurile din shop se schimbă și apar live pe `/stage` și pe telefoane.
6. Din **Demo controls** simulezi prieteni sau vizitatori din ads, ca să se vadă cum crește graficul. **Resetează datele demo** readuce totul la început.

Datele de start (52 de persoane, 13 zile de istoric) sunt generate de motorul real, nu sunt desenate. Oamenii reali din sală apar primii și pot fi filtrați cu „Sala”.

### Configurare (`.env`)

| Variabilă | Implicit | Rol |
|---|---|---|
| `OPENAI_API_KEY` | – | Pornește AI-ul. Fără ea rulează doar regulile. |
| `OPENAI_MODEL` / `OPENAI_FALLBACK_MODEL` | `gpt-5.4-mini` / `gpt-4.1-mini` | Modelul principal și cel de rezervă |
| `ADMIN_PIN` | `hackstage` | PIN-ul pentru `/admin`. **Schimbă-l la deploy public.** |
| `PUBLIC_URL` | auto | URL-ul din QR-uri. Fără el se folosește IP-ul LAN sau domeniul pe care e deschisă pagina. |
| `BP_URL` / `NIBIRU_URL` | `http://<IP-LAN>:4178` / `:4179` în rețeaua locală | Adresele aplicațiilor de festival, pentru QR-ul din sală și linkurile între festivaluri. Setează-le la deploy public. |
| `CREW_URL` (în fiecare aplicație) | `http://127.0.0.1:4180` | Unde găsește proxy-ul `/crew` Crew Engine |
| `PORT` | `4180` | |
| `DB_FILE` | `data/crew.sqlite` | Baza de date SQLite (un singur fișier) |
| `AI_DISABLED=1` | – | Forțează doar regulile |
| `HF_API_KEY_ID` / `HF_API_KEY_SECRET` | – | Higgsfield pentru chibi (sau `HF_CREDENTIALS="id:secret"`). Cu ele, chibi-urile se fac pe Higgsfield. |
| `HF_MODEL` | `alibaba/qwen-image-3/edit` | Modelul Higgsfield (alternativ `xai/grok-imagine-image-2.0`) |
| `OPENAI_IMAGE_MODEL` | `gpt-image-2` | Modelul OpenAI pentru chibi când nu sunt chei Higgsfield (rezervă `gpt-image-1`) |
| `AVATAR_PROVIDER` | auto | `higgsfield`, `openai`, `mock` (teste) sau `none` (doar galeria) |
| `AVATAR_DIR` | lângă `DB_FILE`, în `avatars/` | Unde se salvează chibi-urile generate |
| `AVATAR_USER_DAILY` / `AVATAR_DAILY_CAP` / `AVATAR_PARALLEL` | `5` / `300` / `3` | Limitele de generare |

### Deploy

**Link public rapid din laptop** (Cloudflare Tunnel, fără cont):
```bash
npm start            # într-un terminal
npm run tunnel       # în altul → https://<ceva>.trycloudflare.com
```
Deschide `/stage` pe linkul `trycloudflare`, ca QR-ul să folosească acel domeniu. Poți și să setezi `PUBLIC_URL` în `.env`.

**Docker** (oriunde):
```bash
docker build -t crew-engine .
docker run -p 8080:8080 --env-file .env -v crew-data:/data crew-engine
```

**Render.com**: New → Blueprint → alegi repo-ul (folosește `render.yaml`). Pui `OPENAI_API_KEY` în dashboard. PIN-ul de admin e generat automat și îl găsești la Environment. Baza de date stă pe discul `/data`.

Merge oriunde rulează Node 22.13+ sau un container (Railway, Fly.io, un VPS). Ai nevoie de **un singur proces** și un disc persistent pentru `DB_FILE`.

**Cu aplicațiile de festival online:** fiecare aplicație are nevoie de propria adresă publică și de `CREW_URL` către engine. În engine setezi `BP_URL` și `NIBIRU_URL`. Dacă aplicațiile sunt pe domenii diferite (de exemplu câte un tunel pentru fiecare port), contul crew nu se mai împarte automat între ele: fiecare domeniu are cookie-ul lui. Ca un cont să fie același peste tot, servește-le pe același domeniu, pe căi diferite.

### Teste

```bash
npm test     # 13 teste end-to-end pe servere reale cu DB temporară
```

Testele acoperă:
- scanare QR → vot → cumpărare → coins în așteptare → +7 zile → deblocare;
- creator: niveluri, verificarea postării, plata cu coins de la alt festival;
- holder: perk-uri pe brățară, plată la POS, refund (care anulează reward-ul);
- blocarea auto-referral-ului și a dublului referral, protecție admin și CSRF;
- planul AI (pe reguli) aplicat, simulări;
- cu toate cele trei aplicații pornite: QR-ul din sală duce în aplicația aleasă; un prieten cumpără în Beach, Please! cu −5% și același cont apare în Nibiru; un creator postează din Nibiru, iar coins-urile trec din așteptare în disponibile după 7 zile; proxy-ul păstrează CSRF-ul, imaginile și erorile; API-urile vechi merg în continuare; în aplicații: cont demo, chibi dintr-o poză de 300 KB trecută prin proxy, conturi pe același telefon. Aceste 5 teste sunt sărite dacă folderele aplicațiilor lipsesc (de exemplu în imaginea Docker).
- conturi demo (creator și holder) care pot cumpăra imediat din shop; comutarea între conturi doar pe telefonul lor; chibi: termeni obligatorii, poze invalide, limita de mărime, generare (cu furnizorul `mock`), alegere din galerie fără căi străine, ștergere.

### Ce e simulat (de spus juriului)

- **Plata** biletelor: nu e un procesator real. În producție ar fi Stripe sau un procesator local.
- **Verificarea Instagram/TikTok**: se verifică formatul linkului, codul sau linkul, hashtag-urile și disclosure-ul `#reclamă`, iar AI-ul face brand-safety pe text. Faptul că postarea a rămas online 7 zile e simulat cu ceasul demo. În producție ar fi Instagram Graph API sau TikTok Display API.
- **Brățara cashless**: portofel intern cu 100 lei demo și POS în admin.
- **Ads**: AI-ul face împărțirea bugetului și hook-urile. Clickurile vin din simulator, nu din Meta sau TikTok Ads.
- **Conturile demo** au prieteni simulați (aceiași ca la „Simulează prieteni”); coins-urile lor sunt câștigate prin regulile reale.
- Imaginile cu genuri muzicale și cele 12 chibi-uri din galerie (personaje fictive) sunt generate cu `gpt-image-2`. Fotografiile artiștilor și ale festivalurilor vin din clone-urile site-urilor din acest repo: **verificați drepturile înainte de orice folosire publică.**

---

## English

### Quick start (laptop in the hackathon room)

```bash
cd crew_engine
npm install
cp .env.example .env      # add OPENAI_API_KEY (optional: without it the rule engine runs)
npm run all               # Crew Engine 4180 + Beach, Please! 4178 + Nibiru 4179
```

`npm run all` starts all three servers in one terminal and stops them together on Ctrl+C. It builds an app's UI only when its `dist/` is missing (`npm run all -- --build` rebuilds all three). The first time, also run `npm ci` in `beach_please_clone` and `nibiru_clone`. `npm start` starts the Crew Engine alone.

The terminal prints the links. Phones must be on the same Wi-Fi as the laptop.

| What | URL |
|---|---|
| **Beach, Please!** app | `http://<LAN-IP>:4178/` |
| **Nibiru** app | `http://<LAN-IP>:4179/` |
| **Room QR** (friend invited by HackStage) | shown on `/stage`; by default it opens `http://<LAN-IP>:4178/?ref=HACK` (see below) |
| Big screen / projector | `http://<LAN-IP>:4180/stage` |
| Admin (default PIN `hackstage`) | `http://<LAN-IP>:4180/admin` |
| My account | `http://<LAN-IP>:4180/me` |

The `/stage` page shows the QR itself. Keys: `1` `2` `3` `4` / arrows = slide (4 = Chibi wall), `a` = auto-rotate, `r` = room only ↔ all, `f` = fullscreen.

### Inside the Beach, Please! and Nibiru apps

The public doesn't get a separate app: the system is built into the two festival apps.

- **How they connect.** Each app's server proxies `/crew/*` to the Crew Engine (`CREW_URL`, default `http://127.0.0.1:4180`). The phone only talks to the app it opened.
- **One crew account.** Cookies ignore ports, so on the same host (the laptop's IP) the account, coins, tickets and wristband are the same in Beach, Please! and Nibiru.
- **What each app shows** (RO/EN, in its own look):
  - a `?ref=CODE` link opens the invite, the 2 photo questions and the AI recommendation. If the recommendation is for the other festival, a button opens the other app;
  - ticket checkout (Beach, Please!: days 1–5; Nibiru: the Arena festivals) shows how full each day is and its boost, takes a crew code and applies the discount the engine computes;
  - on the home screen: the boost ticker, the Crew card (code, coins, track) and a card for the other festival;
  - the Crew hub (creator or Next Step), story + QR, posting with an AI-written caption, the Crew Shop and the Wallet (tickets with a check-in QR, the wristband with its balance and vouchers).
- **What stayed the same.** The apps' old APIs (`/api/v1`) still work. In Nibiru, Beer Garden and Promenade events keep the old checkout.
- **Where the room QR goes.** Admin → Demo controls → "Where the room QR leads": Auto / Beach, Please! / Nibiru / Crew Engine. Auto means the Beach, Please! app if it responds, otherwise the Crew Engine page `/j/HACK`. The choice survives a demo-data reset.
- **If the engine is down**, the apps keep working and show "Crew Engine isn't responding" instead of the crew cards.

### Start your journey, demo accounts and AI chibis

The first card on both apps' home screen is **"Start your journey"**:
1. **The crew account**: a name (optional) and that's it. There is no password: the account stays on that phone. Anyone with a friend's code types it there.
2. **The 3D chibi**: upload a photo or take a selfie, pick Beach, Please! or Nibiru and accept the terms. The AI makes a 3D chibi of you at the festival in about 30–60 seconds, and it becomes your profile picture. It shows up in the crew hub, the friends list, the story card (a 1080×1920 image with your QR, ready for Instagram), on `/stage` (the **Chibi wall** slide and the network nodes) and in admin.
3. **Taste**: the 2 photo questions.

Afterwards, the home card shows your profile, your coins and what they get you in the **Crew Shop**.

- **Demo accounts.** The same screen offers "Creator, no ticket" and "Got a ticket · Next Step". The account is built through the real engine, with simulated friends:
  - the creator has a verified post, 3 friends who bought and the −10% discount;
  - the holder has a ticket, a wristband, 2 friends and perks on the wristband.

  The coins can be spent in the shop right away.
- **Several accounts on one phone.** "Accounts on this phone" (Beach, Please!: bottom of the crew hub; Nibiru: Profile): switch between them, make a new one or another demo. Only accounts opened in that browser are listed.
- **AI provider.** The first one configured wins:
  - **Higgsfield**, with `HF_API_KEY_ID` + `HF_API_KEY_SECRET` (create the keys at open.higgsfield.ai; default model `alibaba/qwen-image-3/edit`);
  - **OpenAI** (`gpt-image-2`, with `OPENAI_API_KEY`);
  - with neither, people can only pick from the **ready-made gallery** (12 fictional characters, 6 BP + 6 Nibiru, in `public/img/chibi`, made with `scripts/make-chibis.mjs`).

  Admin → Demo controls → "3D chibi avatars (AI)" shows the active provider and the latest generations.
- **Privacy.** The original photo is never written to disk: the phone scales it to ≤1024 px (dropping EXIF and location), it stays in memory for the length of the job and goes only to the provider. On Higgsfield the request asks for the minimum retention (1 h) and is deleted as soon as the result is saved. Only the chibi is kept (in `data/avatars`), and its owner can delete it at any time. The terms (16+, the photo is of you, what is kept, where it shows) are in the app and must be accepted before generating.
- **Limits.** 5 chibis per person per day and 300 per event (`AVATAR_USER_DAILY`, `AVATAR_DAILY_CAP`); 3 generations in parallel (`AVATAR_PARALLEL`); photos over 4 MB are refused.

### What it does

- **QR entry**: the visitor becomes a "referred friend" and answers 2 photo questions: the artist they want at Beach, Please! next year (5 faces) and their favourite genre (5 images, including "other"). They then get an AI-written day or stage recommendation, their own code and QR. The 5% discount applies to their first order.
- **Two crew tracks**
  - **No ticket (creator)**: links Instagram/TikTok and posts with a link, QR or code, the festival tag and `#ad`. Rewards unlock after the post has been live for **7 days**. Tiers for the creator's own ticket: 1 friend = 5%, 2 = 7%, 3 = 10%. Friends can use the code from day one.
  - **Ticket holder ("Next Step")**: merch −15% and 30 lei of food loaded straight onto the **cashless wristband**, plus Fast Lane and a backstage raffle.
- **Coins as currency**: a friend who buys earns the referrer 1 coin × the boost of the day they bought (1×, 2× or 3×). The shop has three reward types:
  - **per festival**: paid with coins from the same festival;
  - **cross**, Nibiru ↔ Beach Please: coins from one festival buy at the other;
  - **all festivals**: any coins.
- **Dynamic rewards**: under-selling days get boosted, and tickets for those days cost fewer coins. Users always see "it's X now and may change".
- **AI (OpenAI)** reads sales per day, ad-segment results (CPA, CTR, conversion) and room votes. It then proposes:
  - day boosts;
  - reward costs;
  - the ad budget split across segments and channels, with RO/EN hooks.
  
  The admin clicks **Apply**. The AI also writes post captions, brand-safety checks posts and writes the welcome line. If the AI doesn't respond, a rule engine does the same job, so the demo never stalls.

### Demo script (~5 min)

1. The projector shows `/stage` and people in the room scan the QR. Votes, counters and the referral network update live.
2. On a phone: vote, then **Buy** (simulated payment). Code HACK earns *pending* coins, because the host's post isn't 7 days old yet.
3. In admin, use **+7 days** in the top bar. The verifier validates the post and the coins become available.
4. **Host wallet (HACK)** logs you in as the host (10 coins after +7 days):
   - in the **Shop**, get a day ticket first; on the 3×-boosted day it costs 2 coins instead of 4, and the ticket comes with the cashless wristband;
   - then get the 30 lei food voucher (1 coin), which loads straight onto the wristband;
   - in admin, under **Wristbands / POS**, charge 45 lei for food: the coupon takes off 30 lei and 15 lei is paid.
5. Admin → **AI Engine** → **Run AI Engine** (~10 s), then **Apply plan live**. Boosts and shop prices change live on `/stage` and on phones.
6. Use **Demo controls** to simulate friends or ad visitors so the charts move. **Reset demo data** starts over.

The seed data (52 people, 13 days of history) is produced by the real engine, not drawn. Real room visitors are listed first and can be filtered with "Room".

### Configuration (`.env`)

| Variable | Default | Purpose |
|---|---|---|
| `OPENAI_API_KEY` | – | Turns on the AI. Without it, only the rules run. |
| `OPENAI_MODEL` / `OPENAI_FALLBACK_MODEL` | `gpt-5.4-mini` / `gpt-4.1-mini` | Primary and fallback model |
| `ADMIN_PIN` | `hackstage` | PIN for `/admin`. **Change it for public deploys.** |
| `PUBLIC_URL` | auto | Base URL in QR codes. Without it, the LAN IP or the domain the page was opened on is used. |
| `BP_URL` / `NIBIRU_URL` | `http://<LAN-IP>:4178` / `:4179` on a local network | Where the festival apps live, for the room QR and cross-festival links. Set them for public deploys. |
| `CREW_URL` (in each app) | `http://127.0.0.1:4180` | Where the app's `/crew` proxy finds the Crew Engine |
| `PORT` | `4180` | |
| `DB_FILE` | `data/crew.sqlite` | SQLite database (a single file) |
| `AI_DISABLED=1` | – | Forces rules only |
| `HF_API_KEY_ID` / `HF_API_KEY_SECRET` | – | Higgsfield for chibis (or `HF_CREDENTIALS="id:secret"`). With them set, chibis are made on Higgsfield. |
| `HF_MODEL` | `alibaba/qwen-image-3/edit` | Higgsfield model (alternative: `xai/grok-imagine-image-2.0`) |
| `OPENAI_IMAGE_MODEL` | `gpt-image-2` | OpenAI model for chibis when there are no Higgsfield keys (fallback `gpt-image-1`) |
| `AVATAR_PROVIDER` | auto | `higgsfield`, `openai`, `mock` (tests) or `none` (gallery only) |
| `AVATAR_DIR` | next to `DB_FILE`, in `avatars/` | Where generated chibis are stored |
| `AVATAR_USER_DAILY` / `AVATAR_DAILY_CAP` / `AVATAR_PARALLEL` | `5` / `300` / `3` | Generation limits |

### Deploy

**Quick public link from the laptop** (Cloudflare quick tunnel, no account):
```bash
npm start            # terminal 1
npm run tunnel       # terminal 2 → https://<something>.trycloudflare.com
```
Open `/stage` on the `trycloudflare` URL so the QR uses that domain, or set `PUBLIC_URL`.

**Docker**:
```bash
docker build -t crew-engine .
docker run -p 8080:8080 --env-file .env -v crew-data:/data crew-engine
```

**Render.com**: New → Blueprint → pick the repo (it uses `render.yaml`). Set `OPENAI_API_KEY` in the dashboard. The admin PIN is generated for you and shown under Environment. The database lives on the `/data` disk.

It runs anywhere with Node 22.13+ or a container (Railway, Fly.io, a VPS). You need **a single process** and a persistent disk for `DB_FILE`.

**With the festival apps online:** each app needs its own public address and a `CREW_URL` pointing at the engine; on the engine, set `BP_URL` and `NIBIRU_URL`. If the apps sit on different domains (for example one tunnel per port), the crew account is no longer shared between them, because each domain has its own cookie. To keep one account everywhere, serve them from one domain on different paths.

### Tests

`npm test` runs 13 end-to-end tests against real servers with a temporary database. They cover:
- QR scan → vote → purchase → pending coins → +7 days → unlock;
- creator: tiers, post verification, paying with coins from the other festival;
- holder: wristband perks, POS charge, refund (which voids the reward);
- blocking self-referral and double referral, admin and CSRF protection;
- an AI (rules) plan being applied, and the simulators;
- with all three apps running: the room QR opens the chosen app; a friend buys in Beach, Please! with 5% off and the same account shows up in Nibiru; a creator posts from Nibiru and the coins move from pending to available after 7 days; the proxy keeps CSRF, images and errors intact; the old app APIs still work; inside the apps: a demo account, a chibi from a 300 KB photo through the proxy, several accounts on one phone. These 5 tests are skipped when the app folders are missing (for example inside the Docker image).
- demo accounts (creator and holder) that can buy in the shop right away; switching accounts only on their own phone; chibis: required terms, bad photos, the size limit, generation (with the `mock` provider), gallery picks that refuse foreign paths, deletion.

### What is simulated (tell the jury)

- **Payments**: no real processor. In production this would be Stripe or a local processor.
- **Instagram/TikTok verification**: the link format, code or link, hashtags and `#ad` disclosure are checked, and the AI brand-safety checks the text. The post staying live for 7 days is simulated with the demo clock. In production this would use the Instagram Graph API or TikTok Display API.
- **Cashless wristband**: an internal wallet with 100 lei of demo balance, plus a POS in admin.
- **Ads**: the AI does the budget split and hooks. Clicks come from the simulator, not from Meta or TikTok Ads.
- **Demo accounts** have simulated friends (the same as "Simulate friends"); their coins are earned through the real rules.
- Genre images and the 12 gallery chibis (fictional characters) were generated with `gpt-image-2`. Artist and festival photos come from the site clones in this repo: **check the rights before any public use.**

### Layout

```
server/   Express 5 API, SQLite (node:sqlite), engine, AI, seed, simulator, avatars (chibi), accounts (demo, per phone)
src/      React 19 app: Join (QR), Me (crew/post/shop/wallet), Stage, Admin
public/   images, font
test/     end-to-end tests (node --test)
scripts/  start-all.mjs: engine + both festival apps (npm run all); make-chibis.mjs: the gallery chibis
```
