# Nibiru HackStage demo

## Crew Engine inside the app

The app now embeds the Crew Engine referral system (`../crew_engine`). Its server proxies `/crew/*` to `CREW_URL` (default `http://127.0.0.1:4180`). The easiest way to run everything is from `../crew_engine`: `npm run all`. That starts the Crew Engine on 4180, Beach, Please! on 4178 and Nibiru on 4179.

- The first card on Home is **Start your journey**: a crew account (no password), a 3D chibi of you made by AI from a photo (after accepting the terms) and the 2 photo questions. It also opens demo accounts (creator or ticket holder) with coins to spend right away. Afterwards the card shows your profile, coins and what they get you in the Crew Shop.
- Profile starts with your chibi (tap to change it) and has **Accounts on this phone** (switch between your account and demo ones) and the chibi terms.
- A `?ref=CODE` link opens the invite, the 2 photo questions, the AI recommendation and 5% off the first ticket.
- Arena festivals (Galaxia, Nebula X, Rock Days, K-Pop, Stardust, Retrograde) check out through the engine: the card shows how full each festival is and its boost, a crew code applies the discount, and payment is simulated with a cashless wristband.
- Tickets lists crew tickets next to local orders. The crew wallet links to the Crew hub (creator or Next Step), the Crew Shop and the wristband.
- The profile has a post flow with an AI caption and an EN/RO switch.
- The crew account is shared with Beach, Please! on the same host, because cookies ignore ports.
- Beer Garden and Promenade events keep the original local checkout and `CREW10`, described below. If the engine is down, the app keeps working and shows "Crew Engine isn't responding".

## Original app
Use Node 24. Run `npm ci`, then `npm start` in this directory. Open the printed LAN URL on all devices including the presenter. Use one browser per guest. Set PUBLIC_URL to a reachable HTTPS origin behind a reverse proxy for public demos. Restart after a Wi-Fi address change. Run `npm test` for the isolated concurrency test.

React and Vite serve a same-origin client through Express. Axios uses /api/v1 with X-Crew: 1 and a 24h HttpOnly session cookie. GET /me creates or restores the guest. POST /orders accepts event, qty (1–8), optional promo CREW10 and ref. Totals are stored in bani. One order per event per browser session. Only the first purchase can earn its inviter one referral. Three referrals unlock 150 demo RON. DB_FILE defaults to crew.sqlite. Use a fresh DB_FILE for a clean rehearsal.

No real payment or personal data entry. New browser profiles count as separate guests. This is a demo, not verified account identity. Keep a single Node instance on local storage. Test venue connectivity before presenting. The simulator tests HTTP endpoints on loopback with an in-memory database.

AI assistance: ChatGPT/Codex generated client, server and tests. UI references: Nibiru iOS App Store 6787697821. Brand artwork, event posters and venue photos from nibiru.net and cdn.nibiru.net for prototype use. Demo prices, fees and rewards are illustrative. Dependencies and versions in package-lock.json.

Season snapshot 12 Dec 2026 from https://nibiru.net/ . Default demo port 4179. Beach, Please! companion runs on 4178 and shares the crew account through the Crew Engine. Service fees and promo codes are simulated. The pre-Crew-Engine version is saved in `../_backup/clones_before_crew_ui_2026-12-12.tgz`.
