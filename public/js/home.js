import { S, P, prefs, savePrefs, draw } from "./app.js";
import { $, $$, esc, icon, nb, pct, sign, day, hour, fold, sheet, toast } from "./ui.js";
import { rankIcon, portrait, agentIcon, mapBg } from "./game.js";
import { agg, group, rankBy, isComp, facts, streak, PICK, picks } from "./calc.js";
import { matchRow } from "./stats.js";

export function hero(p, small) {
  const r = p.riot, k = r?.rank, comp = (p.games || []).filter(isComp), top = rankBy(group(comp.length ? comp : p.games || [], "agent"))[0];
  if (!k) return `<section class="hero"><div class="who"><h1>${esc(r?.name || p.handle)}</h1>${state(r)}</div></section>`;
  return `<section class="hero ${small ? "sm" : ""}">
    <div class="who"><h1>${esc(r.name)}<small>#${esc(r.tag)}</small></h1>
      <div class="rank">${rankIcon(k.tier, k.name)}<div><h2>${esc(k.name)}</h2>
        ${k.needed ? `<p>Encore ${k.needed} partie${k.needed > 1 ? "s" : ""} de placement</p>` : `<p class="rr"><b>${k.rr}</b> RR <span class="${k.last >= 0 ? "up" : "dn"}">${sign(k.last)}</span></p><div class="bar" role="img" aria-label="${k.rr} RR sur 100"><i style="--v:${Math.min(100, k.rr)}%"></i></div>`}</div></div>
      <dl class="kv"><div><dt>MMR</dt><dd>${nb(k.mmr)}</dd></div>${k.place ? `<div><dt>Classement</dt><dd>${nb(k.place)}<sup>e</sup></dd></div>` : ""}${k.peak ? `<div><dt>Record</dt><dd class="pk">${rankIcon(k.peak.tier, k.peak.name)}${esc(k.peak.name)}</dd></div>` : ""}${top ? `<div><dt>Agent</dt><dd class="pk">${agentIcon(top.k)}${esc(top.k)}</dd></div>` : ""}</dl>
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
    ${steps.map((t) => `<line class="tier" x1="0" x2="${W}" y1="${y(t)}" y2="${y(t)}"/>`).join("")}<polygon class="area" points="8,${H} ${pts} ${W - 8},${H}"/><polyline pathLength="1" points="${pts}"/></svg><i class="dot"></i><p class="tip"></p></div>`;
}
export function curveOn(root) {
  const c = $(".curve", root); if (!c) return;
  const d = JSON.parse(c.dataset.curve), pts = $("polyline", c).getAttribute("points").split(" ").map((p) => p.split(",").map(Number)), dot = $(".dot", c), tip = $(".tip", c);
  const show = (i) => { const [m, ch, elo, at] = d[i], [px, py] = pts[i], X = (px / 640) * 100; dot.style.left = `${X}%`; dot.style.top = `${(py / 190) * 100}%`; tip.textContent = `${m} ${sign(ch)} RR, ${nb(elo)} MMR, ${day(at).toLowerCase()}`; tip.style.left = `${Math.max(18, Math.min(82, X))}%`; c.classList.add("on"); };
  c.addEventListener("pointermove", (e) => { const b = c.getBoundingClientRect(); show(Math.max(0, Math.min(d.length - 1, Math.round(((e.clientX - b.left) / b.width) * (d.length - 1))))); });
  c.addEventListener("pointerleave", () => c.classList.remove("on"));
}

export const numbers = (a) => `<dl class="nums big">${picks(prefs()).map((k) => `<div><dt>${PICK[k][0]}</dt><dd>${PICK[k][1](a)}</dd></div>`).join("")}<button class="ic" data-do="picks" aria-label="Choisir mes stats">${icon("reglages")}</button></dl>`;

export function html() {
  const p = P[S.me.id] || { riot: S.me.riot, games: [], rr: [], handle: S.me.handle }, g = p.games || [], comp = g.filter(isComp), l = comp.length ? comp : g, f = facts(l).slice(0, 4), run = streak(l), rr = p.rr || [], sum = rr.slice(-10).reduce((n, x) => n + x.ch, 0);
  const next = S.plans.find((x) => x.at > Date.now() - 36e5 && x.guests.find((i) => i.id === S.me.id)?.answer !== "no"), done = S.log.some((x) => new Date(x.at).toDateString() === new Date().toDateString());
  return `${hero(p)}
  ${g.length ? numbers(agg(l.slice(0, 20))) : ""}
  <div class="tiles"><a class="task ${done ? "ok" : ""}" href="#entrainement/programmes">${icon("entrainement")}<h3>${done ? "Échauffement fait" : "S'échauffer"}</h3></a><a class="task" href="#sessions">${icon("sessions")}<h3>${next ? `${day(next.at)}, ${hour(next.at)}` : "Prévoir une session"}</h3></a></div>
  ${g.length ? `<div class="folds">${fold("prog", "Progression", curve(rr), { open: true, side: rr.length ? `<b class="${sum >= 0 ? "up" : "dn"}">${sign(sum)} RR</b> en ${Math.min(10, rr.length)} parties` : "" })}
  ${f.length ? fold("faits", "À retenir", `<div class="facts">${f.map((x) => `<article ${x.map ? `style="${mapBg(x.map)}" class="pic"` : ""}>${x.agent ? agentIcon(x.agent) : ""}<h3>${esc(x.t)}</h3><p>${esc(x.d)}</p></article>`).join("")}</div>`, { side: esc(f[0].t) }) : ""}
  ${fold("last", "Dernières parties", `<div class="games">${g.slice(0, 5).map((x) => matchRow(x, rr)).join("")}</div>`, { side: Math.abs(run) > 1 ? `${Math.abs(run)} ${run > 0 ? "victoires" : "défaites"} de suite` : "" })}</div>` : ""}
  ${p.riot?.rank && p.riot.err ? `<p class="warn">${esc(p.riot.err)}</p>` : ""}`;
}
export const after = curveOn;
export const actions = {
  picks: () => { const on = picks(prefs()); sheet("Tes 4 stats", `<form data-form="savepicks">${Object.entries(PICK).map(([k, [t]]) => `<label class="chk"><input type="checkbox" name="k" value="${k}" ${on.includes(k) ? "checked" : ""}><span>${t}</span></label>`).join("")}<button class="btn">Afficher ces stats</button></form>`, "small"); },
  savepicks: async (f) => { const l = $$("input:checked", f).map((i) => i.value); if (!l.length || l.length > 4) return toast(l.length ? "Quatre stats au maximum." : "Choisis au moins une stat.", true); await savePrefs({ picks: l }); f.closest("dialog").close(); draw(true); },
};
