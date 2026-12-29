import { S, P, prefs } from "./app.js";
import { $, esc, icon, nb, pct, sign, day, hour, ago, season } from "./ui.js";
import { rankIcon, portrait, agentIcon, mapBg } from "./game.js";
import { agg, group, rankBy, isComp, facts, streak, cmText, edpi } from "./calc.js";
import { matchRow } from "./stats.js";

export function hero(p, small) {
  const r = p.riot, k = r?.rank, comp = (p.games || []).filter(isComp), top = rankBy(group(comp.length ? comp : p.games || [], "agent"))[0];
  if (!k) return `<section class="hero"><div class="who"><h1>${esc(r?.name || p.handle)}</h1>${state(r)}</div></section>`;
  return `<section class="hero ${small ? "sm" : ""}">
    <div class="who"><h1>${esc(r.name)}<small>#${esc(r.tag)}</small></h1>${r.level ? `<p>Niveau ${nb(r.level)}</p>` : ""}
      <div class="rank">${rankIcon(k.tier, k.name)}<div><h2>${esc(k.name)}</h2>
        ${k.needed ? `<p>Encore ${k.needed} partie${k.needed > 1 ? "s" : ""} de placement</p>` : `<p class="rr"><b>${k.rr}</b> RR <span class="${k.last >= 0 ? "up" : "dn"}">${sign(k.last)} à la dernière</span></p><div class="bar" role="img" aria-label="${k.rr} RR sur 100"><i style="--v:${Math.min(100, k.rr)}%"></i></div>`}</div></div>
      <dl class="kv"><div><dt>MMR</dt><dd>${nb(k.mmr)}</dd></div>${k.place ? `<div><dt>Classement</dt><dd>${nb(k.place)}<sup>e</sup></dd></div>` : ""}${k.peak ? `<div><dt>Record, ${esc(season(k.peak.season))}</dt><dd class="pk">${rankIcon(k.peak.tier, k.peak.name)}${esc(k.peak.name)}</dd></div>` : ""}${top ? `<div><dt>Agent du moment</dt><dd class="pk">${agentIcon(top.k)}${esc(top.k)}, ${pct(top.wr)}</dd></div>` : ""}</dl>
    </div>${top ? portrait(top.k) : ""}</section>`;
}
export function state(r) {
  if (!r) return `<p>Aucun tracker relié.</p>`;
  if (r.err) return `<p class="warn">${esc(r.err)}</p>`;
  if (!S.hasKey) return S.me.admin ? `<p>Il manque la clé de stats pour lire ton rang.</p><a class="btn" href="#reglages">Ajouter la clé</a>` : `<p>L'admin n'a pas encore ajouté la clé de stats.</p>`;
  return `<p class="load">On récupère tes parties. Ça prend une minute la première fois.</p>`;
}

export function curve(rr) {
  if (rr.length < 3) return `<p class="soft">La courbe apparaît après trois parties classées.</p>`;
  const W = 640, H = 190, v = rr.map((x) => x.elo), lo = Math.min(...v) - 12, hi = Math.max(...v) + 12, x = (i) => 8 + (i * (W - 16)) / (rr.length - 1), y = (e) => H - 8 - ((e - lo) / (hi - lo)) * (H - 16);
  const pts = rr.map((g, i) => `${x(i).toFixed(1)},${y(g.elo).toFixed(1)}`).join(" "), steps = [];
  for (let t = Math.ceil(lo / 100) * 100; t < hi; t += 100) steps.push(t);
  return `<div class="curve" data-curve='${esc(JSON.stringify(rr.map((g) => [g.map, g.ch, g.elo, g.at])))}'><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="MMR de ${v[0]} à ${v.at(-1)} sur ${rr.length} parties">
    ${steps.map((t) => `<line class="tier" x1="0" x2="${W}" y1="${y(t)}" y2="${y(t)}"/>`).join("")}<polygon class="area" points="8,${H} ${pts} ${W - 8},${H}"/><polyline pathLength="1" points="${pts}"/></svg><i class="dot"></i><p class="tip"></p></div><p class="soft">${steps.length ? "Les traits marquent les changements de rang. " : ""}${rr.length} dernières parties classées.</p>`;
}
export function curveOn(root) {
  const c = $(".curve", root); if (!c) return;
  const d = JSON.parse(c.dataset.curve), pts = $("polyline", c).getAttribute("points").split(" ").map((p) => p.split(",").map(Number)), dot = $(".dot", c), tip = $(".tip", c);
  const show = (i) => { const [m, ch, elo, at] = d[i], [px, py] = pts[i], X = (px / 640) * 100; dot.style.left = `${X}%`; dot.style.top = `${(py / 190) * 100}%`; tip.textContent = `${m} ${sign(ch)} RR, ${nb(elo)} MMR, ${day(at).toLowerCase()}`; tip.style.left = `${Math.max(18, Math.min(82, X))}%`; c.classList.add("on"); };
  c.addEventListener("pointermove", (e) => { const b = c.getBoundingClientRect(); show(Math.max(0, Math.min(d.length - 1, Math.round(((e.clientX - b.left) / b.width) * (d.length - 1))))); });
  c.addEventListener("pointerleave", () => c.classList.remove("on"));
}

export function html() {
  const p = P[S.me.id] || { riot: S.me.riot, games: [], rr: [], handle: S.me.handle }, g = (p.games || []), comp = g.filter(isComp), l = comp.length ? comp : g, last = agg(l.slice(0, 20)), sens = prefs().sens;
  const next = S.plans.find((x) => x.at > Date.now() - 36e5 && !(x.guests.find((i) => i.id === S.me.id)?.answer === "no")), f = facts(l).slice(0, 4);
  const done = S.log.some((x) => new Date(x.at).toDateString() === new Date().toDateString()), run = streak(l);
  return `${hero(p)}
  ${g.length ? `<div class="cols"><section><h2>Ta progression</h2>${curve(p.rr || [])}
    <dl class="nums"><div><dt>Victoires</dt><dd>${pct(last.wr)}</dd></div><div><dt>K/D</dt><dd>${nb(last.kd, 2)}</dd></div><div><dt>Score par manche</dt><dd>${nb(last.acs)}</dd></div><div><dt>Tirs à la tête</dt><dd>${pct(last.head)}</dd></div></dl><p class="soft">Sur tes ${last.n} dernières parties${comp.length ? " classées" : ""}.</p></section>
  <aside>
    <a class="task ${done ? "ok" : ""}" href="#entrainement/programmes"><h3>${done ? "Échauffement fait" : "Échauffe-toi avant de lancer"}</h3><p>${done ? "Tu peux lancer une ranked." : "Choisis un programme, l'appli tient le chrono."}</p></a>
    <a class="task" href="#sessions">${next ? `<h3>${day(next.at)} à ${hour(next.at)}</h3><p>${next.note ? esc(next.note) : "Session"}${next.mine ? "" : `, avec ${esc(next.host)}`}</p>` : `<h3>Aucune session prévue</h3><p>Propose une heure à tes amis.</p>`}</a>
    <a class="task" href="#entrainement/sensi">${sens ? `<h3>Sensi ${nb(sens.sens, 3)} à ${nb(sens.dpi)} DPI</h3><p>eDPI ${nb(edpi(sens))}, ${cmText(sens)} pour un tour</p>` : `<h3>Enregistre ta sensi</h3><p>Elle sert aussi dans les exercices de visée.</p>`}</a>
  </aside></div>
  ${f.length ? `<section><h2>Ce que disent tes parties</h2><div class="facts">${f.map((x) => `<article ${x.map ? `style="${mapBg(x.map)}" class="pic"` : ""}>${x.agent ? agentIcon(x.agent) : ""}<h3>${esc(x.t)}</h3><p>${esc(x.d)}</p></article>`).join("")}</div></section>` : ""}
  <section><div class="head"><h2>Dernières parties</h2>${Math.abs(run) > 1 ? `<p class="${run > 0 ? "up" : "dn"}">${Math.abs(run)} ${run > 0 ? "victoires" : "défaites"} de suite</p>` : ""}<a class="link" href="#stats">Toutes les stats</a></div><div class="games">${g.slice(0, 5).map((x) => matchRow(x, p.rr)).join("")}</div></section>` : ""}
  ${p.riot?.at && p.riot.rank ? `<p class="soft foot">Stats lues ${ago(p.riot.at)}.${p.riot.err ? ` ${esc(p.riot.err)}` : ""}</p>` : ""}`;
}
export const after = curveOn;
