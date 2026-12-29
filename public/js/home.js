// Moi : le rang d'abord, le détail derrière quatre lignes à toucher
import { S, P, prefs, savePrefs, draw } from "./app.js";
import { $, $$, esc, icon, nb, pct, sign, day, hour, sheet, toast, season, top, line } from "./ui.js";
import { rankIcon, agentIcon, mapBg } from "./game.js";
import { agg, group, rankBy, byMap, isComp, facts, PICK, picks } from "./calc.js";

let filter = "comp", more = 15;
export const comp = (g = []) => { const c = g.filter(isComp); return c.length ? c : g; };

export function state(r) {
  if (!r) return `<p class="soft">Aucun tracker relié.</p>`;
  if (r.err) return `<p>${esc(r.err)}</p>`;
  if (!S.hasKey) return S.me.admin ? `<p>Il manque la clé de stats.</p><a class="btn" href="#reglages">Ajouter la clé</a>` : `<p>L'admin n'a pas encore ajouté la clé de stats.</p>`;
  return `<p class="load">On récupère tes parties, une minute environ.</p>`;
}
export function hero(p) {
  const r = p.riot, k = r?.rank;
  return `<section class="hero"><h1>${esc(r?.name || p.handle)}</h1>${k ? `<div class="rank">${rankIcon(k.tier, k.name)}<div><div class="row"><p class="big">${esc(k.name)}</p><p class="big">${k.needed ? "" : `${k.rr} RR`}</p></div>
    ${k.needed ? `<p class="soft">Encore ${k.needed} partie${k.needed > 1 ? "s" : ""} de placement</p>` : `<div class="bar" role="img" aria-label="${k.rr} RR sur 100"><i style="--v:${Math.min(100, k.rr)}%"></i></div><div class="row soft"><p>MMR ${nb(k.mmr)}</p><p>${sign(k.last)}</p></div>`}</div></div>` : state(r)}</section>`;
}
const three = () => picks(prefs()).slice(0, 3);
export const tri = (a, edit) => { const h = three().map((k) => `<span><b>${PICK[k][1](a)}</b><small>${PICK[k][0]}</small></span>`).join(""); return edit ? `<button class="tri" data-do="picks" aria-label="Choisir mes stats">${h}</button>` : `<div class="tri">${h}</div>`; };

export const mapList = (l) => `<div class="maps">${byMap(l).map((m) => `<details class="map"><summary style="${mapBg(m.k, true)}"><h2>${esc(m.k)}</h2>${agentIcon(m.agents[0].k)}<b>${pct(m.wr)}</b></summary><ul>${m.agents.slice(0, 4).map((a) => `<li>${agentIcon(a.k)}<span>${esc(a.k)}</span><small>${a.n} partie${a.n > 1 ? "s" : ""}</small><b>${pct(a.wr)}</b></li>`).join("")}</ul></details>`).join("")}</div>`;
export function gameRow(g, rr) {
  const r = (rr || []).find((x) => x.id === g.id), a = agg([g]);
  return `<details class="game ${g.win === 1 ? "w" : ""}"><summary>${agentIcon(g.agent)}<span><b>${esc(g.map)}</b><small>${day(g.at)}</small></span><span class="end"><b>${g.rw != null ? `${g.rw}-${g.rl}` : ""}</b><small>${r ? `${sign(r.ch)} RR` : g.win === 1 ? "Victoire" : g.win === 0 ? "Défaite" : ""}</small></span></summary><div class="tri"><span><b>${g.k}/${g.d}/${g.a}</b><small>K/D/A</small></span><span><b>${pct(a.head)}</b><small>HS</small></span><span><b>${nb(a.acs)}</b><small>ACS</small></span></div></details>`;
}

export function curve(rr) {
  if (rr.length < 3) return `<p class="soft">La courbe apparaît après trois parties classées.</p>`;
  const W = 640, H = 190, v = rr.map((x) => x.elo), lo = Math.min(...v) - 12, hi = Math.max(...v) + 12, x = (i) => 8 + (i * (W - 16)) / (rr.length - 1), y = (e) => H - 8 - ((e - lo) / (hi - lo)) * (H - 16);
  const pts = rr.map((g, i) => `${x(i).toFixed(1)},${y(g.elo).toFixed(1)}`).join(" "), steps = [];
  for (let t = Math.ceil(lo / 100) * 100; t < hi; t += 100) steps.push(t);
  return `<div class="curve" data-curve='${esc(JSON.stringify(rr.map((g) => [g.map, g.ch, g.elo, g.at])))}'><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="MMR de ${v[0]} à ${v.at(-1)} sur ${rr.length} parties">${steps.map((t) => `<line x1="0" x2="${W}" y1="${y(t)}" y2="${y(t)}"/>`).join("")}<polyline points="${pts}"/></svg><i class="dot"></i><p class="tip"></p></div>`;
}
function curveOn(root) {
  const c = $(".curve", root); if (!c) return;
  const d = JSON.parse(c.dataset.curve), pts = $("polyline", c).getAttribute("points").split(" ").map((p) => p.split(",").map(Number)), dot = $(".dot", c), tip = $(".tip", c);
  const show = (e) => { const b = c.getBoundingClientRect(), i = Math.max(0, Math.min(d.length - 1, Math.round(((e.clientX - b.left) / b.width) * (d.length - 1)))), [m, ch, elo] = d[i], [px, py] = pts[i], X = (px / 640) * 100; dot.style.left = `${X}%`; dot.style.top = `${(py / 190) * 100}%`; tip.textContent = `${m} ${sign(ch)}, ${nb(elo)} MMR`; tip.style.left = `${Math.max(24, Math.min(76, X))}%`; c.classList.add("on"); };
  c.addEventListener("pointermove", show); c.addEventListener("pointerdown", show); c.addEventListener("pointerleave", () => c.classList.remove("on"));
}

const mine = () => P[S.me.id] || { riot: S.me.riot, games: [], rr: [], handle: S.me.handle };
const sel = (all) => (filter === "comp" ? comp(all) : filter === "tout" ? all.filter((g) => g.win != null) : comp(all).filter((g) => g.season === filter));
const pick = (all) => `<select class="pick" data-change="filter" aria-label="Parties prises en compte"><option value="comp">Classé</option>${[...new Set(all.map((g) => g.season).filter(Boolean))].map((s) => `<option value="${esc(s)}" ${s === filter ? "selected" : ""}>${esc(season(s))}</option>`).join("")}<option value="tout" ${filter === "tout" ? "selected" : ""}>Tous les modes</option></select>`;

const SUB = {
  maps: ["Maps", (p, l) => mapList(l)],
  agents: ["Agents", (p, l) => group(l, "agent").sort((a, b) => b.n - a.n).map((x) => `<div class="agent">${agentIcon(x.k)}<span><b>${esc(x.k)}</b><small>${x.n} partie${x.n > 1 ? "s" : ""}</small></span><span class="end"><b>${pct(x.wr)}</b><small>K/D ${nb(x.kd, 2)}</small></span></div>`).join("")],
  parties: ["Parties", (p, l) => l.slice(0, more).map((g) => gameRow(g, p.rr)).join("") + (l.length > more ? `<button class="btn line" data-do="moregames">Voir plus</button>` : "")],
  forme: ["Forme", (p, l) => { const a = agg(l), f = facts(l).slice(0, 3); return `${curve(p.rr || [])}<div class="tri"><span><b>${pct(a.head)}</b><small>Tête</small></span><span><b>${pct(a.body)}</b><small>Corps</small></span><span><b>${pct(a.leg)}</b><small>Jambes</small></span></div>${f.map((x) => `<div class="fact"><h2>${esc(x.t)}</h2><p class="soft">${esc(x.d)}</p></div>`).join("")}`; }],
};
export function html(a) {
  const p = mine(), all = p.games || [];
  if (Object.hasOwn(SUB, a[0] || "") && all.length) { const [t, f] = SUB[a[0]], l = sel(all); return top(t, "moi", pick(all)) + (l.length ? f(p, l) : `<p class="soft">Aucune partie.</p>`); }
  const l = comp(all), g = l.slice(0, 20), best = rankBy(byMap(l).filter((m) => m.n > 2))[0], rr = (p.rr || []).slice(-10), sum = rr.reduce((n, x) => n + x.ch, 0);
  const inv = S.plans.find((x) => !x.mine && x.at > Date.now() && x.guests.some((i) => i.id === S.me.id && !i.answer));
  return `${top()}${inv ? `<section class="call"><p class="big">${esc(inv.host)} t'invite</p><p>${day(inv.at)} à ${hour(inv.at)}</p><div class="two"><button class="btn" data-do="answer" data-id="${esc(inv.id)}" data-a="yes">Présent</button><button class="btn line" data-do="answer" data-id="${esc(inv.id)}" data-a="no">Absent</button></div></section>` : ""}
  <div class="split"><div>${hero(p)}${g.length ? tri(agg(g), true) : ""}<a class="btn ping" href="#jouer/chauffe">S'échauffer</a></div>
  ${all.length ? `<nav class="lines" aria-label="Mes stats">${line("moi/maps", "Maps", best ? esc(best.k) : "")}${line("moi/agents", "Agents", `<i class="faces">${group(l, "agent").sort((x, y) => y.n - x.n).slice(0, 3).map((x) => agentIcon(x.k)).join("")}</i>`)}${line("moi/parties", "Parties", `<i class="ticks" role="img" aria-label="${l.slice(0, 5).filter((x) => x.win === 1).length} victoires sur les 5 dernières">${l.slice(0, 5).reverse().map((x) => `<u class="${x.win === 1 ? "w" : ""}"></u>`).join("")}</i>`)}${line("moi/forme", "Forme", rr.length ? `${sign(sum)} RR` : "")}</nav>` : ""}</div>
  ${p.riot?.rank && p.riot.err ? `<p class="soft">${esc(p.riot.err)}</p>` : ""}`;
}
export const after = curveOn;
export const actions = {
  filter: (s) => { filter = s.value; s.blur(); draw(true); },
  moregames: () => { more += 20; draw(true); },
  picks: () => { const on = three(); sheet("Mes 3 stats", `<form data-form="savepicks">${Object.entries(PICK).map(([k, [t]]) => `<label class="chk"><input type="checkbox" name="k" value="${k}" ${on.includes(k) ? "checked" : ""}><span>${t}</span></label>`).join("")}<button class="btn">Enregistrer</button></form>`); },
  savepicks: async (f) => { const l = $$("input:checked", f).map((i) => i.value); if (!l.length || l.length > 3) return toast(l.length ? "Trois stats au maximum." : "Choisis au moins une stat.", true); await savePrefs({ picks: l }); f.closest("dialog").close(); draw(true); },
};
