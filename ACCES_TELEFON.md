# HackStage | Beach, Please!, Nibiru și Crew Engine pe telefon

## Dacă prezentarea începe acum

Mac-ul găzduiește trei servere. Aplicațiile festivalurilor au sistemul Crew (referral, coins, shop, brățară, chibi 3D cu AI) construit în interfață. Toate trei vorbesc cu Crew Engine, care trebuie să ruleze.

| Ce | Link pentru telefon și Mac | Primul lucru de verificat |
| --- | --- | --- |
| Beach, Please! | [http://172.20.10.13:4178/](http://172.20.10.13:4178/) | Sub cronometru apare cardul **START YOUR JOURNEY** cu chibi-uri |
| Nibiru | [http://172.20.10.13:4179/](http://172.20.10.13:4179/) | Sub Promenada Nibiru apare cardul **Start your journey** |
| Ecran mare (proiector) | [http://172.20.10.13:4180/stage](http://172.20.10.13:4180/stage) | Sub QR scrie „în aplicația Beach, Please!”. Tasta `4` = Chibi wall |
| Admin | [http://172.20.10.13:4180/admin](http://172.20.10.13:4180/admin) | PIN `hackstage`. Bulina „OpenAI on” e verde. În Demo controls, „Avatare chibi 3D” arată furnizorul |

La verificarea din 12 decembrie 2026, toate patru au răspuns cu HTTP 200 de pe Mac, iar fluxurile au fost parcurse într-un browser de telefon simulat. Testul pe un telefon fizic rămâne necesar. IP-ul poate fi diferit după reconectarea la Wi-Fi.

**De ce nu se deschide localhost?** Pe telefon, `localhost` și `127.0.0.1` trimit cererea către telefon. Pentru a ajunge la serverul de pe Mac, folosește IP-ul Mac-ului. Adresa `0.0.0.0` din cod permite serverului să asculte pe interfețele locale. Nu o introduce în browser.

Dacă paginile se deschid, treci direct la secțiunea 4. Nu porni încă o instanță pe aceleași porturi.

## 1. Identifică IP-ul corect

Pe Mac, deschide Terminal și rulează următoarea comandă din orice director.

```bash
node -e 'for (const [name, addresses] of Object.entries(require("node:os").networkInterfaces())) for (const a of addresses) if (a.family === "IPv4" && !a.internal) console.log(name, a.address)'
```

Pentru configurația verificată, rezultatul a fost `en0 172.20.10.13`. Dacă apar mai multe adrese, alege interfața conectată la aceeași rețea cu telefonul. Evită adresele adaptoarelor VPN și ale mașinilor virtuale.

Pe hotspot, folosește adresa atribuită **Mac-ului**. Dacă telefonul care oferă hotspotul nu poate accesa Mac-ul, încearcă o rețea Wi-Fi care permite comunicarea între dispozitive.

Nu e nevoie de rebuild când se schimbă IP-ul. QR-urile și linkurile folosesc adresa pe care e deschisă pagina. Pe Mac, deschide paginile prin IP, nu prin localhost.

## 2. Pornește tot

Proiectul folosește Node.js 24 (SQLite integrat), React, Vite și Express. La prima instalare sau după schimbarea dependențelor, rulează `npm ci` în `crew_engine`, `beach_please_clone` și `nibiru_clone`.

Cheia OpenAI stă doar în `crew_engine/.env`. Fără ea, AI-ul e înlocuit de motorul de reguli și demo-ul merge la fel.

```bash
cd /Applications/Cod/hackstager/Hackstage/crew_engine
npm run all
```

În terminal apar liniile `bp │ 4178`, `nibiru │ Crew demo http://…:4179` și blocul Crew Engine cu linkurile. Lasă terminalul deschis și Mac-ul activ. **Control+C oprește toate trei.**

- Interfețele se compilează doar dacă lipsește `dist/`. După modificări în cod, rulează `npm run all -- --build`.
- Dacă vrei câte un terminal pentru fiecare server: `npm start` în `crew_engine` (4180), apoi `PORT=4178 npm start` în `beach_please_clone` și `PORT=4179 npm start` în `nibiru_clone`.

## 3. Verifică serverele înainte să distribui QR-ul

Într-un alt terminal, actualizează IP-ul și rulează comenzile.

```bash
IP=172.20.10.13
for port in 4180 4178 4179; do
  curl --noproxy '*' --max-time 5 -sS -o /dev/null -w "Port $port · HTTP %{http_code}\n" "http://${IP}:${port}/"
done
for port in 4178 4179; do
  curl --noproxy '*' --max-time 5 -sS -o /dev/null -w "Crew prin $port · HTTP %{http_code}\n" "http://${IP}:${port}/crew/api/config"
done
```

- `HTTP 200` pe toate liniile înseamnă că Mac-ul încarcă paginile prin IP și că aplicațiile ajung la Crew Engine. Verifică separat pe telefon, deoarece routerul poate izola clienții.
- `Crew prin … · HTTP 502` înseamnă că aplicația merge, dar Crew Engine e oprit.
- `HTTP 000` indică lipsa unui răspuns. Verifică procesul, portul și IP-ul.

În Admin → **Demo controls** → „Unde duce QR-ul din sală” vezi unde trimite QR-ul de pe `/stage`:
- **Auto** înseamnă aplicația Beach, Please! dacă răspunde, altfel pagina Crew Engine;
- poți forța Beach, Please!, Nibiru sau Crew Engine;
- bulinele verzi arată ce aplicații răspund.

## 4. Repetiție cu două dispozitive

### Start your journey + chibi (cel mai scurt demo, ~2 minute)

1. Pe telefon deschide Beach, Please! (sau Nibiru) → **START YOUR JOURNEY**.
2. Scrie un nume → **Creează contul →**.
3. **Alege o poză** sau **Fă un selfie**, alege festivalul, bifează termenii → **✦ Creează chibi-ul**. Durează cam 30–60 de secunde. Până atunci poți merge mai departe la cele 2 întrebări: chibi-ul apare singur când e gata.
4. Pe `/stage`, tasta `4` arată **Chibi wall**: chibi-ul nou e primul, cu eticheta AI. În rețea (tasta `3`) apare în nodul persoanei.
5. Din hub, **Creează story + QR** → imaginea de story (1080×1920) are chibi-ul și QR-ul.

Furnizorul activ se vede în Admin → Demo controls. Fără chei Higgsfield generează OpenAI (`gpt-image-2`). Dacă nu merge niciunul, oamenii aleg un chibi din galeria gata făcută și demo-ul continuă.

### Cont demo (pentru juriu, fără prieteni reali)

1. **START YOUR JOURNEY** → jos, **Creator fără bilet** sau **Am bilet · Next Step**.
2. În câteva secunde contul are chibi, prieteni (simulați), coins și, la creator, postarea verificată și −10%. **Crew Shop** se poate folosi imediat.
3. **Conturi pe acest telefon** (Beach, Please!: jos în crew hub; Nibiru: în Profil): comuți între contul tău și cele demo, sau faci încă unul.

### Prieten invitat din sală (Beach, Please!)

1. Pe proiector deschide `/stage`. Pe telefon scanează QR-ul. Se deschide Beach, Please! cu invitația de la HackStage Crew.
2. Scrie un nume, apasă **Intră în crew →** și răspunde la cele 2 întrebări cu poze (artist, gen muzical). Pe `/stage` voturile cresc live.
3. Pe ecranul cu recomandarea apasă **Ia bilet cu −5% →**. Alege ziua (vezi gradul de vânzare și boost-ul) și apasă **Cumpără**. Plata e simulată și primești brățara cashless cu 100 lei demo.
4. În admin, biletul apare în listă, iar HACK are coins *în așteptare*. Apasă **+7 zile** în bara de sus: coins-urile devin disponibile.

### Creator fără bilet

1. Pe alt telefon (sau profil curat), deschide Beach, Please! → **START YOUR JOURNEY** → **Creează contul →** (poți sări peste chibi cu **Mai târziu**).
2. **Postează (UGC, story, reel)**: conectează Instagram/TikTok (simulat), **✦ Scrie-l cu AI**, lipește un link de reel și trimite. Hub-ul arată nivelurile −5% / −7% / −10%.
3. **Creează story + QR**: linkul începe cu IP-ul Mac-ului, portul 4178 și conține `?ref=`. Scanează-l de pe primul telefon (care nu a cumpărat încă) și cumpără: creatorul primește coins, blocate până trec cele 7 zile.

### Cu bilet în Nibiru (Next Step) și cont comun

1. Deschide Nibiru → un festival din Arena (de exemplu Nebula X) → checkout. Poți scrie un cod crew, apoi apasă **Pay**.
2. După plată apar „Ticket confirmed”, brățara și **Invite friends →** (story + QR). În Tickets, **Bring your crew** deschide hub-ul cu perk-urile Next Step.
3. Pe același telefon deschide Beach, Please! (`:4178`): cardul de pe acasă arată același cont, chibi și coins. Contul e comun pe același IP.
4. Ca gazdă, din admin, **Wallet gazdă (HACK)** → Crew Shop: un bilet de zi pe coins și voucherul de mâncare de 30 lei, încărcat pe brățară. Apoi, din admin, **Brățări / POS**: plată de 45 lei, din care cuponul acoperă 30 lei.

## 5. Conturi și sesiuni

- Contul crew e un cookie HttpOnly (`crew_sid`) care nu depinde de port. Pe același IP, Beach, Please!, Nibiru și Crew Engine văd același cont. Funcțiile vechi ale aplicațiilor păstrează cookie-urile lor (`bp_demo`, `crew_session`).
- `localhost` și IP-ul sunt adrese diferite, deci sesiuni diferite. Păstrează aceeași adresă de la invitație până la cumpărare.
- Două file în același profil de browser folosesc același cont. Pentru două roluri, folosește două dispozitive, profiluri separate sau **Conturi pe acest telefon** (comuți între conturi fără parolă).
- Scanarea într-un browser intern și deschiderea ulterioară în Safari pot separa sesiunile. Deschide linkul direct în browserul ales.
- O persoană poate fi invitată o singură dată, iar reducerea crew se aplică doar la primul bilet.
- Pentru o repetiție de la zero: Admin → Demo controls → **Resetează datele demo**. Istoricul demo se regenerează, iar alegerea pentru QR rămâne.

## 6. Diagnostic rapid

| Simptom | Ce verifici și ce faci |
| --- | --- |
| Telefonul nu deschide nicio pagină | Verifică IP-ul actual, conexiunea Wi-Fi și prefixul `http://`. Dacă Mac-ul primește 200, încearcă o rețea fără izolarea clienților. |
| Pagina merge pe Mac, dar pe telefon expiră | Verifică dacă rețeaua e de tip Guest și dacă firewall-ul macOS permite conexiuni primite pentru Node. Nu dezactiva firewall-ul global. |
| În aplicație scrie „Crew Engine nu răspunde” | Crew Engine (4180) e oprit. Pornește-l cu `npm run all` sau `npm start` în `crew_engine`. |
| QR-ul din sală duce la pagina Crew Engine, nu în Beach, Please! | Aplicația Beach, Please! nu răspunde sau ținta e setată pe Crew Engine. Verifică în Admin → Demo controls. |
| Apare EADDRINUSE | Portul e ocupat. Identifică procesul cu `lsof -nP -iTCP:4178 -sTCP:LISTEN` (sau 4179, 4180). Dacă e instanța ta veche, oprește-o din terminalul ei. |
| Codul nu dă reducere | Persoana are deja un bilet sau a fost invitată de altcineva. Mesajul de sub câmpul de cod spune motivul. |
| Coins-urile stau „blocate” | Postarea creatorului nu are încă 7 zile. În admin apasă **+7 zile**. |
| Butonul de distribuire nu merge | Pe HTTP local browserul poate limita distribuirea sau clipboardul. Scanează QR-ul ori copiază manual linkul din câmp. |
| Chibi-ul nu se face („N-a mers de data asta”) | Admin → Demo controls → „Avatare chibi 3D” arată eroarea. Încearcă altă poză (o față clară, fără alte persoane) sau alege un chibi gata făcut. Limita e 5 pe zi de persoană. |
| Chibi-ul durează peste un minut | Generarea merge la OpenAI/Higgsfield, deci depinde de internet. Omul poate continua: chibi-ul apare singur. După un restart al serverelor, generările neterminate sunt marcate ca eșuate și se pot relua. |
| După schimbarea rețelei lipsesc biletele | Cookie-urile de pe vechiul IP nu sunt trimise către noul IP. Folosește aceeași adresă ca la cumpărare. |

## 7. Înainte de HackStage

- [ ] Mac-ul e alimentat și rămâne activ pe durata demonstrației.
- [ ] `npm run all` rulează, iar secțiunea 3 dă 200 peste tot.
- [ ] Toate trei paginile se încarcă pe un telefon din rețeaua sălii.
- [ ] Pe `/stage`, sub QR scrie „în aplicația Beach, Please!”, iar linkul conține IP-ul actual și `?ref=HACK`.
- [ ] O cumpărare de probă apare în admin și dă coins în așteptare codului HACK.
- [ ] Un chibi de probă din telefon se termină și apare pe `/stage` → Chibi wall.
- [ ] Un cont demo se deschide și poate cumpăra din Crew Shop.
- [ ] Există o rețea alternativă testată, dacă Wi-Fi-ul sălii izolează participanții.

Teste automate: `npm test` în fiecare director. Cele din `crew_engine` pornesc toate cele trei aplicații și verifică fluxurile între ele. Pentru participanți de pe alte rețele e nevoie de o adresă publică HTTPS. Vezi „Deploy” în `crew_engine/README.md`. Versiunea locală e pentru demonstrații cu date fictive, fără plăți reale.
