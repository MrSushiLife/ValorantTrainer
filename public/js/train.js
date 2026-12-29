import { S, P, prefs, savePrefs, api, draw, refresh, route } from "./app.js";
import { $, $$, esc, icon, nb, pct, day, mmss, sheet, ask, toast, sameDay, fold, top, line } from "./ui.js";
import { GAMES, convert, edpi, cmText, agg, isComp } from "./calc.js";
import { play, DRILLS } from "./aim.js";

const DEF = [
  { id: "d1", name: "Avant une ranked", steps: [{ t: "Grille, poignet détendu", m: 3, g: "grille" }, { t: "Stand de tir : 100 bots en facile, uniquement la tête", m: 4 }, { t: "Stand de tir : 50 bots en moyen, tap et strafe", m: 3 }, { t: "Match à mort, Vandal, sans regarder le score", m: 8 }] },
  { id: "d2", name: "Express", steps: [{ t: "Flick", m: 2, g: "flick" }, { t: "Stand de tir : 100 bots en moyen", m: 4 }, { t: "Contrôle du recul contre un mur, Vandal puis Phantom", m: 2 }] },
  { id: "d3", name: "Gros entraînement", steps: [{ t: "Suivi", m: 3, g: "suivi" }, { t: "Flick", m: 3, g: "flick" }, { t: "Grille", m: 3, g: "grille" }, { t: "Stand de tir : bots en difficile", m: 6 }, { t: "Partie perso : tes lineups et tes smokes sur la map du jour", m: 10 }, { t: "Match à mort, Sheriff", m: 8 }, { t: "Match à mort, ton arme principale", m: 8 }] },
];
export const routines = () => prefs().routines || DEF;
const sens = () => ({ dpi: 800, sens: 0.4, ads: 1, scoped: 1, hz: 1000, ...prefs().sens });
const total = (r) => r.steps.reduce((n, s) => n + s.m, 0);

// ---------- sensi ----------
const figures = (s) => `<div class="tri"><span><b>${nb(edpi(s))}</b><small>eDPI</small></span><span><b>${cmText(s)}</b><small>cm/360</small></span></div>`;
function sensi() {
  const s = sens(), h = prefs().hist || [], cr = prefs().cross || [], games = (P[S.me.id]?.games || []).filter(isComp);
  const f = (n, t, step, min, max) => `<label>${t}<input name="${n}" type="number" inputmode="decimal" step="${step}" min="${min}" max="${max}" value="${s[n]}" required data-input="sensin"></label>`;
  return `<form data-form="sens" class="sens"><div class="two">${f("sens", "Sensi", "any", 0.01, 10)}${f("dpi", "DPI", 1, 50, 32000)}</div><div id="fig">${figures(s)}</div><button class="btn">Enregistrer</button>${fold("sensplus", "Avancé", `<div class="two">${f("ads", "Viseur", "any", 0.1, 5)}${f("scoped", "Lunette", "any", 0.1, 5)}${f("hz", "Hz", 1, 125, 8000)}</div>`)}</form>
  ${fold("viseurs", "Viseurs", `<ul class="cross">${cr.map((c, i) => `<li><b>${esc(c.name)}</b><code>${esc(c.code)}</code><button class="btn line" data-do="copy" data-text="${esc(c.code)}" data-ok="Code copié. Colle-le dans Valorant.">Copier</button><button class="ic" data-do="delcross" data-i="${i}" aria-label="Supprimer ${esc(c.name)}">${icon("trash")}</button></li>`).join("")}</ul><form data-form="cross"><label>Nom<input name="name" maxlength="30" required></label><label class="wide">Code<input name="code" maxlength="400" required placeholder="0;P;c;1;..." autocomplete="off" spellcheck="false"></label><button class="btn line">Ajouter</button></form>`, { side: cr.length || "" })}
  ${fold("conv", "Convertir", `<form class="two" data-form="none"><label>Jeu<select id="cg" data-change="conv">${Object.entries(GAMES).slice(1).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join("")}</select></label><label>Sensibilité<input id="cv" type="number" step="any" min="0" value="1" data-input="conv"></label><p class="out">Valorant : <b id="co">${nb(convert(1, "cs2", "valorant"), 3)}</b></p></form>`)}
  ${h.length ? fold("essais", "Résultats", `<div class="scroll"><table class="tab"><thead><tr><th>Sensi</th><th>Parties</th><th>K/D</th><th>HS</th></tr></thead><tbody>${h.map((x, i) => { const g = games.filter((m) => m.at >= x.at && (!i || m.at < h[i - 1].at)), a = agg(g); return `<tr><th scope="row">${nb(x.sens, 3)} / ${nb(x.dpi)}</th><td>${g.length}</td><td>${nb(a.kd, 2)}</td><td>${pct(a.head)}</td></tr>`; }).join("")}</tbody></table></div>`, { side: h.length }) : ""}`;
}
const read = (f) => Object.fromEntries(["dpi", "sens", "ads", "scoped", "hz"].map((k) => [k, Number(f.elements[k].value)]));

// ---------- programmes ----------
function days() {
  const now = new Date(), out = [];
  for (let i = 27; i >= 0; i--) { const d = new Date(now); d.setDate(now.getDate() - i); const s = S.log.filter((x) => sameDay(x.at, d)).reduce((n, x) => n + x.secs, 0); out.push([d, s]); }
  return `<div class="days">${out.map(([d, s]) => `<i style="--v:${Math.min(1, s / 1200)}" title="${day(d)} : ${s ? `${Math.round(s / 60)} min` : "rien"}"></i>`).join("")}</div>`;
}
const chauffe = () => `${routines().map((r) => `<button class="line" data-do="prog1" data-id="${esc(r.id)}"><b>${esc(r.name)}</b><span>${total(r)} min</span>${icon("right")}</button>`).join("")}<button class="btn line" data-do="editprog">Nouveau programme</button><h2 class="gap">28 derniers jours</h2>${days()}`;
const stepRow = (s = { t: "", m: 3 }) => `<li><label class="wide">Étape<input name="t" maxlength="120" required value="${esc(s.t)}"></label><label>Minutes<input name="m" type="number" min="1" max="60" required value="${s.m}"></label><label>Exercice<select name="g"><option value="">En jeu</option>${Object.entries(DRILLS).map(([k, d]) => `<option value="${k}" ${s.g === k ? "selected" : ""}>${d.name}</option>`).join("")}</select></label><button type="button" class="ic" data-do="delstep" aria-label="Retirer cette étape">${icon("trash")}</button></li>`;

function runner(r) {
  const box = document.createElement("dialog"); box.className = "run";
  let i = 0, left = r.steps[0].m * 60, on = true, spent = 0, last = Date.now(), wake = null, closed = false;
  navigator.wakeLock?.request("screen").then((w) => { wake = w; if (closed) w.release(); }, () => {});
  const view = () => { const s = r.steps[i], n = r.steps[i + 1]; box.innerHTML = `<header><p>${esc(r.name)}</p><button class="x" data-r="quit" aria-label="Arrêter">${icon("x")}</button></header><div class="steps">${r.steps.map((_, k) => `<i ${k < i ? 'class="ok"' : ""}><b></b></i>`).join("")}</div><h2>${esc(s.t)}</h2><p class="clock"></p>${s.g ? `<button class="btn line" data-r="drill">Ouvrir ${DRILLS[s.g].name}</button>` : ""}<div class="btns"><button class="btn" data-r="pause"><span>Pause</span></button><button class="btn line" data-r="next">${n ? "Suivant" : "Terminer"}</button></div><p class="then">${n ? `Ensuite : ${esc(n.t)}` : "Dernière étape"}</p>`; tick(); };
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
const visee = () => Object.entries(DRILLS).map(([k, d]) => { const f = S.friends.filter((x) => (x.best?.[k] || 0) > (S.best[k] || 0)).sort((a, b) => b.best[k] - a.best[k])[0]; return `<button class="line two-l" data-do="drill" data-k="${k}"><b>${d.name}${f ? `<small>${esc(f.handle)} : ${nb(f.best[k])}</small>` : ""}</b><span>${S.best[k] ? nb(S.best[k]) : "Jouer"}</span>${icon("play")}</button>`; }).join("") + `<p class="soft">Souris obligatoire, ta sensi est reprise.</p>`;

const SUB = { chauffe: ["Échauffement", chauffe], visee: ["Visée", visee], sensi: ["Sensi", sensi] };
export function html(a) {
  if (Object.hasOwn(SUB, a[0] || "")) return top(SUB[a[0]][0], "jouer") + SUB[a[0]][1]();
  const done = S.log.some((x) => sameDay(x.at, Date.now()));
  return `${top()}<nav class="lines tall" aria-label="Jouer">${line("jouer/chauffe", "Échauffement", done ? "Fait" : "")}${line("jouer/visee", "Visée")}${line("jouer/sensi", "Sensi", prefs().sens ? nb(sens().sens, 3) : "")}</nav>`;
}
export const actions = {
  none: () => {},
  sensin: (i) => { const s = read(i.form); if (s.dpi > 0 && s.sens > 0) $("#fig").innerHTML = figures(s); i.form.dataset.dirty = 1; },
  conv: () => { $("#co").textContent = nb(convert(Number($("#cv").value) || 0, $("#cg").value, "valorant"), 3); },
  sens: async (f) => { const s = read(f), h = prefs().hist || [], old = h[0]; await savePrefs({ sens: s, hist: old && old.dpi === s.dpi && old.sens === s.sens ? h : [{ at: Date.now(), dpi: s.dpi, sens: s.sens }, ...h].slice(0, 20) }); delete f.dataset.dirty; toast("Sensi enregistrée."); document.activeElement?.blur(); draw(true); },
  cross: async (f, d) => { await savePrefs({ cross: [...(prefs().cross || []), { name: d.name.trim(), code: d.code.trim() }].slice(-20) }); toast("Viseur ajouté."); draw(true); },
  delcross: async (b) => { await savePrefs({ cross: prefs().cross.filter((_, i) => i !== Number(b.dataset.i)) }); toast("Viseur supprimé."); draw(true); },
  drill: (b) => play(b.dataset.k, sens(), save),
  runprog: (b) => { const r = routines().find((x) => x.id === b.dataset.id); b.closest("dialog")?.close(); if (r?.steps.length) runner(r); },
  prog1: (b) => { const r = routines().find((x) => x.id === b.dataset.id); if (r) sheet(r.name, `<ol class="steps1">${r.steps.map((s) => `<li><span>${esc(s.t)}</span><b>${s.m}'</b></li>`).join("")}</ol><button class="btn ping" data-do="runprog" data-id="${esc(r.id)}">Lancer</button><button class="link" data-do="editprog" data-id="${esc(r.id)}">Modifier</button>`); },
  editprog: (b) => { b.closest("dialog")?.close(); const r = routines().find((x) => x.id === b.dataset.id); sheet(r ? "Modifier le programme" : "Créer un programme", `<form data-form="prog" data-id="${esc(r?.id || "")}"><label>Nom<input name="name" maxlength="40" required value="${esc(r?.name || "")}"></label><ol class="edit">${(r?.steps || [undefined]).map((s) => stepRow(s)).join("")}</ol><button type="button" class="btn line" data-do="addstep">${icon("plus")}Ajouter une étape</button><div class="btns"><button class="btn">Enregistrer le programme</button>${r ? `<button type="button" class="link" data-do="delprog" data-id="${esc(r.id)}">Supprimer</button>` : ""}</div></form>`); },
  addstep: (b) => { const l = $(".edit", b.closest("form")); if (l.children.length < 15) l.insertAdjacentHTML("beforeend", stepRow()); $("li:last-child input", l).focus(); },
  delstep: (b) => { const l = b.closest("ol"); if (l.children.length > 1) b.closest("li").remove(); else toast("Il faut au moins une étape.", true); },
  prog: async (f, d) => { const r = { id: f.dataset.id || `p${Date.now()}`, name: d.name.trim(), steps: $$(".edit li", f).map((l) => ({ t: $("[name=t]", l).value.trim(), m: Number($("[name=m]", l).value), ...($("[name=g]", l).value && { g: $("[name=g]", l).value }) })) }, l = routines(); await savePrefs({ routines: l.some((x) => x.id === r.id) ? l.map((x) => (x.id === r.id ? r : x)) : [...l, r] }); f.closest("dialog").close(); toast("Programme enregistré."); draw(true); },
  delprog: async (b) => { if (!(await ask("Supprimer ce programme ?", "Tes jours d'échauffement restent comptés.", "Supprimer"))) return; await savePrefs({ routines: routines().filter((r) => r.id !== b.dataset.id) }); b.closest("dialog").close(); toast("Programme supprimé."); draw(true); },
};
