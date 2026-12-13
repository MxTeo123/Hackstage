# crew engine · pre-sale & hype AI engine

Proiectul echipei **Soft and Kraff** (Ay Ali Alexandru, Matei Teodor) pentru HackStage.

Crew Engine transformă fanii în canal de vânzare. Fiecare fan primește un cod și câștigă Crew Coins pentru prietenii care cumpără. Coins-urile se cheltuie în Crew Shop, pe bilete, mâncare pe brățară sau merch. Un AI urmărește vânzările pe fiecare zi sau eveniment. Unde ritmul e sub țintă, lansează singur oferte, challenge-uri și bătălii între orașe, cu buget limitat. Motorul e demonstrat în clone ale aplicațiilor Beach, Please! și Nibiru, dar merge la orice are locuri care expiră: concerte, party-uri, filme, meciuri.

## Linkuri live

| Ce | Link |
| --- | --- |
| Prezentarea | https://hackstage.ayalialexandru.com/deck (în engleză: https://hackstage.ayalialexandru.com/deck?lang=en) |
| Admin (PIN `0000`) | https://hackstage.ayalialexandru.com/admin, tab-ul „AI Radar & oferte” |
| Ecranul mare | https://hackstage.ayalialexandru.com/stage (tasta 5 = AI Radar) |
| Beach, Please! ca utilizator | https://bp.hackstage.ayalialexandru.com |
| Nibiru ca utilizator | https://nibiru.hackstage.ayalialexandru.com |

## Cum testezi

1. **Ca utilizator:** deschide Beach, Please! sau Nibiru pe telefon și apasă „Start your journey”. Îți faci contul crew și chibi-ul 3D, răspunzi la cele 2 întrebări, apoi vezi codul, coins-urile și Crew Shop-ul. Același cont apare în ambele aplicații.
2. **Prezentarea:** →/Space înainte, ← înapoi, **L** schimbă limba, **F** fullscreen, **N** notițele vorbitorului.
   - Slide-ul 14 (demo live): QR-urile pentru sală, cu voturile și oamenii care intră în timp real.
   - Slide-ul 17 (AI Radar): piața simulată pornește singură; **S** o oprește sau o repornește.
   - Slide-ul 18: cum se schimbă strategia la 110%.
3. **Panoul de control:** în Admin, tab-ul „AI Radar & oferte” arată radarul, ofertele lansate de AI, bugetul, ROI-ul și deciziile AI-ului.
4. **Înainte de pitch:** fiecare rulare a pieței simulate mută ceasul demo cu ~10 zile. Dă **Admin → Demo controls → Resetează datele demo** ca să pornești de la zero.

## Ce face AI-ul

- **AI Sales Radar:** pentru fiecare zi de festival sau eveniment, compară vânzările din ultimele 72h cu ritmul necesar ca să umple 90% din locuri până la dată.
- **Acceleratoare de vânzare:** sub 90% din ritm, AI-ul lansează una din patru mecanici: Flash Crew 4×, provocare UGC, Crew Quest sau Bătălia orașelor. Alege mecanica un algoritm care învață din fiecare ofertă încheiată. OpenAI scrie textele; cifrele vin din reguli.
- **Strategia la 110%:** la 110% din ritm ținta e atinsă, oferta se oprește și bugetul trece la următorul eveniment sub 90%. Dacă o mecanică nu prinde în 24h, AI-ul o schimbă și păstrează evenimentul. Dacă nici a doua nu prinde, evenimentul ia pauză 48h și bugetul merge în altă parte.
- **Limite:** bugetul unei oferte e maxim 50% din contribuția estimată, oferta care pierde bani se oprește singură, maxim 4 oferte live. Echipa poate opri autopilotul oricând.
- **Liga națională:** fanii joacă pentru orașul lor; un prieten adus pe o categorie împinsă de AI valorează dublu.

Plata, verificarea postărilor, clickurile din ads și piața din radar sunt simulate. Lista completă e în [crew_engine/README.md](crew_engine/README.md#ce-e-simulat-de-spus-juriului).

## Structura

| Folder / fișier | Ce conține |
| --- | --- |
| [crew_engine/](crew_engine/) | Motorul (Node 24, Express, SQLite), prezentarea `/deck`, `/stage`, `/admin`, testele |
| [beach_please_clone/](beach_please_clone/) | Clona aplicației Beach, Please!, cu Crew integrat |
| [nibiru_clone/](nibiru_clone/) | Clona aplicației Nibiru, cu Crew integrat |
| [deploy/hackstage/](deploy/hackstage/) | Docker Compose și Caddy pentru serverul Hetzner, plus pașii de redeploy |
| [crew_journeys/](crew_journeys/), [crew_preview/](crew_preview/) | Primele machete HTML ale journey-urilor |
| [ACCES_TELEFON.md](ACCES_TELEFON.md) | Cum rulezi demo-ul pe laptop și îl deschizi de pe telefon |
| [ISTORIC_PROMPTURI.md](ISTORIC_PROMPTURI.md) | Istoricul prompturilor, inclusiv conversația cu Claude |

## Rulare locală

Ai nevoie de Node.js 24.

```bash
cd crew_engine && npm ci && cp .env.example .env
(cd ../beach_please_clone && npm ci) && (cd ../nibiru_clone && npm ci)
npm run all    # Crew Engine 4180, Beach, Please! 4178, Nibiru 4179
npm test       # 29 de teste
```

Cheia OpenAI e opțională și stă doar în `crew_engine/.env`, care nu intră în git. Fără ea, un motor de reguli face aceeași treabă.

Clonele Beach, Please! și Nibiru sunt machete pentru demo, făcute pentru hackathon. Nu sunt aplicațiile oficiale ale festivalurilor.
