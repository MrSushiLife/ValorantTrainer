import { S, api, draw, refresh } from "./app.js";
import { $, esc, icon, day, hour, sameDay, sheet, ask, toast } from "./ui.js";
import { rankIcon } from "./game.js";

let off = 0;
const TXT = { yes: "Présent", maybe: "Peut-être", no: "Absent" };
const mine = (p) => p.guests.find((g) => g.id === S.me.id);
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function month() {
  const now = new Date(), m = new Date(now.getFullYear(), now.getMonth() + off, 1), first = (m.getDay() + 6) % 7, n = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate(), t = m.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  const cells = Array.from({ length: Math.ceil((first + n) / 7) * 7 }, (_, i) => { const d = new Date(m.getFullYear(), m.getMonth(), i - first + 1); if (d.getMonth() !== m.getMonth()) return `<td></td>`; const l = S.plans.filter((p) => sameDay(p.at, d) && mine(p)?.answer !== "no"), past = d < new Date(now.toDateString());
    return `<td class="${sameDay(d, now) ? "today" : ""} ${past ? "past" : ""}">${past ? `<span class="d">${d.getDate()}</span>` : `<button class="d" data-do="newplan" data-day="${iso(d)}" aria-label="Prévoir une session le ${esc(day(d, true))}">${d.getDate()}</button>`}${l.map((p) => `<span class="ev ${!p.mine && !mine(p)?.answer ? "todo" : ""}">${hour(p.at)}<b> ${esc(p.note || (p.mine ? "Session" : p.host))}</b></span>`).join("")}</td>`; });
  return `<div class="cal"><header><button class="ic" data-do="mon" data-n="-1" aria-label="Mois précédent">${icon("left")}</button><h2>${t[0].toUpperCase() + t.slice(1)}</h2><button class="ic" data-do="mon" data-n="1" aria-label="Mois suivant">${icon("right")}</button></header><table><thead><tr>${["lun", "mar", "mer", "jeu", "ven", "sam", "dim"].map((d) => `<th scope="col">${d}</th>`).join("")}</tr></thead><tbody>${cells.map((c, i) => (i % 7 ? "" : "<tr>") + c + (i % 7 === 6 ? "</tr>" : "")).join("")}</tbody></table></div>`;
}
function card(p) {
  const g = mine(p), f = (id) => S.friends.find((x) => x.id === id);
  return `<article class="plan ${!p.mine && !g?.answer ? "todo" : ""}"><header><h3>${day(p.at, true)}, ${hour(p.at)}</h3><p>${p.note ? `${esc(p.note)}. ` : ""}${p.mine ? "Proposée par toi" : `Proposée par ${esc(p.host)}`}</p></header>
  ${p.guests.length ? `<ul>${p.guests.map((x) => `<li class="${x.answer || "wait"}">${f(x.id)?.riot?.rank ? rankIcon(f(x.id).riot.rank.tier, f(x.id).riot.rank.name) : ""}<b>${x.id === S.me.id ? "Toi" : esc(x.handle)}</b><span>${TXT[x.answer] || "Sans réponse"}${x.reply ? `, « ${esc(x.reply)} »` : ""}</span></li>`).join("")}</ul>` : `<p class="soft">Personne d'invité.</p>`}
  <div class="btns">${p.mine ? "" : Object.entries(TXT).map(([k, t]) => `<button class="btn ${g?.answer === k ? "" : "line"}" data-do="answer" data-id="${esc(p.id)}" data-a="${k}" aria-pressed="${g?.answer === k}">${t}</button>`).join("")}<button class="link" data-do="ics" data-id="${esc(p.id)}">Ajouter à mon agenda</button>${p.mine ? `<button class="link" data-do="delplan" data-id="${esc(p.id)}">Annuler la session</button>` : ""}</div></article>`;
}
export function html() {
  const l = S.plans.filter((p) => p.at > Date.now() - 4 * 36e5);
  return `<div class="head"><h1 class="ttl">Sessions</h1><button class="btn" data-do="newplan">${icon("plus")}Prévoir une session</button></div><div class="cols even"><section>${month()}</section><section><h2>À venir</h2>${l.length ? l.map(card).join("") : `<div class="empty"><h2>Rien de prévu</h2><p>Choisis un jour dans le calendrier et invite tes amis. Tout le monde reçoit un rappel 15 minutes avant.</p></div>`}</section></div>`;
}
export const actions = {
  mon: (b) => { off += Number(b.dataset.n); draw(true); $(`.cal [data-n="${b.dataset.n}"]`)?.focus(); },
  newplan: (b) => {
    const d = new Date(); if (d.getHours() >= 21 && !b.dataset.day) d.setDate(d.getDate() + 1);
    sheet("Prévoir une session", `<form data-form="plan"><div class="fields"><label>Jour<input type="date" name="d" required value="${b.dataset.day || iso(d)}" min="${iso(new Date())}"></label><label>Heure<input type="time" name="h" required value="21:00"></label></div><label>Au programme<input name="note" maxlength="80" placeholder="Ranked à cinq"></label>${S.friends.length ? `<fieldset><legend>Qui invites-tu ?</legend>${S.friends.map((f) => `<label class="chk"><input type="checkbox" name="to" value="${f.id}">${f.riot?.rank ? rankIcon(f.riot.rank.tier, f.riot.rank.name) : ""}<span>${esc(f.handle)}</span></label>`).join("")}</fieldset>` : `<p class="soft">Ajoute des amis pour pouvoir les inviter.</p>`}<button class="btn">Prévoir la session</button></form>`);
  },
  plan: async (f, d) => { const at = +new Date(`${d.d}T${d.h}`), to = new FormData(f).getAll("to").map(Number); await api("plan", { at, note: d.note, to }); f.closest("dialog").close(); toast(to.length ? "Invitations envoyées." : "Session prévue."); await refresh(true); },
  answer: async (b) => { await api("plan/answer", { id: b.dataset.id, answer: b.dataset.a }); toast(`Réponse envoyée : ${TXT[b.dataset.a].toLowerCase()}.`); await refresh(true); },
  delplan: async (b) => { if (!(await ask("Annuler cette session ?", "Tes invités seront prévenus.", "Annuler la session"))) return; await api("plan/delete", { id: b.dataset.id }); toast("Session annulée."); await refresh(true); },
  ics: (b) => {
    const p = S.plans.find((x) => x.id === b.dataset.id), z = (t) => new Date(t).toISOString().replace(/[-:]|\.\d+/g, ""), s = (t) => String(t).replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, " ");
    const u = URL.createObjectURL(new Blob([["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ValoTrainer//FR", "BEGIN:VEVENT", `UID:${p.id}@valotrainer`, `DTSTAMP:${z(Date.now())}`, `DTSTART:${z(p.at)}`, `DTEND:${z(p.at + 72e5)}`, `SUMMARY:${s(`Valorant${p.note ? ` : ${p.note}` : ""}`)}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n")], { type: "text/calendar" })), a = document.createElement("a");
    a.href = u; a.download = "session-valorant.ics"; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000);
  },
};
