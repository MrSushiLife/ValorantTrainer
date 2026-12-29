import { $, $$, esc, icon, store, toast, calm, sheet, ask, copy } from "./ui.js";
import { loadGame } from "./game.js";
import { playIntro, INTROS } from "./intro.js";
import * as home from "./home.js";
import * as train from "./train.js";
import * as clips from "./clips.js";
import * as friends from "./friends.js";
import * as plans from "./plans.js";
import * as settings from "./settings.js";

export const DEMO = new URLSearchParams(location.search).has("demo");
const app = $("#app");
let token = store.get("token");
export let S = null;                 // état renvoyé par le serveur
export const P = {};                 // stats détaillées, par joueur
const VIEWS = { moi: home, jouer: train, potes: friends, reglages: settings }, MODS = [home, train, friends, clips, plans, settings];
const TABS = [["moi", "Moi"], ["jouer", "Jouer"], ["potes", "Potes"]];
const OLD = { accueil: "moi", stats: "moi", entrainement: "jouer", amis: "potes", clips: "potes/clips", sessions: "potes/sessions" };

export async function api(path, body, opt = {}) {
  if (DEMO) return (await import("./demo.js")).demo(path, body);
  let r;
  try { r = await fetch(`api/${path}`, { method: opt.method || (body ? "POST" : "GET"), headers: { ...(token && { Authorization: `Bearer ${token}` }) }, body: opt.raw || (body && JSON.stringify(body)) }); }
  catch { throw new Error("Pas de connexion. Vérifie ton réseau et réessaie."); }
  let j; try { j = await r.json(); } catch { throw new Error("Le serveur a mal répondu. Réessaie."); }
  if (r.status === 401 && token && S) { leave(); }
  if (!r.ok) throw new Error(j.error);
  return j;
}
export const token_ = () => token;
export const me = () => S.me;
export const prefs = () => S.prefs;
let saving = 0;
export async function savePrefs(patch) {
  const old = { ...S.prefs };
  Object.assign(S.prefs, patch); saving++;
  try { await api("prefs", { prefs: S.prefs }); } catch (e) { S.prefs = old; throw e; } finally { saving--; }
}

export const route = () => { let h = decodeURIComponent(location.hash.slice(1)); const o = h.split("/")[0]; if (Object.hasOwn(OLD, o)) h = OLD[o] + h.slice(o.length); const [v, ...a] = h.split("/"); return { v: Object.hasOwn(VIEWS, v) ? v : "moi", a }; };
export const go = (h) => { location.hash = h; };

// ---------- affichage ----------
const badge = (n, t) => (n ? `<em aria-label="${n} ${t}">${n > 99 ? "99+" : n}</em>` : "");
const todo = () => S.plans.filter((p) => !p.mine && p.at > Date.now() && p.guests.some((g) => g.id === S.me.id && !g.answer)).length;
function nav() {
  const v = route().v, n = S.asks.length + todo() + S.friends.reduce((k, f) => k + f.unread, 0);
  return TABS.map(([k, t]) => `<a href="#${k}" data-k="${k}" ${k === v ? 'aria-current="page"' : ""}><span>${t}${k === "potes" ? badge(n, "à voir") : ""}</span></a>`).join("");
}
let shown = "", sig = "";
export function draw(keep) {
  if (!S) return;
  const { v, a } = route(), page = $("#page");
  $("#nav").innerHTML = nav();
  const html = VIEWS[v].html(a), y = scrollY;
  page.className = `page p-${v}${a[1] === "messages" ? " p-chat" : ""}`; page.innerHTML = html;
  document.title = `${TABS.find((t) => t[0] === v)?.[1] || "Réglages"}, ValoTrainer`;
  VIEWS[v].after?.(page, a);
  scrollTo(0, keep ? y : 0);
  shown = location.hash;
}
// Ne pas effacer ce que la personne est en train d'écrire ou de regarder
const busy = () => { const f = document.activeElement; return (f?.closest("#page") && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName)) || $$("#page video").some((x) => !x.paused) || $("#page [data-dirty]"); };

function change() {
  if (!S) return;
  const pos = (h) => { const [v, ...a] = h.replace(/^#/, "").split("/"); return [Math.max(0, TABS.findIndex((t) => t[0] === v)), v === "reglages" ? 1 : a.length]; }, [t1, d1] = pos(shown), [t2, d2] = pos(location.hash), dir = t2 - t1 || d2 - d1;
  VIEWS[route().v].leave?.();
  if (document.startViewTransition && !calm() && dir) {
    document.documentElement.dataset.dir = dir > 0 ? "fwd" : "back";
    document.startViewTransition(() => draw());
  } else draw();
  $("#page").focus({ preventScroll: true });
}

// ---------- données ----------
export async function loadPlayer(id) {
  const old = P[id], r = await api(`player?u=${id}${old ? `&rev=${old.riot?.rev}` : ""}`);
  P[id] = r.same ? { ...old, ...r, games: old.games, rr: old.rr } : r;
  return !r.same || !old || old.riot?.loading !== r.riot?.loading;
}
let timer;
export async function refresh(force) {
  clearTimeout(timer);
  if (!token && !DEMO) return;
  try {
    const n = await api("state");
    // Un réglage pas encore envoyé ne doit pas être écrasé par la réponse
    if (S && saving) n.prefs = S.prefs;
    S = n;
    const { v, a } = route(), who = v === "potes" && Number(a[0]) && S.friends.some((f) => f.id === Number(a[0])) ? [S.me.id, Number(a[0])] : [S.me.id];
    await Promise.all(who.filter((i) => S.me.id !== i || S.me.riot).map(loadPlayer));
    const s = JSON.stringify([S, who.map((i) => [P[i]?.riot?.rev, P[i]?.riot?.loading])]);
    if (force || s !== sig) { sig = s; if (force || !busy()) draw(true); else $("#nav").innerHTML = nav(); }
    await VIEWS[v].poll?.(a);
  } catch (e) { if (force) toast(e.message, true); }
  if (S) timer = setTimeout(() => (document.hidden ? 0 : refresh()), S.me.riot?.loading ? 3000 : 20000);
}
addEventListener("visibilitychange", () => { if (!document.hidden && S) refresh(); });
addEventListener("hashchange", () => { change(); refresh(); });
navigator.serviceWorker?.addEventListener("message", (e) => { if (e.data?.go) go(e.data.go); else refresh(); });

// ---------- actions ----------
const base = {
  close: (b) => b.closest("dialog").close(),
  copy: (b) => copy(b.dataset.text, b.dataset.ok),
  reload: () => refresh(true),
  mode: (b) => { gate(b.dataset.m); },
};
const find = (k) => base[k] || MODS.map((v) => v.actions?.[k]).find(Boolean);
async function run(f, el, arg) {
  const btn = el.matches("form") ? $("button:not([type=button])", el) : el;
  if (btn?.dataset.wait) return;
  if (btn) btn.dataset.wait = 1;
  try { await f(el, arg); } catch (e) { toast(e.message, true); } finally { if (btn) delete btn.dataset.wait; }
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-do]"); if (b && !b.matches("select,input")) { const f = find(b.dataset.do); if (f) run(f, b, e); } });
document.addEventListener("change", (e) => { const f = e.target.dataset?.change && find(e.target.dataset.change); if (f) run(f, e.target); });
document.addEventListener("input", (e) => { const f = e.target.dataset?.input && find(e.target.dataset.input); if (f) f(e.target); });
document.addEventListener("submit", (e) => { const k = e.target.dataset.form; if (!k) return; e.preventDefault(); const f = k === "signup" || k === "login" ? enter : find(k); run(f, e.target, Object.fromEntries(new FormData(e.target))); });

// ---------- entrée ----------
let hello = {};
export const vapid = () => hello.vapid;
export async function leave() {
  token = null; S = null; sig = ""; for (const k of Object.keys(P)) delete P[k];
  store.set("token", null); clearTimeout(timer); await boot();
}
const REG = [["eu", "Europe"], ["na", "Amérique du Nord"], ["latam", "Amérique latine"], ["br", "Brésil"], ["ap", "Asie-Pacifique"], ["kr", "Corée"]];
export const regions = (v) => REG.map(([k, t]) => `<option value="${k}" ${k === v ? "selected" : ""}>${t}</option>`).join("");
function gate(mode = "signup") {
  const up = mode === "signup";
  app.innerHTML = `<main class="page gate"><img src="vt.svg" alt=""><h1>ValoTrainer</h1>
  <form data-form="${mode}">
    ${up ? `<label>Lien tracker.gg ou Riot ID<input name="riot" required maxlength="400" placeholder="Pseudo#TAG" autocomplete="off" autocapitalize="off" spellcheck="false"></label><label>Région<select name="region">${regions("eu")}</select></label>` : ""}
    <label>Pseudo<input name="handle" required minlength="2" maxlength="20" autocomplete="username" autocapitalize="off" spellcheck="false"></label>
    <label>Mot de passe<input name="pass" type="password" required minlength="${up ? 8 : 1}" maxlength="200" autocomplete="${up ? "new" : "current"}-password"></label>
    ${up && hello.code ? `<label>Code d'invitation<input name="code" required maxlength="60" autocomplete="off"></label>` : ""}
    <button class="btn ping">${up ? "Créer mon compte" : "Me connecter"}</button>
    ${up && !hello.first ? `<p class="soft">Tes potes acceptés verront tes stats, ta sensi et tes clips.</p>` : up ? `<p class="soft">Premier compte : tu seras l'admin.</p>` : `<p class="soft">Mot de passe oublié ? Demande à l'admin.</p>`}
  </form><div class="row"><button class="link" data-do="mode" data-m="${up ? "login" : "signup"}">${up ? "J'ai déjà un compte" : "Créer un compte"}</button><a class="link" href="?demo">Démo</a></div></main>`;
  const r = $("[name=riot]"), n = $("[name=handle]");
  r?.addEventListener("input", () => { if (n.dataset.own) return; let t = r.value; try { t = decodeURIComponent(t.match(/\/riot\/([^/?]+)/)?.[1] || t); } catch {} n.value = t.split("#")[0].replace(/[^\p{L}\p{N}_.\- ]/gu, "").trim().slice(0, 20); });
  n?.addEventListener("input", () => (n.dataset.own = 1));
}
async function enter(form, d) {
  const up = form.dataset.form === "signup";
  token = (await api(up ? "signup" : "login", d)).token; store.set("token", token);
  await start(true);
}
async function start(fresh) {
  S = await api("state");
  const k = S.prefs.intro ?? "jett", every = S.prefs.introWhen || "toujours", today = new Date().toDateString();
  const want = k !== "aucune" && every !== "jamais" && !(every === "jour" && store.get("introDay") === today);
  const film = want ? playIntro(Object.hasOwn(INTROS, k) ? k : "jett", S.me.riot?.name || S.me.handle) : null;
  store.set("introDay", today);
  app.innerHTML = `<main id="page" tabindex="-1"></main><nav id="nav" class="tabs" aria-label="Menu"></nav>${DEMO ? `<p class="demo">Démo, chiffres inventés. <a href="./">Créer mon compte</a></p>` : ""}`;
  document.body.classList.toggle("isdemo", DEMO);
  await Promise.race([loadGame(), new Promise((r) => setTimeout(r, 2500))]);
  draw(); loadGame().then(() => { if (!busy()) draw(true); });
  await refresh(true);
  await film;
  if (fresh && !S.hasKey && S.me.admin) { go("reglages"); toast("Dernière étape : colle ta clé de stats dans la partie Admin."); }
}
async function boot() {
  document.body.classList.remove("isdemo");
  if (DEMO) return start();
  try { hello = await api("hello"); if (token) return await start(); gate(hello.first === false && store.get("been") ? "login" : "signup"); store.set("been", 1); }
  catch (e) { if (!S && !token) return hello.vapid ? gate("login") : fail(e); if (!S) fail(e); }
}
function fail(e) { app.innerHTML = `<main class="page gate"><img src="vt.svg" alt=""><h1>ValoTrainer</h1><p>${esc(e.message)}</p><button class="btn">Réessayer</button></main>`; $("button", app).onclick = () => location.reload(); }
if (!DEMO) navigator.serviceWorker?.register("sw.js").catch(() => {});
boot();
