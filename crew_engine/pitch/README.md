# Soft and Kraff · Demo Hackstage

## Înainte de prezentare

1. Conectează Mac-ul și telefoanele la aceeași rețea Wi-Fi care permite comunicarea între dispozitive. Ține Mac-ul treaz pe durata prezentării.
2. Verifică [panoul](http://172.20.10.13:4181/live). Dacă serverul este deja pornit, treci direct la repetiție. Pentru pornire pe Mac folosește comenzile de mai jos și lasă terminalul deschis.

```bash
cd /Applications/Cod/hackstager/Hackstage/crew_engine
bash pitch/start.sh
```

Scriptul citește IPv4 de pe en0 și afișează adresa panoului. Dacă folosești altă interfață, setează explicit PUBLIC_URL la adresa Mac-ului, cu protocol și port, de exemplu `PUBLIC_URL=http://192.168.1.25:4181 bash pitch/start.sh`.

**Dacă s-a schimbat IP-ul**, proiectează direct pagina /live de la adresa nouă. Are propriul QR. Pentru actualizarea slide-ului 10, salvează imaginea de la /live/qr, înlocuiește QR-ul în PowerPoint și editează ambele hyperlinkuri și textul adresei. Păstrează /live pentru prezentator și /vote pentru participanți.

## Repetiție și prezentare

- Deschide panoul în browser înainte să pornești PowerPoint. Verifică de pe un telefon dacă pagina /live se încarcă. Dacă merge doar pe Mac, verifică permisiunile de rețea pentru Node și izolarea clienților pe Wi-Fi. Încearcă o rețea privată comună.
- În modul prezentare, la slide-ul 10, invită sala să scaneze. Apasă „Deschide panoul live” sau comută cu Cmd+Tab la browser. Mută fereastra pe ecranul proiectat. Panoul cere date la fiecare 1,5 secunde.
- Lasă 20 de secunde pentru cele două alegeri. Citește numărul de browsere, accesările și chestionarele terminate. Spune „Cu artistul aflat pe primul loc putem testa o reclamă. Comparăm comenzile cu cele dintr-un grup care vede mesajul general.”
- Arată o comandă simulată. Revino cu Cmd+Tab la slide-ul 11 pentru propunerea de pilot și contactele echipei.

## Cum citim rezultatele

O accesare este o deschidere a rutei /vote. Două deschideri din același browser cu cookie păstrat dau două accesări și un browser distinct. O fereastră privată sau alt browser poate fi numărat separat. Nu măsurăm persoane verificate sau prezență simultană. Rata de finalizare se calculează împărțind chestionarele complete la browserele distincte, dacă există participanți.

Preferințele descriu sala. Vânzările și veniturile sunt simulate. Pentru pilot, compară rata de cumpărare și contribuția după recompense între grupuri repartizate aleatoriu. Slide-ul 7 folosește ipoteze de lucru.

## Rundă nouă

Oprește procesul cu Ctrl+C în terminalul serverului. Din directorul crew_engine, pornește cu o bază nouă pentru a păstra separat repetiția.

```bash
DB_FILE="data/pitch-$(date +%Y%m%d-%H%M%S).sqlite" bash pitch/start.sh
```

Pentru test automat separat rulează `node pitch/test.mjs`. La finalul evenimentului oprește serverul cu Ctrl+C.
