import { S, P, api, draw, refresh, go, route } from "./app.js";
import { $, esc, icon, nb, pct, ago, hour, day, sameDay, ask, toast, fold, sheet, top, line } from "./ui.js";
import { rankIcon } from "./game.js";
import { agg, byMap, isComp, edpi } from "./calc.js";
import { hero, mapList, gameRow, comp } from "./home.js";
import { clipsOf, clipCard } from "./clips.js";
import * as clips from "./clips.js";
import * as plans from "./plans.js";

const chats = {}, drafts = {};
const fclips = {};
const rk = (r) => (r?.rank ? rankIcon(r.rank.tier, r.rank.name) : `<span class="rk noimg">?</span>`);
const f_ = (a) => S.friends.find((f) => f.id === Number(a[0]));

const next = () => S.plans.find((p) => p.at > Date.now() && p.guests.find((g) => g.id === S.me.id)?.answer !== "no");
function list() {
  const n = next(), todo = S.plans.filter((p) => !p.mine && p.at > Date.now() && p.guests.some((g) => g.id === S.me.id && !g.answer)).length;
  return `${top()}${S.asks.map((f) => `<section class="call"><p class="big">${esc(f.handle)} veut t'ajouter</p><div class="two"><button class="btn" data-do="fyes" data-id="${f.id}">Accepter</button><button class="btn line" data-do="fno" data-id="${f.id}">Refuser</button></div></section>`).join("")}
  <nav class="lines" aria-label="Avec mes potes">${line("potes/sessions", "Sessions", n ? `${day(n.at)}, ${hour(n.at)}` : "", todo)}${line("potes/clips", "Clips", "", S.newClips)}</nav>
  <div class="people">${S.friends.map((f) => `<a href="#potes/${f.id}${f.unread ? "/messages" : ""}">${rk(f.riot)}<b>${esc(f.handle)}</b>${f.unread ? `<em aria-label="${f.unread} non lus">${f.unread}</em>` : ""}</a>`).join("") || `<p class="soft">Ajoute un pote pour partager stats, clips et sessions.</p>`}</div>
  <button class="btn line" data-do="newfriend">Ajouter un pote</button>`;
}
function versus(f) {
  const a = P[S.me.id], b = P[f.id]; if (!a?.games?.length || !b?.games?.length) return "";
  const l = (p) => { const c = p.games.filter(isComp); return (c.length ? c : p.games).slice(0, 40); }, A = agg(l(a)), B = agg(l(b));
  const row = (t, x, y, f, up = true) => { const m = Math.max(x || 0, y || 0) || 1; return `<tr><td class="${up && x > y ? "up" : ""}"><b>${f(x)}</b><i style="--v:${(x / m) * 100 || 0}%"></i></td><th scope="row">${t}</th><td class="${up && y > x ? "up" : ""}"><i style="--v:${(y / m) * 100 || 0}%"></i><b>${f(y)}</b></td></tr>`; };
  const wm = new Map(byMap(l(a)).filter((m) => m.n > 1).map((m) => [m.k, m.wr])), both = byMap(l(b)).filter((m) => m.n > 1 && wm.has(m.k)).map((m) => [m.k, (m.wr + wm.get(m.k)) / 2]).sort((x, y) => y[1] - x[1])[0];
  return `<section><table class="vs"><thead><tr><th scope="col">Toi</th><td></td><th scope="col">${esc(f.handle)}</th></tr></thead><tbody>${row("Win", A.wr, B.wr, pct)}${row("K/D", A.kd, B.kd, (v) => nb(v, 2))}${row("HS", A.head, B.head, pct)}${a.sens && b.sens ? row("eDPI", edpi(a.sens), edpi(b.sens), nb, false) : ""}</tbody></table>${both ? `<p class="duo">Votre map : <b>${esc(both[0])}</b></p>` : ""}</section>`;
}
function chat(f) {
  const l = chats[f.id]?.list; if (!l) return `<p class="load">On charge la discussion.</p>`;
  let d = 0, seen = [...l].reverse().find((m) => m.mine && m.id <= chats[f.id].read)?.id;
  return l.length ? l.map((m) => { const h = d && sameDay(d, m.at) ? "" : `<p class="dday">${day(m.at, true)}</p>`; d = m.at; return `${h}<div class="msg ${m.mine ? "me" : ""}"><p>${esc(m.text)}</p><time>${hour(m.at)}${m.id === seen ? ", vu" : ""}</time></div>`; }).join("") : `<p class="soft">Écris le premier message à ${esc(f.handle)}.</p>`;
}
export function html(a) {
  if (a[0] === "sessions") return plans.html(); if (a[0] === "clips") return clips.html();
  const f = f_(a); if (!f) return list();
  if (a[1] === "messages") return `<section class="chat">${top(f.handle, "potes", `<a class="link" href="#potes/${f.id}">Stats</a>`)}<div class="msgs" role="log" aria-label="Messages" tabindex="0">${chat(f)}</div><form data-form="say" data-id="${f.id}"><input name="text" maxlength="1000" autocomplete="off" aria-label="Message à ${esc(f.handle)}" placeholder="Message" value="${esc(drafts[f.id] || "")}" data-input="draft" data-id="${f.id}"><button class="btn" aria-label="Envoyer">${icon("send")}</button></form></section>`;
  const p = P[f.id], g = p?.games || [];
  return `<header class="top"><a class="icon" href="#potes" aria-label="Retour">${icon("left")}</a></header>${p ? `${hero(p)}<a class="btn" href="#potes/${f.id}/messages">Écrire</a>${versus(f)}
  <div>${g.length ? `${fold("fmaps", "Maps", mapList(comp(g)))}${fold("fgames", "Parties", g.slice(0, 5).map((x) => gameRow(x, p.rr)).join(""))}` : ""}${p.sens ? fold("fsens", "Sensi", `<div class="tri"><span><b>${nb(p.sens.sens, 3)}</b><small>Sensi</small></span><span><b>${nb(p.sens.dpi)}</b><small>DPI</small></span><span><b>${nb(edpi(p.sens))}</b><small>eDPI</small></span></div>${p.cross?.length ? `<ul class="cross">${p.cross.slice(0, 3).map((c) => `<li><b>${esc(c.name)}</b><button class="btn line" data-do="copy" data-text="${esc(c.code)}" data-ok="Code copié. Colle-le dans Valorant.">Copier</button></li>`).join("")}</ul>` : ""}`) : ""}${fclips[f.id]?.length ? fold("fclips", "Clips", `<div class="clips">${fclips[f.id].slice(0, 4).map(clipCard).join("")}</div>`) : ""}</div><button class="link" data-do="unfriend" data-id="${f.id}">Retirer de mes potes</button>` : `<p class="load">Chargement</p>`}`;
}
export const poll = (a) => (a[0] === "clips" ? clips.poll() : null);
let t;
const read = async (id) => {
  const c = (chats[id] ||= { list: null, read: 0 }), r = await api(`chat?u=${id}&since=${c.list?.at(-1)?.id || 0}`), ids = new Set((c.list || []).map((m) => m.id)), add = r.list.filter((m) => !ids.has(m.id));
  const ch = !c.list || add.length || r.read !== c.read; c.list = [...(c.list || []), ...add]; c.read = r.read;
  const f = S?.friends.find((x) => x.id === id); if (f) f.unread = 0; return ch;
};
const paint = (id, force) => { const m = $(".msgs"), f = f_([id]); if (!m || !f) return; const low = m.scrollHeight - m.scrollTop - m.clientHeight < 80; m.innerHTML = chat(f); if (low || force) m.scrollTop = m.scrollHeight; };
function loop(id) { clearTimeout(t); t = setTimeout(async () => { const r = route(); if (!S || r.v !== "potes" || r.a[1] !== "messages" || Number(r.a[0]) !== id) return; if (!document.hidden) try { if (await read(id)) paint(id); } catch {} loop(id); }, 4000); }
export function after(root, a) {
  if (a[0] === "clips") return clips.after(root);
  const f = f_(a); if (!f) return;
  if (a[1] === "messages") { paint(f.id, true); read(f.id).then((c) => c && paint(f.id, true), (e) => toast(e.message, true)); loop(f.id); }
  else if (!fclips[f.id]) clipsOf(f.id).then((l) => { fclips[f.id] = l; if (l.length) draw(true); }, () => {});
}
export const actions = {
  newfriend: () => sheet("Ajouter un pote", `<form data-form="addfriend"><label>Pseudo, Riot ID ou lien tracker<input name="who" required maxlength="400" autocomplete="off" autocapitalize="off" spellcheck="false"></label><button class="btn">Envoyer la demande</button></form>${S.sent.length ? `<p class="soft">En attente : ${S.sent.map((x) => esc(x.handle)).join(", ")}</p>` : ""}<button class="link" data-do="share">Partager le lien de l'appli</button>`),
  addfriend: async (f, d) => { const r = await api("friend", { who: d.who }); f.closest("dialog").close(); document.activeElement?.blur(); toast(r.friend ? "Vous êtes amis." : `Demande envoyée à ${r.handle}.`); await refresh(true); },
  fyes: async (b) => { await api("friend/answer", { id: Number(b.dataset.id), yes: true }); toast("Vous êtes amis."); await refresh(true); },
  fno: async (b) => { await api("friend/answer", { id: Number(b.dataset.id), yes: false }); await refresh(true); },
  unfriend: async (b) => { const f = f_([b.dataset.id]); if (!(await ask(`Retirer ${f.handle} ?`, "Vous ne verrez plus vos stats, vos clips ni vos messages.", "Retirer"))) return; await api("friend/remove", { id: f.id }); delete P[f.id]; delete chats[f.id]; go("potes"); toast("Ami retiré."); },
  share: async () => { const url = location.origin + location.pathname; try { if (navigator.share && matchMedia("(pointer:coarse)").matches) await navigator.share({ title: "ValoTrainer", url }); else { await navigator.clipboard.writeText(url); toast("Lien de l'appli copié."); } } catch (e) { if (e.name !== "AbortError") toast(url); } },
  draft: (i) => { drafts[i.dataset.id] = i.value; },
  say: async (f, d) => { const id = Number(f.dataset.id); if (!d.text.trim()) return; await api("chat", { u: id, text: d.text }); drafts[id] = ""; if (f.isConnected) { f.reset(); $("input", f).value = ""; $("input", f).focus(); } await read(id); paint(id, true); },
};
