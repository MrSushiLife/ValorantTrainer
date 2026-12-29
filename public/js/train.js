import { S, P, prefs, savePrefs, api, draw, refresh, route } from "./app.js";
import { $, $$, esc, icon, nb, pct, day, mmss, sheet, ask, toast, sameDay } from "./ui.js";
import { GAMES, convert, edpi, cm360, cmText, agg, isComp } from "./calc.js";
import { play, DRILLS } from "./aim.js";

const DEF = [
  { id: "d1", name: "Avant une ranked", steps: [{ t: "Grille, poignet détendu", m: 3, g: "grille" }, { t: "Stand de tir : 100 bots en facile, uniquement la tête", m: 4 }, { t: "Stand de tir : 50 bots en moyen, tap et strafe", m: 3 }, { t: "Match à mort, Vandal, sans regarder le score", m: 8 }] },
  { id: "d2", name: "Express", steps: [{ t: "Flick", m: 2, g: "flick" }, { t: "Stand de tir : 100 bots en moyen", m: 4 }, { t: "Contrôle du recul contre un mur, Vandal puis Phantom", m: 2 }] },
  { id: "d3", name: "Gros entraînement", steps: [{ t: "Suivi", m: 3, g: "suivi" }, { t: "Flick", m: 3, g: "flick" }, { t: "Grille", m: 3, g: "grille" }, { t: "Stand de tir : bots en difficile", m: 6 }, { t: "Partie perso : tes lineups et tes smokes sur la map du jour", m: 10 }, { t: "Match à mort, Sheriff", m: 8 }, { t: "Match à mort, ton arme principale", m: 8 }] },
];
export const routines = () => prefs().routines || DEF;
const sens = () => ({ dpi: 800, sens: 0.4, ads: 1, scoped: 1, hz: 1000, ...prefs().sens });
const total = (r) => r.steps.reduce((n, s) => n + s.m, 0);
const tabs = (t) => `<div class="head"><h1 class="ttl">Entrainement</h1><div class="seg" role="group" aria-label="Partie">${[["programmes", "Échauffement"], ["visee", "Visée"], ["sensi", "Sensi"]].map(([k, n]) => `<a href="#entrainement/${k}" ${k === t ? 'aria-current="true"' : ""}>${n}</a>`).join("")}</div></div>`;

// ---------- sensi ----------
const pad = (s) => { const c = cm360(s), w = 45, half = c / 2, k = Math.min(1, half / w); return `<div class="pad" role="img" aria-label="Demi-tour en ${nb(half, 1)} cm de tapis"><i style="--w:${k * 100}%"></i><p>${half > w ? `Un demi-tour demande ${nb(half, 1)} cm, plus qu'un tapis de 45 cm` : `Un demi-tour : ${nb(half, 1)} cm sur un tapis de 45 cm`}</p></div>`; };
const figures = (s) => `<dl class="nums big"><div><dt>eDPI</dt><dd>${nb(edpi(s))}</dd></div><div><dt>Tour complet</dt><dd>${cmText(s)}</dd></div><div><dt>Au viseur</dt><dd>${nb(s.sens * s.ads, 3)}</dd></div><div><dt>À la lunette</dt><dd>${nb(s.sens * s.scoped, 3)}</dd></div></dl>${pad(s)}`;
function sensi() {
  const s = sens(), h = prefs().hist || [], cr = prefs().cross || [], games = (P[S.me.id]?.games || []).filter(isComp);
  const f = (n, t, step, min, max) => `<label>${t}<input name="${n}" type="number" inputmode="decimal" step="${step}" min="${min}" max="${max}" value="${s[n]}" required data-input="sensin"></label>`;
  return `<div class="cols"><section><h2>Ta sensi</h2><form data-form="sens" class="fields">${f("dpi", "DPI de la souris", 1, 50, 32000)}${f("sens", "Sensibilité en jeu", "any", 0.01, 10)}${f("ads", "Multiplicateur viseur", "any", 0.1, 5)}${f("scoped", "Multiplicateur lunette", "any", 0.1, 5)}${f("hz", "Fréquence (Hz)", 1, 125, 8000)}<button class="btn">Enregistrer ma sensi</button></form><div id="fig">${figures(s)}</div></section>
  <aside><h2>Venir d'un autre jeu</h2><form class="fields one" data-form="none"><label>Jeu<select id="cg" data-change="conv">${Object.entries(GAMES).slice(1).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join("")}</select></label><label>Sensibilité dans ce jeu<input id="cv" type="number" step="any" min="0" value="1" data-input="conv"></label></form><p class="out">Dans Valorant : <b id="co">${nb(convert(1, "cs2", "valorant"), 3)}</b></p><p class="soft">À DPI égal.</p></aside></div>
  ${h.length ? `<section><h2>Tes essais</h2><div class="scroll"><table class="tab"><thead><tr><th>Depuis</th><th>Sensi</th><th>eDPI</th><th>Parties classées</th><th>K/D</th><th>Tête</th></tr></thead><tbody>${h.map((x, i) => { const g = games.filter((m) => m.at >= x.at && (!i || m.at < h[i - 1].at)), a = agg(g); return `<tr><th scope="row">${day(x.at)}</th><td>${nb(x.sens, 3)} à ${nb(x.dpi)}</td><td>${nb(edpi(x))}</td><td>${g.length}</td><td>${nb(a.kd, 2)}</td><td>${pct(a.head)}</td></tr>`; }).join("")}</tbody></table></div><p class="soft">Compare tes sensis après au moins une vingtaine de parties chacune.</p></section>` : ""}
  <section><h2>Tes viseurs</h2><ul class="cross">${cr.map((c, i) => `<li><b>${esc(c.name)}</b><code>${esc(c.code)}</code><button class="btn line" data-do="copy" data-text="${esc(c.code)}" data-ok="Code copié. Colle-le dans Valorant.">${icon("copy")}Copier</button><button class="ic" data-do="delcross" data-i="${i}" aria-label="Supprimer ${esc(c.name)}">${icon("trash")}</button></li>`).join("")}</ul>
  <form data-form="cross" class="fields"><label>Nom<input name="name" maxlength="30" required placeholder="Point vert"></label><label class="wide">Code du viseur<input name="code" maxlength="400" required placeholder="0;P;c;1;..." autocomplete="off" spellcheck="false"></label><button class="btn line">Ajouter ce viseur</button></form></section>`;
}
const read = (f) => Object.fromEntries(["dpi", "sens", "ads", "scoped", "hz"].map((k) => [k, Number(f.elements[k].value)]));

// ---------- programmes ----------
function days() {
  const now = new Date(), out = []; let run = 0;
  for (let i = 27; i >= 0; i--) { const d = new Date(now); d.setDate(now.getDate() - i); const s = S.log.filter((x) => sameDay(x.at, d)).reduce((n, x) => n + x.secs, 0); out.push([d, s]); }
  for (let i = out.length - 1; i >= 0; i--) { if (out[i][1]) run++; else if (i < out.length - 1) break; }
  return `<div class="days">${out.map(([d, s]) => `<i style="--v:${Math.min(1, s / 1200)}" title="${day(d)} : ${s ? `${Math.round(s / 60)} min` : "rien"}"></i>`).join("")}</div><p>${run > 1 ? `${run} jours d'affilée. ` : ""}${out.filter((x) => x[1]).length} jours d'échauffement sur les 28 derniers.</p>`;
}
const progs = () => `<section><h2>Tes programmes</h2><div class="progs">${routines().map((r) => `<article><h3>${esc(r.name)}</h3><p>${total(r)} minutes</p><ol>${r.steps.map((s) => `<li><span>${esc(s.t)}</span><b>${s.m} min</b></li>`).join("")}</ol><div class="btns"><button class="btn" data-do="runprog" data-id="${esc(r.id)}">${icon("play")}Lancer</button><button class="btn line" data-do="editprog" data-id="${esc(r.id)}">Modifier</button></div></article>`).join("")}<button class="new" data-do="editprog">${icon("plus")}Créer un programme</button></div></section><section><h2>Ta régularité</h2>${days()}</section>`;
const stepRow = (s = { t: "", m: 3 }) => `<li><label class="wide">Étape<input name="t" maxlength="120" required value="${esc(s.t)}"></label><label>Minutes<input name="m" type="number" min="1" max="60" required value="${s.m}"></label><label>Exercice<select name="g"><option value="">En jeu</option>${Object.entries(DRILLS).map(([k, d]) => `<option value="${k}" ${s.g === k ? "selected" : ""}>${d.name}</option>`).join("")}</select></label><button type="button" class="ic" data-do="delstep" aria-label="Retirer cette étape">${icon("trash")}</button></li>`;

function runner(r) {
  const box = document.createElement("dialog"); box.className = "run";
  let i = 0, left = r.steps[0].m * 60, on = true, spent = 0, last = Date.now(), wake = null, closed = false;
  navigator.wakeLock?.request("screen").then((w) => { wake = w; if (closed) w.release(); }, () => {});
  const view = () => { const s = r.steps[i], n = r.steps[i + 1]; box.innerHTML = `<header><p>${esc(r.name)}</p><button class="x" data-r="quit" aria-label="Arrêter">${icon("x")}</button></header><div class="steps">${r.steps.map((_, k) => `<i ${k < i ? 'class="ok"' : ""}><b></b></i>`).join("")}</div><h2>${esc(s.t)}</h2><p class="clock"></p>${s.g ? `<button class="btn line" data-r="drill">Ouvrir l'exercice ${DRILLS[s.g].name}</button>` : ""}<div class="btns"><button class="btn" data-r="pause">${icon("pause")}<span>Pause</span></button><button class="btn line" data-r="next">${icon("next")}${n ? "Étape suivante" : "Terminer"}</button></div><p class="then">${n ? `Ensuite : ${esc(n.t)}` : "Dernière étape"}</p>`; tick(); };
  const tick = () => { $(".clock", box).textContent = mmss(Math.ceil(left)); $$(".steps i b", box)[i].style.width = `${100 - (left / (r.steps[i].m * 60)) * 100}%`; };
  const beep = () => { try { const a = new AudioContext(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.16, a.currentTime); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.5); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + 0.5); o.onended = () => a.close(); } catch {} };
  const stop = async () => { if (closed) return; closed = true; clearInterval(t); wake?.release(); box.close(); box.remove(); if (spent >= 60) { try { await api("log", { name: r.name, secs: Math.round(spent) }); toast(`Échauffement noté : ${Math.round(spent / 60)} min.`); await refresh(true); } catch (e) { toast(e.message, true); } } };
  const next = () => { if (++i >= r.steps.length) { i--; return stop(); } left = r.steps[i].m * 60; view(); };
  // Basé sur l'horloge : le chrono reste juste même quand le navigateur est en arrière-plan.
  const t = setInterval(() => { const n = Date.now(), d = (n - last) / 1000; last = n; if (!on) return; const u = Math.min(d, left); left -= d; spent += u; if (left <= 0) { beep(); next(); } else tick(); }, 250);
  box.addEventListener("click", (e) => { const b = e.target.closest("[data-r]"); if (!b) return; ({ quit: stop, next, drill: () => play(r.steps[i].g, sens(), save), pause: () => { on = !on; $("span", b).textContent = on ? "Pause" : "Reprendre"; box.classList.toggle("off", !on); } })[b.dataset.r](); });
  box.addEventListener("cancel", (e) => { e.preventDefault(); stop(); });
  $("#layer").append(box); view(); box.showModal();
}

// ---------- visée ----------
const save = (r) => api("score", r).then(() => refresh(), (e) => toast(e.message, true));
const spark = (l) => { if (l.length < 2) return ""; const v = l.map((s) => s.pts), lo = Math.min(...v), hi = Math.max(...v); return `<svg class="spark" viewBox="0 0 200 50" preserveAspectRatio="none" role="img" aria-label="Tes ${l.length} derniers scores"><polyline points="${v.map((p, i) => `${(i * 200) / (v.length - 1)},${46 - ((p - lo) / (hi - lo || 1)) * 42}`).join(" ")}"/></svg>`; };
const aim = () => `<section><p class="lead">Le stand reprend ta sensi Valorant : ${nb(sens().sens, 3)} à ${nb(sens().dpi)} DPI. Il lui faut une souris.</p><div class="drills">${Object.entries(DRILLS).map(([k, d]) => { const l = S.scores.filter((s) => s.game === k).slice(-15), fr = S.friends.filter((f) => f.best?.[k]).sort((a, b) => b.best[k] - a.best[k]); const lead = [...fr.map((f) => [f.handle, f.best[k]]), ...(S.best[k] ? [["Toi", S.best[k]]] : [])].sort((a, b) => b[1] - a[1]); return `<article><h3>${d.name}</h3><p>${d.text}</p>${lead.length ? `<ol>${lead.slice(0, 5).map(([n, p]) => `<li ${n === "Toi" ? 'class="me"' : ""}><span>${esc(n)}</span><b>${nb(p)}</b></li>`).join("")}</ol>` : `<p class="soft">Aucun score pour l'instant.</p>`}${spark(l)}<button class="btn" data-do="drill" data-k="${k}">${icon("play")}Jouer ${d.secs} s</button></article>`; }).join("")}</div></section>`;

const tab = (a) => (["sensi", "visee"].includes(a[0]) ? a[0] : "programmes");
export const html = (a) => tabs(tab(a)) + { sensi, visee: aim, programmes: progs }[tab(a)]();
export const actions = {
  none: () => {},
  sensin: (i) => { const s = read(i.form); if (s.dpi > 0 && s.sens > 0) $("#fig").innerHTML = figures(s); i.form.dataset.dirty = 1; },
  conv: () => { $("#co").textContent = nb(convert(Number($("#cv").value) || 0, $("#cg").value, "valorant"), 3); },
  sens: async (f) => { const s = read(f), h = prefs().hist || [], old = h[0]; await savePrefs({ sens: s, hist: old && old.dpi === s.dpi && old.sens === s.sens ? h : [{ at: Date.now(), dpi: s.dpi, sens: s.sens }, ...h].slice(0, 20) }); delete f.dataset.dirty; toast("Sensi enregistrée."); document.activeElement?.blur(); draw(true); },
  cross: async (f, d) => { await savePrefs({ cross: [...(prefs().cross || []), { name: d.name.trim(), code: d.code.trim() }].slice(-20) }); toast("Viseur ajouté."); draw(true); },
  delcross: async (b) => { await savePrefs({ cross: prefs().cross.filter((_, i) => i !== Number(b.dataset.i)) }); toast("Viseur supprimé."); draw(true); },
  drill: (b) => play(b.dataset.k, sens(), save),
  runprog: (b) => { const r = routines().find((x) => x.id === b.dataset.id); if (r?.steps.length) runner(r); },
  editprog: (b) => { const r = routines().find((x) => x.id === b.dataset.id); sheet(r ? "Modifier le programme" : "Créer un programme", `<form data-form="prog" data-id="${esc(r?.id || "")}"><label>Nom<input name="name" maxlength="40" required value="${esc(r?.name || "")}"></label><ol class="edit">${(r?.steps || [undefined]).map((s) => stepRow(s)).join("")}</ol><button type="button" class="btn line" data-do="addstep">${icon("plus")}Ajouter une étape</button><div class="btns"><button class="btn">Enregistrer le programme</button>${r ? `<button type="button" class="link" data-do="delprog" data-id="${esc(r.id)}">Supprimer</button>` : ""}</div></form>`); },
  addstep: (b) => { const l = $(".edit", b.closest("form")); if (l.children.length < 15) l.insertAdjacentHTML("beforeend", stepRow()); $("li:last-child input", l).focus(); },
  delstep: (b) => { const l = b.closest("ol"); if (l.children.length > 1) b.closest("li").remove(); else toast("Il faut au moins une étape.", true); },
  prog: async (f, d) => { const r = { id: f.dataset.id || `p${Date.now()}`, name: d.name.trim(), steps: $$(".edit li", f).map((l) => ({ t: $("[name=t]", l).value.trim(), m: Number($("[name=m]", l).value), ...($("[name=g]", l).value && { g: $("[name=g]", l).value }) })) }, l = routines(); await savePrefs({ routines: l.some((x) => x.id === r.id) ? l.map((x) => (x.id === r.id ? r : x)) : [...l, r] }); f.closest("dialog").close(); toast("Programme enregistré."); draw(true); },
  delprog: async (b) => { if (!(await ask("Supprimer ce programme ?", "Tes jours d'échauffement restent comptés.", "Supprimer"))) return; await savePrefs({ routines: routines().filter((r) => r.id !== b.dataset.id) }); b.closest("dialog").close(); toast("Programme supprimé."); draw(true); },
};
