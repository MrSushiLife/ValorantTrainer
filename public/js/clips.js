import { S, api, draw, DEMO } from "./app.js";
import { $, $$, esc, icon, ago, mmss, sheet, ask, toast, nb } from "./ui.js";
import { agentNames, mapNames, agentIcon } from "./game.js";

let C = null, who = "", up = null;
const load = async () => { const n = await api("clips"), d = !C || JSON.stringify(n.list) !== JSON.stringify(C.list); C = n; S.newClips = 0; return d; };
export const poll = async () => { if ((!C || C.rev !== S.clipRev) && (await load()) && !$$("#page video").some((v) => !v.paused)) draw(true); };

export function clipCard(c) {
  return `<article class="clip"><div class="vid" style="aspect-ratio:${c.w && c.h ? `${c.w}/${c.h}` : "16/9"}"><video controls playsinline preload="none" src="clip/${c.id}" ${c.image ? `poster="clip/${c.id}/image"` : ""} aria-label="${esc(c.title)}"></video></div>
    <div class="cap">${c.agent ? agentIcon(c.agent) : ""}<div><h3>${esc(c.title)}</h3><p>${[c.mine ? "Toi" : esc(c.handle), c.map && esc(c.map), ago(c.at), c.dur && mmss(c.dur)].filter(Boolean).join(", ")}</p></div>${c.mine ? `<button class="ic" data-do="delclip" data-id="${c.id}" aria-label="Supprimer ${esc(c.title)}">${icon("trash")}</button>` : ""}</div></article>`;
}
export function html() {
  const l = (C?.list || []).filter((c) => !who || String(c.uid) === who), by = [...new Map((C?.list || []).map((c) => [String(c.uid), c.mine ? "Mes clips" : c.handle]))];
  return `<div class="head"><h1 class="ttl">Clips</h1>${by.length > 1 ? `<label class="mini">De<select data-change="clipwho"><option value="">Tout le monde</option>${by.map(([k, n]) => `<option value="${k}" ${k === who ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>` : ""}${up ? "" : `<label class="btn file">${icon("up")}Mettre un clip<input type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" data-change="pick"></label>`}</div>
  ${up ? `<div class="upl"><p>Envoi de <b>${esc(up.title)}</b></p><div class="bar" role="progressbar" aria-label="Envoi du clip" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${up.p}"><i style="--v:${up.p}%"></i></div><p class="soft">Garde l'appli ouverte jusqu'à la fin.</p></div>` : ""}
  ${!C ? `<p class="load">On charge les clips.</p>` : l.length ? `<div class="clips">${l.map(clipCard).join("")}</div>` : `<div class="empty"><h2>Aucun clip</h2><p>Mets ton dernier ace : tes amis reçoivent une notification. MP4, MOV ou WebM, 200 Mo maximum.</p></div>`}
  ${C?.used ? `<p class="soft foot">${nb(C.used / 1e6)} Mo utilisés sur ${nb(C.max / 1e6)}.</p>` : ""}`;
}
export const after = (r) => { if (!C) poll().catch((e) => toast(e.message, true)); };

// Durée, taille et image du clip, lues dans le navigateur
const info = (url) => new Promise((ok) => {
  const v = document.createElement("video"), out = (image) => { clearTimeout(t); ok({ dur: Math.round(v.duration) || 0, w: v.videoWidth, h: v.videoHeight, image }); };
  const t = setTimeout(() => out(null), 6000); v.muted = true; v.preload = "auto"; v.playsInline = true; v.src = url;
  v.onloadeddata = () => { v.currentTime = Math.min(1, v.duration / 3 || 0); }; v.onerror = () => out(null);
  v.onseeked = () => { try { const c = document.createElement("canvas"), k = Math.min(1, 640 / v.videoWidth); c.width = v.videoWidth * k; c.height = v.videoHeight * k; c.getContext("2d").drawImage(v, 0, 0, c.width, c.height); out(c.toDataURL("image/jpeg", 0.75).split(",")[1]); } catch { out(null); } };
});
let file = null;
const mime = (f) => (f.type === "video/webm" || /\.webm$/i.test(f.name) ? "video/webm" : f.type === "video/quicktime" || /\.mov$/i.test(f.name) ? "video/quicktime" : f.type === "video/mp4" || /\.mp4$/i.test(f.name) ? "video/mp4" : f.type);
const opts = (l) => `<option value="">Non précisé</option>${l.map((n) => `<option>${esc(n)}</option>`).join("")}`;

async function send(f, d) {
  const url = URL.createObjectURL(f); up = { title: d.title || "Sans titre", p: 0 }; draw(true); let id;
  const quit = (e) => e.preventDefault(); addEventListener("beforeunload", quit);
  try {
    const i = await info(url), part = C?.part || 1_500_000, n = Math.ceil(f.size / part);
    ({ id } = await api("clip/new", { ...d, size: f.size, mime: mime(f), dur: i.dur, w: i.w, h: i.h }));
    for (let k = 0; k < n; k++) {
      for (let t = 0; ; t++) { try { await api(`clip/part?id=${id}&n=${k}`, null, { method: "PUT", raw: f.slice(k * part, (k + 1) * part) }); break; } catch (e) { if (t >= 3) throw e; await new Promise((r) => setTimeout(r, 1000 * 2 ** t)); } }
      up.p = Math.round(((k + 1) / n) * 100); const b = $(".upl .bar"); if (b) { $("i", b).style.setProperty("--v", `${up.p}%`); b.setAttribute("aria-valuenow", up.p); }
    }
    await api("clip/done", { id, image: i.image }); up = null; await load(); toast("Clip en ligne.");
  } catch (e) { up = null; if (id) api("clip/delete", { id }).catch(() => {}); throw e; }
  finally { URL.revokeObjectURL(url); removeEventListener("beforeunload", quit); if (location.hash === "#clips") draw(true); }
}
export const actions = {
  clipwho: (s) => { who = s.value; s.blur(); draw(true); },
  pick: (i) => {
    const f = i.files[0]; i.value = ""; if (!f) return;
    if (DEMO) return toast("Crée ton compte pour mettre des clips.");
    if (f.size > 2e8) return toast("Ce clip dépasse 200 Mo. Raccourcis-le ou baisse sa qualité.", true);
    if (!/mp4|webm|quicktime/.test(mime(f))) return toast("Utilise une vidéo MP4, MOV ou WebM.", true);
    file = f; const u = URL.createObjectURL(f), d = sheet("Mettre un clip", `<form data-form="clip"><video controls playsinline muted src="${u}"></video><label>Titre<input name="title" maxlength="80" placeholder="Ace sur Ascent"></label><div class="fields"><label>Map<select name="map">${opts(mapNames())}</select></label><label>Agent<select name="agent">${opts(agentNames())}</select></label></div><div class="btns"><button class="btn">Mettre en ligne</button><button type="button" class="btn line" data-do="close">Annuler</button></div></form>`);
    d.addEventListener("close", () => URL.revokeObjectURL(u));
  },
  clip: async (f, d) => { const x = file; f.closest("dialog").close(); await send(x, d); },
  delclip: async (b) => { if (!(await ask("Supprimer ce clip ?", "Il disparaît aussi chez tes amis.", "Supprimer"))) return; await api("clip/delete", { id: b.dataset.id }); await load(); draw(true); toast("Clip supprimé."); },
};
export const clipsOf = async (id) => { if (!C) await load(); return C.list.filter((c) => c.uid === id); };
