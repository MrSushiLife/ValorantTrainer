// Mode démo (?demo) : mêmes réponses que le serveur, avec des joueurs et des chiffres inventés
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), pick = (l) => l[Math.floor(rnd() * l.length)], int = (a, b) => Math.floor(a + rnd() * (b - a + 1));
const H = 36e5, D = 864e5, now = Date.now();
const MAPS = ["Ascent", "Haven", "Split", "Lotus", "Bind", "Sunset", "Pearl"], RANK = ["Fer", "Bronze", "Argent", "Or", "Platine", "Diamant", "Ascendant", "Immortel"];
const rankName = (t) => (t < 3 ? "Non classé" : `${RANK[Math.floor(t / 3) - 1]} ${(t % 3) + 1}`);
function make(id, handle, name, tag, agents, elo, sens) {
  const games = [], rr = []; let at = now - 2 * H, e = elo;
  for (let i = 0; i < 74; i++) {
    const map = pick(MAPS), fav = agents[(MAPS.indexOf(map) + (rnd() < 0.3 ? 1 : 0)) % agents.length], good = 0.36 + ((MAPS.indexOf(map) * 5 + id) % 7) * 0.045, win = rnd() < good ? 1 : 0;
    const rw = win ? 13 : int(4, 11), rl = win ? int(3, 11) : 13, r = rw + rl, k = int(9, 21) + win * 4, d = int(11, 19) - win, hs = int(12, 26), ch = win ? int(15, 24) : -int(12, 21), comp = rnd() < 0.88, gid = `${id}-${i}`;
    games.push({ id: gid, at, map, mode: comp ? "Competitive" : "Swiftplay", season: i < 42 ? "e11a6" : "e11a5", agent: fav, tier: Math.floor(e / 100) + 3, score: k * 265 + int(300, 1200), k, d, a: int(2, 11), hs, bs: int(50, 80), ls: int(2, 9), dd: k * 148 + int(0, 600), dr: d * 150, rw, rl, win, len: r * 98e3 });
    if (comp && rr.length < 28) { rr.unshift({ id: gid, at, map, rr: e % 100, ch, elo: e, tier: Math.floor(e / 100) + 3 }); e -= ch; }
    at -= rnd() < 0.55 ? int(45, 70) * 6e4 : int(9, 34) * H;
  }
  const t = Math.floor(elo / 100) + 3;
  return { id, handle, rr, games, sens, cross: [{ name: "Point vert", code: "0;P;c;1;h;0;0l;0;0o;2;0a;1;0f;0;1b;0" }], best: { grille: int(1500, 2600), flick: int(1400, 2900), suivi: int(1200, 2600) },
    riot: { name, tag, region: "eu", rev: 1, at: now - 6e4, err: "", loading: false, level: int(90, 320), rank: { tier: t, name: rankName(t), rr: elo % 100, last: rr.at(-1).ch, mmr: elo, needed: 0, peak: { tier: t + 2, name: rankName(t + 2), season: "e11a3" }, acts: [{ season: "e11a6", games: 38, wins: 20 }] } } };
}
const P = [make(1, "Vesper", "Vesper", "DEMO", ["Jett", "Omen", "Raze"], 1467, { dpi: 800, sens: 0.35, ads: 1, scoped: 1, hz: 1000 }), make(2, "Kobalt", "Kobalt", "DEMO", ["Sova", "Killjoy", "Fade"], 1622, { dpi: 1600, sens: 0.2, ads: 1, scoped: 1, hz: 4000 }), make(3, "Mirabelle", "Mirabelle", "DEMO", ["Sage", "Viper", "Reyna"], 1188, { dpi: 800, sens: 0.5, ads: 1, scoped: 1, hz: 1000 }), make(4, "Octave", "Octave", "DEMO", ["Phoenix", "Breach"], 902, null)];
const evening = (d, h) => { const x = new Date(now + d * D); x.setHours(h, 0, 0, 0); return +x; };
const S = {
  prefs: { intro: "jett", sens: P[0].sens, hist: [{ at: now - 9 * D, dpi: 800, sens: 0.35 }, { at: now - 40 * D, dpi: 800, sens: 0.42 }], cross: P[0].cross },
  msgs: { 2: [["Ranked ce soir ?", 0, 5 * H], ["Carrément, après manger", 1, 4.8 * H], ["Je m'échauffe à 20 h 45", 0, 4.7 * H], ["Prends Omen sur Lotus stp", 0, H]], 3: [["Joli ton ace", 1, 26 * H], ["Merci, la sensi basse change tout", 0, 25 * H]] },
  plans: [{ id: "a", by: 2, at: evening(0, 21), note: "Ranked à trois", guests: [{ id: 1, answer: null }, { id: 3, answer: "yes", reply: "Chaude" }] }, { id: "b", by: 1, at: evening(3, 20), note: "Entraînement lineups Haven", guests: [{ id: 2, answer: "maybe", reply: "Selon le boulot" }, { id: 3, answer: null }] }],
  scores: Array.from({ length: 24 }, (_, i) => ({ game: ["grille", "flick", "suivi"][i % 3], pts: 1100 + i * 38 + int(-160, 160), acc: int(68, 93), at: now - (24 - i) * 0.6 * D })),
  log: [1, 2, 3, 5, 6, 8, 9, 12, 13, 15].map((d) => ({ name: "Avant une ranked", secs: 900, at: now - d * D })), seen: {}, asks: [4],
};
for (const g of ["grille", "flick", "suivi"]) P[0].best[g] = Math.max(...S.scores.filter((s) => s.game === g).map((s) => s.pts));
const h = (id) => P.find((p) => p.id === id).handle, small = (p) => ({ id: p.id, handle: p.handle, riot: p.riot, best: p.best });
let friends = [2, 3];
const list = (u) => (S.msgs[u] || []).map(([text, mine, t], i) => ({ id: i + 1, text, mine: !!mine, at: now - t }));
const R = {
  state: () => ({ me: { id: 1, handle: "Vesper", admin: false, riot: P[0].riot }, prefs: S.prefs, hasKey: true, notif: false,
    friends: friends.map((i) => ({ ...small(P[i - 1]), unread: list(i).filter((m) => !m.mine && m.id > (S.seen[i] ?? (i === 2 ? 3 : 9))).length, last: list(i).at(-1) || null })), asks: S.asks.map((i) => small(P[i - 1])), sent: [],
    plans: S.plans.map((p) => ({ ...p, mine: p.by === 1, host: h(p.by), guests: p.guests.map((g) => ({ reply: "", ...g, handle: h(g.id) })) })).sort((a, b) => a.at - b.at), newClips: 0, clipRev: "1", best: P[0].best, scores: S.scores, log: S.log }),
  player: (b, q) => P[(+q.get("u") || 1) - 1], chat: (b, q) => { if (b) { (S.msgs[b.u] ||= []).push([b.text, 1, now - Date.now()]); return {}; } const u = +q.get("u"); S.seen[u] = list(u).length; return { list: list(u).filter((m) => m.id > (+q.get("since") || 0)), read: 99 }; },
  prefs: (b) => { S.prefs = b.prefs; if (b.prefs.sens) P[0].sens = b.prefs.sens; }, score: (b) => { S.scores.push({ ...b, at: Date.now() }); P[0].best[b.game] = Math.max(P[0].best[b.game], b.pts); }, log: (b) => { S.log.unshift({ ...b, at: Date.now() }); },
  plan: (b) => { S.plans.push({ id: String(Math.random()), by: 1, at: b.at, note: b.note, guests: b.to.map((id) => ({ id, answer: null })) }); },
  "plan/answer": (b) => { Object.assign(S.plans.find((p) => p.id === b.id).guests.find((g) => g.id === 1), { answer: b.answer }); }, "plan/delete": (b) => { S.plans = S.plans.filter((p) => p.id !== b.id); },
  "friend/answer": (b) => { S.asks = S.asks.filter((i) => i !== b.id); if (b.yes) friends.push(b.id); }, "friend/remove": (b) => { friends = friends.filter((i) => i !== b.id); },
  clips: () => ({ rev: "1", used: 0, max: 1e9, limit: 2e8, part: 1.5e6, list: [] }), logout: () => {},
};
export async function demo(path, body) {
  await new Promise((r) => setTimeout(r, 60));
  const [p, q] = path.split("?");
  if (!R[p]) throw new Error("Pas disponible dans la démo. Crée ton compte pour l'utiliser.");
  return structuredClone(R[p](body, new URLSearchParams(q)) || { ok: true });
}
