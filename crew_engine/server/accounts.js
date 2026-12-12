// Accounts on one device (switch between demo accounts) and ready-to-use demo accounts.
// A device is a random HttpOnly cookie (crew_dev); every account created or opened in that browser is linked to it,
// so the switcher only ever lists accounts this browser already had.
import { one, all, run } from "./db.js";
import { AppError, createUser, getUser, checkout, linkSocial, submitPost, verifyPost, festivalsState, balances, now, DAY, emit } from "./engine.js";
import { simulateFriends } from "./sim.js";
import { GALLERY } from "./avatar.js";

export function linkDevice(device, user_id) {
  if (!device || !user_id) return;
  run("INSERT INTO devices(device,user_id,last_at) VALUES(?,?,?) ON CONFLICT(device,user_id) DO UPDATE SET last_at=excluded.last_at", device, user_id, Date.now());
}
export const onDevice = (device, user_id) => !!device && !!user_id && !!one("SELECT 1 FROM devices WHERE device=? AND user_id=?", device, user_id);

export function listAccounts(device, current) {
  const rows = device ? all("SELECT u.* FROM devices d JOIN users u ON u.id=d.user_id WHERE d.device=? ORDER BY d.last_at DESC LIMIT 12", device) : [];
  if (current && !rows.some((r) => r.id === current.id)) rows.unshift(current);
  return rows.map((u) => {
    const b = balances(u.id);
    const holder = !!one("SELECT 1 FROM tickets WHERE user_id=? AND status='paid' LIMIT 1", u.id);
    const friends = one("SELECT COUNT(*) n FROM referrals WHERE referrer_id=? AND status='purchased'", u.id).n;
    return { code: u.code, name: u.name, avatar: u.avatar, is_demo: !!u.is_demo, track: holder ? "holder" : "creator", coins: b.available.total, pending: b.pending.total, friends, current: u.id === current?.id };
  });
}

// the demo cards in the apps show gallery chibi #0 (creator) and #3 (holder): the account gets that chibi and a name that fits it
const DEMO_LOOK = {
  bp: { creator: [0, ["Maya", "Sofia", "Ilinca"]], holder: [3, ["Matei", "Tudor", "Sebi"]] },
  nibiru: { creator: [0, ["Iris", "Nora", "Ada"]], holder: [3, ["Luca", "Toma", "Eric"]] },
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// creator: no ticket, linked Instagram, a reel that has been live for 8 days (verified), 3 friends who bought → coins + −10%.
// holder:  a ticket with a cashless wristband and 2 friends who bought → coins + Next Step perks on the wristband.
export function createDemo({ kind, festival_id, name, lang }) {
  if (!["creator", "holder"].includes(kind)) throw new AppError("bad_demo");
  const fid = festival_id === "nibiru" ? "nibiru" : "bp";
  const at = now();
  const [look, names] = DEMO_LOOK[fid][kind];
  const u0 = createUser({ name: String(name || "").trim().slice(0, 32) || pick(names), lang });
  run("UPDATE users SET is_demo=1, avatar=?, avatar_fest=? WHERE id=?", GALLERY[fid][look], fid, u0.id);
  let u = getUser(u0.id);
  if (kind === "creator") {
    const handle = (u.name || "crew").normalize("NFD").replace(/[^A-Za-z0-9]/g, "").toLowerCase().slice(0, 18) + ".crew";
    linkSocial(u, { platform: "instagram", handle }, at - 9 * DAY);
    u = getUser(u.id);
    const post = submitPost(
      u,
      { platform: "instagram", kind: "reel", url: `https://www.instagram.com/reel/DEMO${u.code.replace(/-/g, "")}/`, caption: `Demo · ${u.code} #reclamă`, festival_id: fid },
      { ok: true, demo: true, url_ok: true, has_code: true, has_tag: true, has_disclosure: true },
      at - 8 * DAY,
    );
    verifyPost(post.id, at, "auto");
    simulateFriends({ n: 3, referrer_code: u.code, buy_rate: 1 });
  } else {
    const f = festivalsState().find((x) => x.id === fid);
    const slot = [...f.slots].filter((s) => s.left > 0).sort((a, b) => b.multiplier - a.multiplier || a.fill - b.fill)[0];
    checkout(u, { festival_id: fid, slot_id: slot.id }, { source: "demo" });
    simulateFriends({ n: 2, referrer_code: u.code, buy_rate: 1 });
  }
  emit("demo");
  return getUser(u.id);
}
