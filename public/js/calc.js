// Calculs sur les parties : tout se fait ici, à partir de la liste brute
import { pct, nb } from "./ui.js";
export const isComp = (g) => /^competitive$/i.test(g.mode);

export function agg(l) {
  const s = { n: l.length, w: 0, lo: 0, dr: 0, k: 0, d: 0, a: 0, score: 0, rounds: 0, dd: 0, hs: 0, bs: 0, ls: 0 };
  for (const g of l) {
    if (g.win === 1) s.w++; else if (g.win === 0) s.lo++; else if (g.win === 0.5) s.dr++;
    s.k += g.k; s.d += g.d; s.a += g.a; s.hs += g.hs; s.bs += g.bs; s.ls += g.ls;
    if (g.rw != null) { const r = g.rw + g.rl; s.rounds += r; s.score += g.score; s.dd += g.dd; }
  }
  const shots = s.hs + s.bs + s.ls, t = s.w + s.lo + s.dr;
  return { ...s, wr: t ? s.w / t : NaN, kd: s.d ? s.k / s.d : s.k || NaN, acs: s.rounds ? s.score / s.rounds : NaN, adr: s.rounds ? s.dd / s.rounds : NaN,
    head: shots ? s.hs / shots : NaN, body: shots ? s.bs / shots : NaN, leg: shots ? s.ls / shots : NaN };
}
export function group(l, key) {
  const m = new Map();
  for (const g of l) { const k = typeof key === "function" ? key(g) : g[key]; if (k) (m.get(k) || m.set(k, []).get(k)).push(g); }
  return [...m].map(([k, games]) => ({ games, ...agg(games), k }));
}
// Classement prudent : une seule victoire ne suffit pas à devenir le meilleur agent.
const worth = (x) => (x.w + 1.5) / (x.n + 3) + Math.min(2, x.kd || 0) * 0.08;
export const rankBy = (l) => [...l].sort((a, b) => worth(b) - worth(a) || b.n - a.n);
export const byMap = (l) => group(l, "map").sort((a, b) => b.n - a.n).map((m) => ({ ...m, agents: rankBy(group(m.games, "agent")) }));

export function facts(l) {
  const out = [], base = agg(l);
  if (l.length < 5) return out;
  const maps = byMap(l).filter((m) => m.n >= 3), best = rankBy(maps)[0], bad = rankBy(maps).at(-1);
  if (best) out.push({ t: `${best.k} est ta meilleure map`, d: `${pct(best.wr)} de victoires en ${best.n} parties.`, map: best.k });
  if (bad && bad !== best) out.push({ t: `${bad.k} te résiste`, d: `${pct(bad.wr)} de victoires en ${bad.n} parties.`, map: bad.k });
  for (const m of maps) {
    const a = m.agents.filter((x) => x.n >= 3);
    if (a.length > 1 && a[0].wr - a.at(-1).wr >= 0.25) { out.push({ t: `Sur ${m.k}, préfère ${a[0].k} à ${a.at(-1).k}`, d: `${pct(a[0].wr)} de victoires contre ${pct(a.at(-1).wr)}.`, agent: a[0].k }); break; }
  }
  const slot = (g) => { const h = new Date(g.at).getHours(); return h < 6 ? "la nuit" : h < 12 ? "le matin" : h < 18 ? "l'après-midi" : h < 22 ? "en début de soirée" : "après 22 h"; };
  const s = group(l, slot).filter((x) => x.n >= 4).sort((a, b) => b.wr - a.wr);
  if (s.length > 1 && s[0].wr - s.at(-1).wr >= 0.08) out.push({ t: `Tu gagnes plus ${s[0].k}`, d: `${pct(s[0].wr)} de victoires, contre ${pct(s.at(-1).wr)} ${s.at(-1).k}.` });
  // Partie lancée moins d'une heure après une défaite
  const o = [...l].sort((a, b) => a.at - b.at), tilt = o.filter((g, i) => i && o[i - 1].win === 0 && g.at - o[i - 1].at < 1.75 * 36e5);
  if (tilt.length >= 4) { const t = agg(tilt); out.push({ t: t.wr < base.wr - 0.05 ? "Fais une pause après une défaite" : "Tu encaisses bien les défaites", d: `${pct(t.wr)} de victoires quand tu relances juste après avoir perdu, ${pct(base.wr)} en général.` }); }
  const run = streak(l);
  if (Math.abs(run) >= 3) out.push({ t: run > 0 ? `${run} victoires de suite` : `${-run} défaites de suite`, d: run > 0 ? "Série en cours, garde le même échauffement." : "Un échauffement complet avant la prochaine peut aider." });
  const ten = agg(l.slice(0, 10)), prev = agg(l.slice(10, 30));
  if (prev.n >= 10 && Math.abs(ten.head - prev.head) >= 0.02) out.push({ t: ten.head > prev.head ? "Ta visée monte" : "Ta visée baisse", d: `${pct(ten.head)} de tirs à la tête sur tes 10 dernières, ${pct(prev.head)} avant.` });
  return out;
}
// Les stats au choix : 4 au plus à l'écran
export const PICK = { wr: ["Victoires", (a) => pct(a.wr)], kd: ["K/D", (a) => nb(a.kd, 2)], head: ["Tirs à la tête", (a) => pct(a.head)], acs: ["Score par manche", (a) => nb(a.acs)], adr: ["Dégâts par manche", (a) => nb(a.adr)], n: ["Parties", (a) => nb(a.n)], kills: ["Kills par partie", (a) => nb(a.k / a.n, 1)], assists: ["Assists par partie", (a) => nb(a.a / a.n, 1)] };
export const picks = (p) => { const l = (p.picks || []).filter((k) => Object.hasOwn(PICK, k)); return l.length ? l : ["wr", "kd", "head", "acs"]; };
export function streak(l) {
  let n = 0;
  for (const g of l) { if (g.win !== 1 && g.win !== 0) break; const s = g.win ? 1 : -1; if (n && Math.sign(n) !== s) break; n += s; }
  return n;
}

// Valorant tourne de 0,07 degré par unité de souris, à sensibilité 1
export const YAW = 0.07;
export const GAMES = { valorant: ["Valorant", 0.07], cs2: ["CS2", 0.022], apex: ["Apex Legends", 0.022], ow2: ["Overwatch 2", 0.0066], cod: ["Call of Duty", 0.0066], r6: ["Rainbow Six Siege (0,02)", 0.00572957795] };
export const edpi = (s) => s.dpi * s.sens;
export const cm360 = (s) => (360 / (YAW * edpi(s))) * 2.54;
export const convert = (v, from, to) => (v * GAMES[from][1]) / GAMES[to][1];
export const cmText = (s) => `${nb(cm360(s), 1)} cm`;
