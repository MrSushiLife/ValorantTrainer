import { S, P, api, draw, refresh, go, route } from "./app.js";
import { $, esc, icon, nb, pct, ago, hour, day, sameDay, ask, toast } from "./ui.js";
import { rankIcon } from "./game.js";
import { agg, byMap, isComp, edpi, cmText } from "./calc.js";
import { hero } from "./home.js";
import { mapWall, matchRow } from "./stats.js";
import { clipsOf, clipCard } from "./clips.js";

const chats = {}, drafts = {};
const fclips = {};
const rk = (r) => (r?.rank ? rankIcon(r.rank.tier, r.rank.name) : `<span class="rk noimg">?</span>`);
const f_ = (a) => S.friends.find((f) => f.id === Number(a[0]));

function list(cur) {
  return `<div class="flist">${S.asks.map((f) => `<div class="ask"><p>${rk(f.riot)}<span><b>${esc(f.handle)}</b> veut t'ajouter</span></p><div class="btns"><button class="btn" data-do="fyes" data-id="${f.id}">Accepter</button><button class="btn line" data-do="fno" data-id="${f.id}">Refuser</button></div></div>`).join("")}
  ${S.friends.map((f) => `<a href="#amis/${f.id}${f.unread ? "/messages" : ""}" ${cur === f.id ? 'aria-current="true"' : ""}>${rk(f.riot)}<span><b>${esc(f.handle)}</b><small>${f.last ? `${f.last.mine ? "Toi : " : ""}${esc(f.last.text)}` : esc(f.riot?.rank?.name || "Pas encore de stats")}</small></span>${f.unread ? `<em>${f.unread}</em>` : ""}</a>`).join("")}
  <form data-form="addfriend"><label>Ajouter un ami<input name="who" required maxlength="400" placeholder="Pseudo, Riot ID ou lien tracker" autocomplete="off" autocapitalize="off" spellcheck="false"></label><button class="btn">Envoyer la demande</button></form>
  ${S.sent.length ? `<p class="soft">En attente : ${S.sent.map((x) => esc(x.handle)).join(", ")}</p>` : ""}<button class="link" data-do="share">Inviter quelqu'un sur ValoTrainer</button></div>`;
}
function versus(f) {
  const a = P[S.me.id], b = P[f.id]; if (!a?.games?.length || !b?.games?.length) return "";
  const l = (p) => { const c = p.games.filter(isComp); return (c.length ? c : p.games).slice(0, 40); }, A = agg(l(a)), B = agg(l(b));
  const row = (t, x, y, f, up = true) => { const m = Math.max(x || 0, y || 0) || 1; return `<tr><td class="${up && x > y ? "up" : ""}"><b>${f(x)}</b><i style="--v:${(x / m) * 100 || 0}%"></i></td><th scope="row">${t}</th><td class="${up && y > x ? "up" : ""}"><i style="--v:${(y / m) * 100 || 0}%"></i><b>${f(y)}</b></td></tr>`; };
  const wm = new Map(byMap(l(a)).filter((m) => m.n > 1).map((m) => [m.k, m.wr])), both = byMap(l(b)).filter((m) => m.n > 1 && wm.has(m.k)).map((m) => [m.k, (m.wr + wm.get(m.k)) / 2]).sort((x, y) => y[1] - x[1])[0];
  return `<section><h2>Toi et ${esc(f.handle)}</h2><table class="vs"><thead><tr><th scope="col">Toi</th><td></td><th scope="col">${esc(f.handle)}</th></tr></thead><tbody>${row("Victoires", A.wr, B.wr, pct)}${row("K/D", A.kd, B.kd, (v) => nb(v, 2))}${row("Score par manche", A.acs, B.acs, nb)}${row("Dégâts par manche", A.adr, B.adr, nb)}${row("Tirs à la tête", A.head, B.head, pct)}${a.sens && b.sens ? row("eDPI", edpi(a.sens), edpi(b.sens), nb, false) : ""}</tbody></table><p class="soft">Sur vos 40 dernières parties.${both ? ` La map qui vous réussit le mieux à tous les deux : ${esc(both[0])}, ${pct(both[1])} de victoires en moyenne.` : ""}</p></section>`;
}
function chat(f) {
  const l = chats[f.id]?.list; if (!l) return `<p class="load">On charge la discussion.</p>`;
  let d = 0, seen = [...l].reverse().find((m) => m.mine && m.id <= chats[f.id].read)?.id;
  return l.length ? l.map((m) => { const h = d && sameDay(d, m.at) ? "" : `<p class="dday">${day(m.at, true)}</p>`; d = m.at; return `${h}<div class="msg ${m.mine ? "me" : ""}"><p>${esc(m.text)}</p><time>${hour(m.at)}${m.id === seen ? ", vu" : ""}</time></div>`; }).join("") : `<p class="soft">Écris le premier message à ${esc(f.handle)}.</p>`;
}
export function html(a) {
  const f = f_(a), talk = a[1] === "messages";
  if (!f) return `<h1 class="ttl">Amis</h1><div class="amis alone">${list()}${S.friends.length ? "" : `<div class="empty"><h2>Joue avec tes potes</h2><p>Une fois amis, vous voyez vos stats, vos sensis et vos clips, et vous pouvez prévoir des sessions.</p></div>`}</div>`;
  const p = P[f.id];
  return `<h1 class="ttl">Amis</h1><div class="amis">${list(f.id)}<div class="fbody"><div class="seg" role="group" aria-label="Affichage"><a class="back" href="#amis" aria-label="Retour à la liste">${icon("left")}</a><a href="#amis/${f.id}" ${talk ? "" : 'aria-current="true"'}>Stats</a><a href="#amis/${f.id}/messages" ${talk ? 'aria-current="true"' : ""}>Messages</a></div>
  ${talk ? `<div class="chat"><div class="msgs" aria-live="polite">${chat(f)}</div><form data-form="say" data-id="${f.id}"><input name="text" maxlength="1000" autocomplete="off" aria-label="Message à ${esc(f.handle)}" placeholder="Message à ${esc(f.handle)}" value="${esc(drafts[f.id] || "")}" data-input="draft" data-id="${f.id}"><button class="btn" aria-label="Envoyer">${icon("send")}</button></form></div>`
  : p ? `${hero(p, true)}${versus(f)}${p.sens ? `<section><h2>Sa sensi</h2><dl class="nums"><div><dt>Réglage</dt><dd>${nb(p.sens.sens, 3)} à ${nb(p.sens.dpi)}</dd></div><div><dt>eDPI</dt><dd>${nb(edpi(p.sens))}</dd></div><div><dt>Tour complet</dt><dd>${cmText(p.sens)}</dd></div></dl>${p.cross?.length ? `<ul class="cross">${p.cross.slice(0, 3).map((c) => `<li><b>${esc(c.name)}</b><code>${esc(c.code)}</code><button class="btn line" data-do="copy" data-text="${esc(c.code)}" data-ok="Code copié. Colle-le dans Valorant.">${icon("copy")}Copier</button></li>`).join("")}</ul>` : ""}</section>` : ""}
    ${p.games?.length ? `<section><h2>Ses maps</h2>${mapWall(p.games.filter(isComp).length ? p.games.filter(isComp) : p.games, "f").replaceAll("Ton meilleur", "Son meilleur")}</section><section><h2>Ses dernières parties</h2><div class="games">${p.games.slice(0, 5).map((g) => matchRow(g, p.rr)).join("")}</div></section>` : ""}
    ${fclips[f.id]?.length ? `<section><h2>Ses clips</h2><div class="clips">${fclips[f.id].slice(0, 4).map(clipCard).join("")}</div></section>` : ""}<button class="link" data-do="unfriend" data-id="${f.id}">Retirer ${esc(f.handle)} de mes amis</button>` : `<p class="load">On charge ses stats.</p>`}</div></div>`;
}
let t;
const read = async (id) => {
  const c = (chats[id] ||= { list: null, read: 0 }), r = await api(`chat?u=${id}&since=${c.list?.at(-1)?.id || 0}`), ids = new Set((c.list || []).map((m) => m.id)), add = r.list.filter((m) => !ids.has(m.id));
  const ch = !c.list || add.length || r.read !== c.read; c.list = [...(c.list || []), ...add]; c.read = r.read;
  const f = S?.friends.find((x) => x.id === id); if (f) f.unread = 0; return ch;
};
const paint = (id, force) => { const m = $(".msgs"), f = f_([id]); if (!m || !f) return; const low = m.scrollHeight - m.scrollTop - m.clientHeight < 80; m.innerHTML = chat(f); if (low || force) m.scrollTop = m.scrollHeight; };
function loop(id) { clearTimeout(t); t = setTimeout(async () => { const r = route(); if (!S || r.v !== "amis" || r.a[1] !== "messages" || Number(r.a[0]) !== id) return; if (!document.hidden) try { if (await read(id)) paint(id); } catch {} loop(id); }, 4000); }
export function after(root, a) {
  const f = f_(a); if (!f) return;
  if (a[1] === "messages") { paint(f.id, true); read(f.id).then((c) => c && paint(f.id, true), (e) => toast(e.message, true)); loop(f.id); }
  else if (!fclips[f.id]) clipsOf(f.id).then((l) => { fclips[f.id] = l; if (l.length) draw(true); }, () => {});
}
export const actions = {
  addfriend: async (f, d) => { const r = await api("friend", { who: d.who }); f.reset(); document.activeElement?.blur(); toast(r.friend ? "Vous êtes amis." : `Demande envoyée à ${r.handle}.`); await refresh(true); },
  fyes: async (b) => { await api("friend/answer", { id: Number(b.dataset.id), yes: true }); toast("Vous êtes amis."); await refresh(true); },
  fno: async (b) => { await api("friend/answer", { id: Number(b.dataset.id), yes: false }); await refresh(true); },
  unfriend: async (b) => { const f = f_([b.dataset.id]); if (!(await ask(`Retirer ${f.handle} ?`, "Vous ne verrez plus vos stats, vos clips ni vos messages.", "Retirer"))) return; await api("friend/remove", { id: f.id }); delete P[f.id]; delete chats[f.id]; go("amis"); toast("Ami retiré."); },
  share: async () => { const url = location.origin + location.pathname; try { if (navigator.share && matchMedia("(pointer:coarse)").matches) await navigator.share({ title: "ValoTrainer", url }); else { await navigator.clipboard.writeText(url); toast("Lien de l'appli copié."); } } catch (e) { if (e.name !== "AbortError") toast(url); } },
  draft: (i) => { drafts[i.dataset.id] = i.value; },
  say: async (f, d) => { const id = Number(f.dataset.id); if (!d.text.trim()) return; await api("chat", { u: id, text: d.text }); drafts[id] = ""; if (f.isConnected) { f.reset(); $("input", f).value = ""; $("input", f).focus(); } await read(id); paint(id, true); },
};
