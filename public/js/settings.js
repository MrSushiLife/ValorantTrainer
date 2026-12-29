import { S, prefs, savePrefs, api, draw, refresh, leave, regions, vapid, DEMO } from "./app.js";
import { $, esc, icon, nb, sheet, toast, calm, fold } from "./ui.js";
import { agentIcon } from "./game.js";
import { INTROS, playIntro } from "./intro.js";

let A = null, inst = null;
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); inst = e; });
const WHEN = { toujours: "À chaque ouverture", jour: "Une fois par jour", jamais: "Jamais" };
export function html() {
  const p = prefs(), cur = p.intro ?? "jett", r = S.me.riot, standalone = matchMedia("(display-mode: standalone)").matches;
  return `<h1 class="ttl">Reglages</h1>
  <section><h2>Couleurs</h2><div class="seg" role="group" aria-label="Couleurs">${[["light", "Blanc, rouge, or"], ["dark", "Noir, rouge, or"], ["auto", "Comme l'appareil"]].map(([k, t]) => `<button data-do="theme" data-k="${k}" aria-pressed="${k === window.setTheme()}">${t}</button>`).join("")}</div></section>
  <div class="folds">${fold("ouv", "Animation d'ouverture", `<div class="intros" role="group" aria-label="Agent">${Object.entries(INTROS).map(([k, [n, t, c]]) => `<button data-do="intro" data-k="${k}" aria-pressed="${k === cur}" style="--c:${c}">${agentIcon(n)}<b>${n}</b><span>${t}</span></button>`).join("")}</div>
  <label class="mini">Quand la jouer<select data-change="introwhen">${Object.entries(WHEN).map(([k, t]) => `<option value="${k}" ${k === (p.introWhen || "toujours") ? "selected" : ""}>${t}</option>`).join("")}</select></label>${calm() ? `<p class="soft">Ton appareil demande moins d'animations, l'ouverture est donc coupée.</p>` : ""}`, { open: true, side: INTROS[cur]?.[0] || "" })}
  ${fold("track", "Tracker", `<form data-form="tracker" class="fields"><label>Lien tracker.gg ou Riot ID<input name="riot" required maxlength="400" value="${r ? esc(`${r.name}#${r.tag}`) : ""}" autocomplete="off" spellcheck="false"></label><label>Région<select name="region">${regions(r?.region || "eu")}</select></label><button class="btn">Changer de tracker</button></form>`, { side: r ? esc(`${r.name}#${r.tag}`) : "" })}
  ${fold("notifs", "Notifications", `<p>Messages, invitations, clips, et rappel 15 minutes avant une session.</p><button class="btn" data-do="notif">Activer sur cet appareil</button>`, { side: S.notif ? "Activées" : "" })}
  ${standalone ? "" : fold("inst", "Installer l'appli", `<p>Sur PC, dans Chrome ou Edge. Sur iPhone : Partager, puis « Sur l'écran d'accueil ».</p><button class="btn" data-do="install">Installer ValoTrainer</button>`)}
  ${S.me.admin ? fold("adm", "Admin", `<div id="adm"><p class="load">On charge.</p></div>`, { open: !S.hasKey, side: S.hasKey ? "" : "Clé de stats manquante" }) : ""}
  ${fold("compte", "Compte", `<form data-form="pass" class="fields"><input type="text" autocomplete="username" value="${esc(S.me.handle)}" hidden><label>Mot de passe actuel<input type="password" name="old" required autocomplete="current-password"></label><label>Nouveau mot de passe<input type="password" name="pass" minlength="8" maxlength="200" required autocomplete="new-password"></label><button class="btn line">Changer le mot de passe</button></form><div class="btns"><button class="btn line" data-do="logout">Me déconnecter</button><button class="link" data-do="bye">Supprimer mon compte</button></div>`, { side: esc(S.me.handle) })}
  ${fold("legal", "Mentions", `<p class="soft legal">Les stats viennent de l'API non officielle HenrikDev, les images de valorant-api.com. ValoTrainer n'est pas approuvé par Riot Games et ne reflète pas les opinions de Riot Games ni de quiconque participant officiellement à la production ou à la gestion des propriétés de Riot Games. Riot Games et toutes les propriétés associées sont des marques commerciales ou déposées de Riot Games, Inc.</p>`)}</div>`;
}
const adm = () => { const b = $("#adm"); if (!b || !A) return; b.innerHTML = `<div class="cols even"><form data-form="admin"><h3>Clé de stats</h3><p>${A.envKey ? "Définie dans Cloudflare." : A.hasKey ? "Une clé est enregistrée. Colles-en une autre pour la remplacer." : `Crée une clé gratuite sur <a href="https://api.henrikdev.xyz/dashboard/" target="_blank" rel="noopener">le site de HenrikDev</a>, puis colle-la ici. Elle sert à tous les comptes.`}</p>${A.envKey ? "" : `<label>Clé HenrikDev<input name="key" type="password" maxlength="200" placeholder="HDEV-…" autocomplete="off"></label>`}<label>Code d'invitation<input name="code" maxlength="60" value="${esc(A.code)}" placeholder="Vide : inscription ouverte à tous" autocomplete="off"></label><button class="btn">Enregistrer</button></form><form data-form="reset"><h3>Mot de passe oublié</h3><p>Donne un mot de passe provisoire à quelqu'un.</p><label>Son pseudo<input name="handle" maxlength="20" required autocomplete="off"></label><button class="btn line">Créer un mot de passe provisoire</button><p class="soft">${A.users} compte${A.users > 1 ? "s" : ""}, ${nb(A.clips / 1e9, 1)} Go de clips sur ${nb(A.max / 1e9)}.</p></form></div>`; };
export const after = () => { if (S.me.admin) api("admin").then((a) => { A = a; adm(); }, (e) => toast(e.message, true)); };
const b64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
export const actions = {
  theme: (b) => { window.setTheme(b.dataset.k); draw(true); },
  intro: async (b) => { const k = b.dataset.k, name = S.me.riot?.name || S.me.handle; playIntro(k, name); if (k !== prefs().intro) { await savePrefs({ intro: k }); draw(true); } },
  introwhen: async (s) => { await savePrefs({ introWhen: s.value }); s.blur(); toast("Choix enregistré."); },
  tracker: async (f, d) => { await api("tracker", d); document.activeElement?.blur(); toast("Tracker changé. Tes stats arrivent."); await refresh(true); },
  notif: async () => {
    if (DEMO) return toast("Crée ton compte pour recevoir des notifications.");
    if (!("PushManager" in window)) throw new Error("Installe d'abord l'appli, puis reviens ici depuis son icône.");
    if ((await Notification.requestPermission()) !== "granted") throw new Error("Les notifications sont bloquées. Autorise-les dans les réglages du navigateur.");
    const reg = await navigator.serviceWorker.ready, key = b64(vapid());
    let sub = await reg.pushManager.getSubscription();
    // Un abonnement fait avec une ancienne clé ne marcherait pas
    if (sub && String(new Uint8Array(sub.options.applicationServerKey || [])) !== String(key)) { await sub.unsubscribe(); sub = null; }
    sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    await api("subscribe", { sub: sub.toJSON() }); toast("Notifications activées.");
  },
  install: async () => { if (inst) { inst.prompt(); inst = null; } else toast("Ouvre le menu du navigateur et choisis « Installer » ou « Sur l'écran d'accueil »."); },
  admin: async (f, d) => { A = await api("admin", d); adm(); document.activeElement?.blur(); toast(d.key ? "Clé enregistrée. Les stats arrivent." : "Réglages enregistrés."); await refresh(); },
  reset: async (f, d) => { const r = await api("admin/reset", d); f.reset(); sheet("Mot de passe provisoire", `<p>Envoie-le à ${esc(r.handle)}. Il ne sera plus affiché.</p><p class="out"><b class="mono">${esc(r.pass)}</b></p><button class="btn" data-do="copy" data-text="${esc(r.pass)}">${icon("copy")}Copier</button>`, "small"); },
  pass: async (f, d) => { await api("password", d); f.reset(); document.activeElement?.blur(); toast("Mot de passe changé."); },
  logout: async () => { let endpoint; try { const s = await (await navigator.serviceWorker?.getRegistration())?.pushManager.getSubscription(); endpoint = s?.endpoint; await s?.unsubscribe(); } catch {} await api("logout", { endpoint }); if (DEMO) return (location.href = "./"); await leave(); },
  bye: async (el, d) => { if (el.matches("form")) { await api("delete", d); el.closest("dialog").close(); await leave(); return toast("Compte supprimé."); } sheet("Supprimer mon compte", `<form data-form="bye"><p>Tes clips, messages, scores et sessions seront effacés tout de suite, sans retour possible.</p><label>Ton mot de passe<input type="password" name="pass" required autocomplete="current-password"></label><div class="btns"><button class="btn">Supprimer mon compte</button><button type="button" class="btn line" data-do="close">Annuler</button></div></form>`, "small"); },
};
