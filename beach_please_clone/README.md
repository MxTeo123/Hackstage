# Beach, Please! × Crew Engine

Demo HackStage. Aplicația Beach, Please! cu sistemul de referral Crew Engine construit în interfață: invitații cu cod, întrebările cu poze, bilete cu reducere, coins, Crew Shop, wallet și brățara cashless.

## Pornire

Node 24. Rulează o dată `npm ci` aici, în `../nibiru_clone` și în `../crew_engine`. Apoi, din `../crew_engine`:

```bash
npm run all     # Crew Engine 4180 + Beach, Please! 4178 + Nibiru 4179
```

Deschide `http://<IP-LAN>:4178/` pe telefoane din același Wi-Fi.

Separat: `npm start` aici (build + server pe 4178). Crew Engine trebuie să ruleze. Serverul trimite `/crew/*` către `CREW_URL` (implicit `http://127.0.0.1:4180`). Fără engine, aplicația merge, dar în locul cardurilor crew apare „Crew Engine nu răspunde”.

## Ce face Crew în aplicație

1. **Invitație.** Linkul `?ref=COD` (sau QR-ul din sală) cere numele, apoi 2 întrebări cu poze: artistul dorit la anul (5 fețe) și genul preferat. Urmează recomandarea AI și reducerea de 5% la primul bilet.
2. **Bilete.** Alegi ziua (1–5). Vezi cât s-a vândut și boost-ul zilei („acum e 3×, se poate schimba”). Codul crew aplică reducerea calculată de engine. Plata e simulată și vine cu brățara cashless (100 lei demo).
3. **Start your journey.** Primul card de pe acasă: contul crew (fără parolă), chibi-ul 3D făcut de AI din poza ta (după ce accepți termenii) și cele 2 întrebări. Tot acolo sunt conturile demo (creator sau cu bilet), cu coins de cheltuit imediat. După aceea, cardul arată profilul, coins-urile și ce poți lua din shop.
4. **Crew.** Din cardul de pe acasă ajungi în hub:
   - fără bilet (creator): conectezi Instagram/TikTok și postezi cu codul. Reducerea de 5/7/10% se deblochează după 7 zile live;
   - cu bilet (Next Step): perk-uri pe brățară.
5. **Story + QR** (imagine de story cu chibi-ul tău), **postare cu caption AI, Crew Shop** (per festival, cross Nibiru ↔ BP, toate festivalurile) și **Wallet** (bilete cu QR de check-in, brățări, vouchere).
6. **Același cont și în Nibiru** (`:4179`) pe același host: cookie-ul crew nu depinde de port.

Jos în crew hub, **Conturi pe acest telefon** comută între conturi (al tău și cele demo). Butonul EN/RO din colț schimbă limba pentru tot ce ține de crew.

## Teste

`npm test` verifică API-ul vechi al aplicației (`/api/v1`) pe o bază temporară. Testele care pornesc toate cele trei aplicații împreună sunt în `../crew_engine` (`npm test`).

## Surse și drepturi

Referințe vizuale și hartă statică 2026 din https://apps.apple.com/ro/app/beach-please/id6517347898 și materiale de pe https://beach-please.ro/ . Montserrat cu licența din static/OFL.txt. Artiști și portrete de pe https://beach-please.ro/line-up și tarife de pe https://tickets.beach-please.ro/en (actualizare 12 decembrie 2026). Verificați drepturile înainte de distribuire publică.

Program fictiv. Fără plăți reale, autentificare oficială sau verificare socială reală. Pentru demo pe rețea de încredere. Versiunea de dinainte de Crew Engine e salvată în `../_backup/clones_before_crew_ui_2026-12-12.tgz`.
