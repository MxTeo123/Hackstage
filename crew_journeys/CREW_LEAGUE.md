# Crew League pentru Nibiru și Beach, Please!

Prototip HackStage, 12 decembrie 2026. Category Live & Festivals. Toate ofertele, artiștii propuși la vot, scorurile și costurile sunt exemple. Nu presupunem acorduri comerciale cu partenerii.

## Cum se prezintă

Din acest folder rulează `python3 -m http.server 4177`. Deschide [Nibiru](http://localhost:4177/?brand=nibiru) sau [Beach, Please!](http://localhost:4177/?brand=bp). Săgețile schimbă slide-ul. Butoanele din telefon schimbă starea scenariului. Schimbarea brandului reia demo-ul. Folosește adresa LAN a laptopului în loc de localhost când prezinți pe altă rețea, ca QR-ul să indice automat aceeași adresă.

1. **0–45 secunde.** Ali nu și-a cumpărat încă biletul. Alege un story pentru orașul lui. Arată QR-ul și invită juriul să intre în rolul Anei.
2. **45–100 secunde.** Ana răspunde la două întrebări opționale. Alternează pe slide-ul 4 între mâncare, gașcă și alt eveniment. Confirmă comanda demo și arată ambele beneficii.
3. **100–160 secunde.** Simulează încă doi prieteni. Pe slide-ul 7 alege București și misiunea cu trei prieteni. Cele 180 XP schimbă liderul de la Cluj, cu 1.410 XP, la București, cu 1.450 XP.
4. **160–210 secunde.** Alege ruta în celălalt brand și arată ce date au rezultat din story. Separă cumpărătorii de participanții la sondaj.
5. **210–240 secunde.** Coboară incrementalitatea de la 40% la 10%. Arată decizia de oprire a ofertei.

**Limitele versiunii HTML.** Fiecare tab are stare proprie în memorie. QR-ul deschide traseul invitatului pe alt telefon, fără sincronizare cu proiectorul. Pe scenă, acțiunile se simulează separat. Codurile fixe sunt ALI-NBR și ALI-BP. Sunt reale navigarea, sondajul local, schimbarea beneficiilor, calculul XP, QR-ul și simulatorul economic. Nu există postare automată, validare socială, plăți, conturi, cupoane reale sau model AI antrenat. Aplicația React din nibiru_clone este separată.

## Intrarea în sistem înainte de prima achiziție

Primul obstacol este condiționarea invitației de un bilet deja cumpărat. Un vizitator poate crea un story, un clip sau o invitație în numele propriei echipe înainte de checkout. Campania oferă trei teme de pornire, invitație directă, vot pentru un artist și competiție între orașe. Creatorul alege mesajul, îl personalizează și publică voluntar. Pentru producție adăugăm export 9:16, link scurt și cod lizibil. Codul este recuperabil și când platforma socială nu păstrează linkul.

| Acțiune | Ce primește creatorul | Ce primește invitatul |
|---|---|---|
| Deschidere link sau scanare QR | Vizită atribuită, fără bani | Acces la sondaj și ofertă |
| Vot valid sau răspuns la o misiune | XP limitat pentru interacțiune unică | Personalizare și posibilitatea de a deveni creator |
| Prima comandă validă a invitatului | Voucher pentru propriul prim bilet, chiar dacă nu a cumpărat încă | Oferta promisă la onboarding |
| Trei prieteni distincți confirmați | Bonus de grup și progres în ligă | Experiență comună în limita stocului |
| Rambursare | Se anulează progresul eligibil al acelei comenzi | Se revocă beneficiul nefolosit conform condițiilor anunțate |

Un prieten devine la rândul lui creator. Recompensele materiale plătesc doar legătura directă. Arborele complet ajută la măsurarea răspândirii. Un like fără identificare și verificare nu dovedește o conversie.

## Două întrebări la intrare

- Pe cine vrei pe scenă la ediția următoare? Trei opțiuni specifice brandului, o selecție. În campanii de feedback putem înlocui întrebarea cu „Ce ai îmbunătăți?” și opțiunile acces, program, mâncare.
- Ce avantaj preferi? Reduceri la mâncare, experiențe cu gașca, acces la alte evenimente.

Ambele sunt opționale, un tap per alegere. Fără întrebări suplimentare obligatorii. Codul este precompletat din invitație. Regiunea se alege voluntar mai târziu. Un răspuns nu este acord pentru marketing. Colectarea unui contact pentru alerte trebuie să fie separată, opțională și transparentă.

## Catalog de oferte și trasee

| Preferință | Nibiru | Beach, Please! |
|---|---|---|
| Fără răspuns | 10% la apă, plafon 3 lei la minimum 20 lei | Aceeași ofertă standard |
| Mâncare | 10% la food court | 10% la un meniu |
| Gașcă | Tură la Hype Play la 3 prieteni | Acces rapid de grup la 3 prieteni |
| Alt brand | 30 lei la un abonament BP de minimum 600 lei | 25 lei la un concert Nibiru de minimum 250 lei |
| Creator fără bilet | 15 lei la o comandă de minimum 200 lei | 20 lei la o comandă de minimum 500 lei |
| Retenție în același brand | 10% la alt concert, plafon 25 lei | Acces anticipat la presale pentru anul următor |

Reducerea de mâncare are plafon de 8 lei la minimum 50 lei. Alternative de testat cu partenerii includ upgrade de meniu, credit pentru o zi slab ocupată, ridicare prioritară, acces la un soundcheck cu locuri libere, print foto, personalizare de merchandise și voucher finanțat de sponsor. Se verifică stocul, costul real de decontare și eventualele vânzări înlocuite. Beneficiile de grup se acordă o singură dată pe prag. O ofertă deja promisă se păstrează până la expirarea anunțată.

- **Nibiru.** Story → primul concert → invitații → experiență de grup → alt concert în același sezon.
- **Beach, Please!** Vot pentru artist → abonament → crew → misiuni în festival → presale viitor.
- **Conectat.** Un cumpărător BP poate testa Nibiru înainte sau după festival. Un vizitator Nibiru poate primi un stimulent pentru abonamentul BP. Se numără separat persoanele unice, comenzile și brandurile vizitate.

## Cum se decide recompensa

Demo-ul aplică reguli deterministe. Preferința decide categoria, brandul decide oferta, votul personalizează mesajul, iar numărul de cumpărători decide pragul. Fără răspuns folosim oferta standard. În producție, serverul filtrează eligibilitatea, bugetul rămas, stocul, marja, ofertele active și frecvența. Nu personalizăm prețul de bază după presupusa putere de cumpărare.

Pasul următor pentru AI este estimarea diferenței de probabilitate de cumpărare cu și fără ofertă, folosind experimente randomizate. Pentru fiecare opțiune estimăm această diferență înmulțită cu contribuția pe achiziție, din care scădem costul așteptat al stimulentelor pentru ansamblul persoanelor expuse. Comparăm și varianta fără stimulent. Cu date insuficiente folosim reguli explicite și test controlat. Un model de limbaj poate propune variante de copy, iar motorul de reguli verifică sumele. Nicio campanie nu garantează profit.

## Liga regională

Echipe mici de prieteni contribuie la scorul unei regiuni. În produs alegerea regiunii se blochează pe sezon. În mock se poate schimba pentru comparație, iar XP rămâne la orașul care l-a câștigat. Propunere de sezon săptămânal cu obiective comune, clasament brut și categorie separată după XP per membru activ, cu prag minim de membri.

| Misiune aleatorie | XP | Verificare propusă |
|---|---:|---|
| Story cu tagul brandului | 40 | Mențiune verificabilă sau moderare |
| Trei cumpărători direcți | 180 | Comenzi distincte confirmate |
| Clip de 10 secunde cu gașca | 60 | Link unic, verificare și acordul participanților |
| Story despre artistul votat | 40 | Postare unică și cod de campanie |
| Un prieten completează sondajul | 15 | Primul răspuns eligibil pe invitat |

În producție se extrag misiuni eligibile fără repetare, cu limite zilnice și alternative fără postare publică. Evităm recompensarea spamului, clasamentele cu date personale și cumularea punctelor pentru aceeași dovadă.

## Integrare propusă cu serverul React și Node

- Adăugăm o identitate de creator înainte de cumpărare. Serverul actual verifică dacă invitatorul are bilet. Pentru campaniile UGC eligibilitatea trebuie mutată pe un cod de creator activ, fără această condiție.
- Folosim identificatori opaci pentru creator, invitație, conținut, campanie și brand. Cookie-ul ține sesiunea. Pentru legarea între aplicații folosim cont verificat și autorizare explicită. Nu transmitem cookie-ul sau datele private în URL.
- Evenimentele includ content_created, link_opened, survey_answered, offer_shown, order_confirmed, reward_pending, reward_unlocked, reward_redeemed și order_refunded. Fiecare are event_id unic, dată, brand și versiunea campaniei.
- Codul explicit valid are prioritate, apoi ultima invitație eligibilă în fereastra propusă de 7 zile. Fixăm atribuirea la prima plată, excludem autorecomandările, comenzile duplicate și rambursările. Verificarea identității pentru recompense materiale completează controlul pe sesiune.
- Confirmarea plății vine de la backend. Procesăm comanda, rezervarea bugetului și registrul de recompense tranzacțional, cu unicitate pe beneficiar, comandă și regulă. Proiectorul primește agregate, fiecare telefon doar propriul progres.

## Măsurare și prag economic

Pentru demo, contribuția estimată este N × (p × M − C). N este numărul comenzilor atribuite, p este proporția cu adevărat suplimentară, M este contribuția netă pe bilet înainte de recompense și C este costul mediu efectiv al ambelor avantaje pe comandă atribuită. În producție scădem și costurile fixe, fraudele și costurile misiunilor.

La 100 comenzi, 40% incrementalitate, 70 lei contribuție și 12 lei cost mediu, rezultatul este +1.600 lei înainte de costuri fixe. La 10% devine −500 lei. Pragul este 17,14%. Cei 12 lei sunt o ipoteză independentă, nu costul demonstrat al cupoanelor afișate.

Dashboardul trebuie să separe reach raportat de platformă, vizitatori unici ai linkurilor, voturi, cumpărători noi, bilete, utilizarea voucherelor, marjă incrementală, conversie între branduri și retenție. Comparăm cohorte similare cu un grup de control, preferabil la nivel de crew pentru a limita contaminarea. Pentru simularea virală, K = proporția creatorilor activi × invitații unice per creator × conversie. La 10.000 clienți și K de 0,25, primele trei valuri aduc aproximativ 2.500, 625 și 156 cumpărători atribuiți înainte de deduplicare și limite de capacitate.

## Materiale

Cod și text asistate de ChatGPT/Codex. Imagini și identitate vizuală din nibiru.net și beach-please.ro pentru mock. QR Code Generator de Kazuhiko Arase, licență MIT, în assets/qr.js. Înainte de publicare se confirmă drepturile asupra materialelor, tagurile oficiale și acordurile pentru beneficii.
