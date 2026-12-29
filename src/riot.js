// Stats Valorant via l'API HenrikDev (tracker.gg n'a pas d'API publique pour Valorant).
const BASE = "https://api.henrikdev.xyz";
export const REGIONS = ["eu", "na", "ap", "kr", "latam", "br"];

// Accepte "Pseudo#TAG" ou un lien tracker.gg
export function parseRiotId(input) {
  let s = String(input || "").trim();
  const m = s.match(/\/profile\/riot\/([^/?]+)/i);
  try { if (m) s = decodeURIComponent(m[1]); } catch { return null; }
  const i = s.lastIndexOf("#");
  if (i < 1) return null;
  const name = s.slice(0, i).trim(), tag = s.slice(i + 1).trim();
  return name && tag && name.length <= 32 && tag.length <= 10 && !/[\/\\]/.test(name + tag) ? { name, tag } : null;
}

const RANKS = { Iron: "Fer", Silver: "Argent", Gold: "Or", Platinum: "Platine", Diamond: "Diamant", Ascendant: "Ascendant", Immortal: "Immortel", Unrated: "Non classé", Unranked: "Non classé" };
export const rankFr = (n) => String(n || "Non classé").replace(/^[A-Za-z]+/, (w) => RANKS[w] || w);

export class RiotError extends Error {
  constructor(msg, status, wait) { super(msg); this.status = status; this.wait = wait; }
}

// Rend { data, left } : left = demandes restantes dans la minute, si l'API le dit.
async function get(path, key, base) {
  let r;
  try { r = await fetch((base || BASE) + path, { headers: { Authorization: key } }); }
  catch { throw new RiotError("Le service de stats ne répond pas.", 0); }
  const left = Number(r.headers.get("X-RateLimit-Remaining") ?? NaN);
  if (r.ok) return { data: (await r.json()).data, left };
  if (r.status === 401 || r.status === 403) throw new RiotError("La clé de stats est refusée. L'admin doit la vérifier dans les réglages.", 401);
  if (r.status === 404) throw new RiotError("Joueur introuvable. Vérifie le lien tracker et la région.", 404);
  if (r.status === 429) throw new RiotError("Beaucoup de demandes en ce moment, les stats arrivent dans une minute.", 429, (Number(r.headers.get("Retry-After")) || 60) * 1000);
  throw new RiotError("Le service de stats ne répond pas.", r.status);
}

export function readRank(d) {
  const c = d?.current;
  if (!c) return null;
  return {
    tier: c.tier?.id ?? 0, name: rankFr(c.tier?.name), rr: c.rr ?? 0,
    last: c.last_change ?? 0, mmr: c.elo ?? null, needed: c.games_needed_for_rating ?? 0,
    place: c.leaderboard_placement?.rank ?? null, shields: c.rank_protection_shields ?? 0,
    peak: d.peak?.tier ? { tier: d.peak.tier.id, name: rankFr(d.peak.tier.name), rr: d.peak.rr ?? null, season: d.peak.season?.short || "" } : null,
    acts: (d.seasonal || []).map((s) => ({ season: s.season?.short || "", games: s.games ?? 0, wins: s.wins ?? 0, tier: s.end_tier?.id ?? 0, name: rankFr(s.end_tier?.name) })),
  };
}

const n0 = (v) => Number(v) || 0;
const TEAMLESS = /deathmatch|snowball/i;
// Une victoire n'a de sens que dans un mode à deux équipes.
const result = (mode, rw, rl) => (rw == null || rl == null || (TEAMLESS.test(mode) && !/team/i.test(mode)) ? null : rw > rl ? 1 : rw < rl ? 0 : 0.5);

// Partie complète (v4) vers une ligne compacte
export function readMatch(m, puuid) {
  const p = (m?.players || []).find((x) => x.puuid === puuid), md = m?.metadata;
  if (!p || !md?.match_id || md.is_completed === false) return null;
  const t = (m.teams || []).find((x) => x.team_id === p.team_id), s = p.stats || {};
  const mode = md.queue?.name || md.queue?.id || "", rw = t?.rounds?.won ?? null, rl = t?.rounds?.lost ?? null;
  return { id: md.match_id, at: Date.parse(md.started_at) || 0, map: md.map?.name || "", mode, season: md.season?.short || "",
    agent: p.agent?.name || "", aid: p.agent?.id || "", tier: p.tier?.id ?? 0, score: n0(s.score), k: n0(s.kills), d: n0(s.deaths), a: n0(s.assists),
    hs: n0(s.headshots), bs: n0(s.bodyshots), ls: n0(s.legshots), dd: n0(s.damage?.dealt), dr: n0(s.damage?.received), rw, rl, win: result(mode, rw, rl), len: n0(md.game_length_in_ms) };
}

// Partie archivée (stored-matches) vers la même ligne
export function readStored(m) {
  const md = m?.meta, s = m?.stats;
  if (!md?.id || !s) return null;
  const mine = String(s.team || "").toLowerCase(), t = m.teams || {}, two = mine === "red" || mine === "blue";
  const rw = two ? t[mine] ?? null : null, rl = two ? t[mine === "red" ? "blue" : "red"] ?? null : null, mode = md.mode || "";
  return { id: md.id, at: Date.parse(md.started_at) || 0, map: md.map?.name || "", mode, season: md.season?.short || "",
    agent: s.character?.name || "", aid: s.character?.id || "", tier: s.tier ?? 0, score: n0(s.score), k: n0(s.kills), d: n0(s.deaths), a: n0(s.assists),
    hs: n0(s.shots?.head), bs: n0(s.shots?.body), ls: n0(s.shots?.leg), dd: n0(s.damage?.made), dr: n0(s.damage?.received), rw, rl, win: result(mode, rw, rl), len: 0 };
}

const who = (id) => `${id.region}/pc/${encodeURIComponent(id.name)}/${encodeURIComponent(id.tag)}`;

export async function fetchPlayer(id, key, base) {
  const e = encodeURIComponent;
  const mmr = await get(`/valorant/v3/mmr/${who(id)}`, key, base);
  const puuid = mmr.data?.account?.puuid;
  const rest = await Promise.allSettled([
    get(`/valorant/v2/mmr-history/${who(id)}`, key, base),
    get(`/valorant/v4/matches/${who(id)}?size=10`, key, base),
    get(`/valorant/v1/stored-matches/${id.region}/${e(id.name)}/${e(id.tag)}?size=300`, key, base),
    get(`/valorant/v2/account/${e(id.name)}/${e(id.tag)}`, key, base),
  ]);
  const [hist, live, stored, acc] = rest.map((r) => (r.status === "fulfilled" ? r.value.data : null));
  const matches = new Map();
  for (const m of stored || []) { const x = readStored(m); if (x) matches.set(x.id, x); }
  for (const m of live || []) { const x = readMatch(m, puuid); if (x) matches.set(x.id, x); }
  const rr = (hist?.history || []).map((h) => ({ id: h.match_id, at: Date.parse(h.date) || 0, map: h.map?.name || "", rr: h.rr ?? 0, ch: h.last_change ?? 0, elo: h.elo ?? 0, tier: h.tier?.id ?? 0 }));
  const lefts = [mmr, ...rest.map((r) => r.value)].map((x) => x?.left).filter(Number.isFinite);
  return { puuid, rank: readRank(mmr.data), level: acc?.account_level ?? null, card: acc?.card || "", matches: [...matches.values()], rr,
    more: (live || []).length === 10, left: lefts.length ? Math.min(...lefts) : null,
    // Une partie des appels a échoué : on garde ce qui est arrivé et on réessaiera.
    partial: rest.slice(0, 3).some((r) => r.status === "rejected"), wait: rest.map((r) => r.reason?.wait).find(Boolean) || 0 };
}

export async function fetchOlder(id, puuid, start, key, base) {
  const { data, left } = await get(`/valorant/v4/matches/${who(id)}?size=10&start=${start}`, key, base);
  return { matches: (data || []).map((m) => readMatch(m, puuid)).filter(Boolean), more: (data || []).length === 10, left };
}
