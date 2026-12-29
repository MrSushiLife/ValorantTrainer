import { S, P, draw } from "./app.js";
import { $, $$, esc, icon, nb, pct, sign, day, hour, mmss, season, fold } from "./ui.js";
import { agentIcon, portrait, mapBg, rankIcon } from "./game.js";
import { agg, group, rankBy, byMap, isComp } from "./calc.js";
import { state, numbers } from "./home.js";

let mode = "comp", act = "", open = null, more = 12, sort = "n";
export function matchRow(g, rr) {
  const r = (rr || []).find((x) => x.id === g.id), a = agg([g]), res = g.win === 1 ? "Victoire" : g.win === 0 ? "Défaite" : g.win === 0.5 ? "Égalité" : esc(g.mode);
  return `<details class="game ${g.win === 1 ? "w" : g.win === 0 ? "l" : ""}"><summary style="${mapBg(g.map)}">${agentIcon(g.agent)}<div class="res"><b>${res}</b><span>${g.rw != null ? `${g.rw} à ${g.rl}` : ""}</span></div><div class="mp"><b>${esc(g.map)}</b><span>${day(g.at)}, ${hour(g.at)}</span></div><div class="kda"><b>${g.k} / ${g.d} / ${g.a}</b><span>${pct(a.head)} tête</span></div><div class="rrc">${r ? `<b class="${r.ch >= 0 ? "up" : "dn"}">${sign(r.ch)}</b><span>RR</span>` : ""}</div>${icon("down")}</summary>
    <dl class="nums"><div><dt>Score par manche</dt><dd>${nb(a.acs)}</dd></div><div><dt>Dégâts par manche</dt><dd>${nb(a.adr)}</dd></div><div><dt>Écart de dégâts</dt><dd>${g.rw != null ? sign(Math.round((g.dd - g.dr) / (g.rw + g.rl || 1))) : "–"}</dd></div><div><dt>K/D</dt><dd>${nb(a.kd, 2)}</dd></div>${g.len ? `<div><dt>Durée</dt><dd>${mmss(g.len / 1000)}</dd></div>` : ""}${g.tier ? `<div><dt>Ton rang</dt><dd>${rankIcon(g.tier)}</dd></div>` : ""}</dl></details>`;
}
export function mapWall(l, id = "me") {
  const maps = byMap(l); if (!maps.length) return "";
  const cur = maps.some((m) => m.k === open) ? open : maps[0].k;
  return `<div class="wall" data-wall="${id}">${maps.map((m) => { const best = m.agents[0]; return `<article class="strip" ${m.k === cur ? "data-open" : ""} data-map="${esc(m.k)}" style="${mapBg(m.k, true)}">
    <button data-do="strip" aria-expanded="${m.k === cur}"><h3>${esc(m.k)}</h3><b>${pct(m.wr)}</b></button>
    <div class="det"><div class="txt"><p>Meilleur agent</p><h4>${esc(best.k)}</h4><p>${pct(best.wr)} en ${best.n} partie${best.n > 1 ? "s" : ""}</p>
      <ul>${m.agents.slice(1, 3).map((a) => `<li>${agentIcon(a.k)}<span>${esc(a.k)}</span><b>${pct(a.wr)}</b></li>`).join("")}</ul></div>${portrait(best.k)}</div></article>`; }).join("")}</div>`;
}
const body = (a) => `<div class="hits"><svg viewBox="0 0 120 230" role="img" aria-label="Répartition des tirs"><path style="--o:${a.head * 2.6}" d="M46 6h28l6 10v20l-10 12H50L40 36V16z"/><path style="--o:${a.body}" d="M34 54h52l16 14v52l-12 4v-40l-4 46H34l-4-46v40l-12-4V68z"/><path style="--o:${a.leg * 2.6}" d="M34 136h52l-4 88H66l-6-60-6 60H38z"/></svg><dl><div><dt>Tête</dt><dd>${pct(a.head)}</dd></div><div><dt>Corps</dt><dd>${pct(a.body)}</dd></div><div><dt>Jambes</dt><dd>${pct(a.leg)}</dd></div></dl></div>`;

export function html() {
  const p = P[S.me.id], all = p?.games || [];
  if (!all.length) return `<h1 class="ttl">Stats</h1>${state(p?.riot || S.me.riot)}`;
  if (mode === "comp" && !all.some(isComp)) mode = "tout";
  const acts = [...new Set(all.map((g) => g.season).filter(Boolean))], l = all.filter((g) => (mode === "comp" ? isComp(g) : g.win != null) && (!act || g.season === act)), a = agg(l);
  const ags = group(l, "agent"), S1 = { n: (x) => x.n, wr: (x) => x.wr, kd: (x) => x.kd, head: (x) => x.head }, big = Math.max(...ags.map((x) => x.n), 1);
  ags.sort((x, y) => (S1[sort](y) || 0) - (S1[sort](x) || 0));
  const th = (k, t) => `<th scope="col" ${sort === k ? 'aria-sort="descending"' : ""}><button data-do="sortag" data-k="${k}">${t}${sort === k ? icon("down") : ""}</button></th>`;
  return `<div class="head"><h1 class="ttl">Stats</h1><div class="seg" role="group" aria-label="Mode"><button data-do="smode" data-m="comp" aria-pressed="${mode === "comp"}">Compétition</button><button data-do="smode" data-m="tout" aria-pressed="${mode === "tout"}">Tous les modes</button></div>
    <label class="mini">Acte<select data-change="act"><option value="">Tous</option>${acts.map((s) => `<option value="${esc(s)}" ${s === act ? "selected" : ""}>${esc(season(s))}</option>`).join("")}</select></label></div>
  ${l.length ? `${numbers(a)}<section>${mapWall(l)}</section>
  <div class="folds">${fold("agents", "Agents", `<div class="scroll"><table class="tab"><thead><tr><th scope="col">Agent</th>${th("n", "Parties")}${th("wr", "Victoires")}${th("kd", "K/D")}${th("head", "Tête")}</tr></thead><tbody>${ags.map((x) => `<tr><th scope="row"><div>${agentIcon(x.k)}<span>${esc(x.k)}</span></div></th><td><span class="cnt" style="--v:${(x.n / big) * 100}%">${x.n}</span></td><td class="${x.wr >= 0.5 ? "up" : ""}">${pct(x.wr)}</td><td>${nb(x.kd, 2)}</td><td>${pct(x.head)}</td></tr>`).join("")}</tbody></table></div>`, { side: `<i class="heads">${ags.slice(0, 4).map((x) => agentIcon(x.k)).join("")}</i>` })}
  ${fold("tirs", "Précision", body(a), { side: `${pct(a.head)} à la tête` })}
  ${fold("parties", "Parties", `<div class="games">${l.slice(0, more).map((g) => matchRow(g, p.rr)).join("")}</div>${l.length > more ? `<button class="btn line" data-do="moregames">Afficher plus</button>` : ""}`, { side: `${a.w} gagnées, ${a.lo} perdues` })}</div>` : `<p>Aucune partie avec ces filtres.</p>`}
  ${p.riot.loading ? `<p class="load">On remonte encore dans ton historique.</p>` : ""}`;
}
export const actions = {
  smode: (b) => { mode = b.dataset.m; draw(true); }, act: (s) => { act = s.value; s.blur(); draw(true); }, sortag: (b) => { sort = b.dataset.k; draw(true); }, moregames: () => { more += 20; draw(true); },
  // On change juste l'attribut : la transition CSS fait glisser les bandes
  strip: (b) => { const s = b.closest(".strip"), w = s.closest(".wall"); open = s.dataset.map; $$(".strip", w).forEach((x) => { x.toggleAttribute("data-open", x === s); $("button", x).setAttribute("aria-expanded", x === s); }); },
};
