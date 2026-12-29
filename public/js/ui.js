// Petits outils partagés par tous les écrans
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const store = {
  get(k, d = null) { try { return JSON.parse(localStorage.getItem(`vt.${k}`)) ?? d; } catch { return d; } },
  set(k, v) { try { v == null ? localStorage.removeItem(`vt.${k}`) : localStorage.setItem(`vt.${k}`, JSON.stringify(v)); } catch {} },
};
export const nb = (v, d = 0) => (Number.isFinite(v) ? v.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d }) : "–");
export const pct = (v) => (Number.isFinite(v) ? `${Math.round(v * 100)} %` : "–");
export const sign = (v) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : "0");
export const hour = (at) => new Date(at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
export const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
export const day = (at, long) => {
  const t = Date.now();
  if (sameDay(at, t)) return "Aujourd'hui";
  if (sameDay(at, t + 864e5)) return "Demain";
  if (sameDay(at, t - 864e5)) return "Hier";
  const s = new Date(at).toLocaleDateString("fr-FR", long ? { weekday: "long", day: "numeric", month: "long" } : { weekday: "short", day: "numeric", month: "short" });
  return s[0].toUpperCase() + s.slice(1);
};
export const ago = (at) => {
  const m = Math.round((Date.now() - at) / 6e4);
  return m < 1 ? "à l'instant" : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : m < 43200 ? `il y a ${Math.round(m / 1440)} j` : new Date(at).toLocaleDateString("fr-FR");
};
// En-tête d'écran : réglages à droite sur les onglets, retour à gauche dans le détail
export const top = (title, back, side = "") => (title ? `<header class="sub">${back ? `<a class="icon" href="#${back}" aria-label="Retour">${icon("left")}</a>` : ""}<h1>${esc(title)}</h1>${side}</header>` : `<header class="top"><img src="vt.svg" alt="ValoTrainer"><a class="icon" href="#reglages" aria-label="Réglages">${icon("reglages")}</a></header>`);
export const line = (href, name, side = "", n = 0) => `<a class="line" href="#${href}"><b>${name}</b>${n ? `<em>${n}</em>` : ""}<span>${side}</span>${icon("right")}</a>`;
export const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export const season = (s) => { const m = /^e(\d+)a(\d+)$/i.exec(s || ""); return !m ? s : +m[1] >= 10 ? `V${+m[1] + 15}, acte ${m[2]}` : `Épisode ${m[1]}, acte ${m[2]}`; };

// Bandeau qui se déplie ; son état est gardé d'une visite à l'autre
const folds = store.get("folds", {});
export const fold = (id, title, html, { open = false, side = "" } = {}) => `<details class="fold" data-fold="${id}" ${folds[id] ?? open ? "open" : ""}><summary><h2>${title}</h2>${side ? `<span>${side}</span>` : ""}${icon("down")}</summary><div class="fin">${html}</div></details>`;
document.addEventListener("toggle", (e) => { const k = e.target.dataset?.fold; if (k && (folds[k] ?? null) !== e.target.open) { folds[k] = e.target.open; store.set("folds", folds); } }, true);

let tt;
export function toast(msg, bad) {
  const t = $("#toast"); t.textContent = msg; t.className = bad ? "on bad" : "on";
  clearTimeout(tt); tt = setTimeout(() => (t.className = ""), 4200);
}
export async function copy(text, ok = "Copié.") {
  try { await navigator.clipboard.writeText(text); toast(ok); } catch { toast("Copie impossible. Sélectionne le texte à la main.", true); }
}

// Fenêtre par-dessus la page ; rend une fonction pour la fermer
export function sheet(title, html, cls = "") {
  const d = document.createElement("dialog");
  d.className = `sheet ${cls}`;
  d.innerHTML = `<header><h2>${esc(title)}</h2><button class="x" data-do="close" aria-label="Fermer">${icon("x")}</button></header><div class="in">${html}</div>`;
  $("#layer").append(d);
  d.addEventListener("close", () => d.remove());
  d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
  d.showModal();
  return d;
}
export const ask = (title, text, yes) => new Promise((ok) => {
  const d = sheet(title, `<p>${esc(text)}</p><div class="btns"><button class="btn" data-yes>${esc(yes)}</button><button class="btn line" data-do="close">Annuler</button></div>`, "small");
  let r = false;
  $("[data-yes]", d).onclick = () => { r = true; d.close(); };
  d.addEventListener("close", () => ok(r));
});

const I = {
  accueil: "M3 11 12 3l9 8v10h-6v-6H9v6H3z", stats: "M4 21V11h4v10M10 21V3h4v18M16 21v-7h4v7", entrainement: "M12 2v5M12 17v5M2 12h5M17 12h5M12 11v2M11 12h2M5 5l0 0M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14",
  clips: "M3 5h18v14H3zM10 9v6l5-3z", amis: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-3l3-3h8l3 3v3M16 3.5a4 4 0 0 1 0 7M18 15l4 3v3", sessions: "M3 5h18v16H3zM3 10h18M8 2v5M16 2v5", reglages: "M3 7h9M18 7h3M3 17h3M12 17h9M18 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0M12 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  x: "M5 5l14 14M19 5 5 19", copy: "M8 8h12v12H8zM16 8V4H4v12h4", play: "M7 4v16l13-8z", pause: "M7 4v16M17 4v16", next: "M5 4v16l10-8zM19 4v16", plus: "M12 4v16M4 12h16", up: "M12 20V5M5 11l7-7 7 7", down: "M6 9l6 6 6-6", left: "M15 5l-7 7 7 7", right: "M9 5l7 7-7 7", trash: "M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14", send: "M3 4l18 8-18 8 3-8zM6 12h8", check: "M4 13l5 5L20 6", cal: "M3 5h18v16H3zM3 10h18M12 13v6M9 16h6",
};
export const icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`;
