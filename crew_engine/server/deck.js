// Live data for the web deck (/deck): the vote, who just joined, and the counters that fill the rewards bar.
// "room" = real people who scanned (is_seed=0); "all" adds the seeded demo crowd (for rehearsals).
import crypto from "node:crypto";
import { one, all } from "./db.js";
import { FESTIVAL_IDS, HOST } from "./catalog.js";
import { pollResults, segmentsState } from "./stats.js";

const key = (id) => crypto.createHash("sha1").update(String(id)).digest("hex").slice(0, 10);

export function deckLive(scope = "room") {
  const f = scope === "all" ? "" : "AND u.is_seed=0";
  const people = all(
    `SELECT u.id, u.name, u.code, u.avatar, u.created_at,
       (SELECT a.festival_id FROM answers a WHERE a.user_id=u.id AND a.festival_id IS NOT NULL ORDER BY a.created_at LIMIT 1) fest
     FROM users u WHERE u.id!=? ${f} ORDER BY u.created_at DESC LIMIT 24`,
    HOST.id,
  ).map((u) => ({ k: key(u.id), name: u.name || u.code, avatar: u.avatar || null, fest: u.fest || null, at: u.created_at }));
  const by = Object.fromEntries(
    FESTIVAL_IDS.map((fid) => {
      const v = one(`SELECT COUNT(*) votes, COUNT(DISTINCT a.user_id) voters FROM answers a JOIN users u ON u.id=a.user_id WHERE a.festival_id=? ${f}`, fid);
      return [fid, { ...v, polls: pollResults(scope, true, fid) }];
    }),
  );
  return {
    scope,
    people: one(`SELECT COUNT(*) n FROM users u WHERE u.id!=? ${f}`, HOST.id).n,
    votes: one(`SELECT COUNT(*) n FROM answers a JOIN users u ON u.id=a.user_id WHERE 1=1 ${f}`).n,
    voters: one(`SELECT COUNT(DISTINCT a.user_id) n FROM answers a JOIN users u ON u.id=a.user_id WHERE 1=1 ${f}`).n,
    chibis: one(`SELECT COUNT(*) n FROM users u WHERE u.avatar LIKE '/img/u/%' ${f}`).n,
    tickets: one(`SELECT COUNT(*) n FROM tickets t JOIN users u ON u.id=t.user_id WHERE t.status='paid' ${f}`).n,
    by,
    recent: people,
    // the AI slide shows how the ad budget is split across audiences
    segments: segmentsState().map((s) => ({ id: s.id, ro: s.ro, en: s.en, share: s.share, channel: s.channel, hook_ro: s.hook_ro, hook_en: s.hook_en })),
    at: Date.now(),
  };
}
