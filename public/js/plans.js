import { S, api, draw, refresh } from "./app.js";
import { $, esc, icon, day, hour, sameDay, sheet, ask, toast, top } from "./ui.js";

let off = 0;
const TXT = { yes: "Présent", maybe: "Peut-être", no: "Absent" };
const mine = (p) => p.guests.find((g) => g.id === S.me.id);
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function month() {
  const now = new Date(), m = new Date(now.getFullYear(), now.getMonth() + off, 1), first = (m.getDay() + 6) % 7, n = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
  const days = Array.from({ length: n }, (_, i) => { const d = new Date(m.getFullYear(), m.getMonth(), i + 1), l = S.plans.filter((p) => sameDay(p.at, d) && mine(p)?.answer !== "no"), c = l.some((p) => !p.mine && !mine(p)?.answer) ? "wait" : l.length ? "yes" : "";
    return `<button class="day ${c} ${sameDay(d, now) ? "today" : ""}" ${i ? "" : `style="grid-column:${first + 1}"`} ${d < new Date(now.toDateString()) ? "disabled" : ""} data-do="newplan" data-day="${iso(d)}" aria-label="${esc(day(d, true))}${c === "wait" ? ", à valider" : c ? ", session prévue" : ""}">${i + 1}</button>`; }).join("");
  return `<div class="month"><button class="icon" data-do="mon" data-n="-1" aria-label="Mois précédent" ${off ? "" : "disabled"}>${icon("left")}</button><h2>${m.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</h2><button class="icon" data-do="mon" data-n="1" aria-label="Mois suivant">${icon("right")}</button></div><div class="grid">${["l", "m", "m", "j", "v", "s", "d"].map((d) => `<span aria-hidden="true">${d}</span>`).join("")}${days}</div>`;
}
function card(p) {
  const g = mine(p), id = `data-id="${esc(p.id)}"`;
  return `<article class="plan ${g?.answer === "no" ? "no" : ""}"><p class="big">${day(p.at)} à ${hour(p.at)}</p><p class="soft">${[p.note && esc(p.note), !p.mine && `avec ${esc(p.host)}`].filter(Boolean).join(", ")}</p>
  ${p.guests.filter((x) => x.id !== S.me.id).length ? `<p class="who">${p.guests.filter((x) => x.id !== S.me.id).map((x) => `<span class="${x.answer || "wait"}">${esc(x.handle)}<small>${TXT[x.answer] || "En attente"}</small></span>`).join("")}</p>` : ""}
  ${p.mine ? "" : `<div class="three">${Object.entries(TXT).map(([k, t]) => `<button class="btn ${g?.answer === k ? "" : "line"}" data-do="answer" ${id} data-a="${k}" aria-pressed="${g?.answer === k}">${t}</button>`).join("")}</div>`}<div class="row"><button class="link" data-do="ics" ${id}>Agenda</button>${p.mine ? `<button class="link" data-do="delplan" ${id}>Annuler</button>` : ""}</div></article>`;
}
export const html = () => { const l = S.plans.filter((p) => p.at > Date.now() - 4 * 36e5); return `${top("Sessions", "potes")}${month()}<button class="btn" data-do="newplan">Prévoir une session</button><div class="gap">${l.map(card).join("") || `<p class="soft">Rien de prévu.</p>`}</div>`; };
export const actions = {
  mon: (b) => { off += Number(b.dataset.n); draw(true); $(`.month [data-n="${b.dataset.n}"]`)?.focus(); },
  newplan: (b) => {
    const d = new Date(); if (d.getHours() >= 21 && !b.dataset.day) d.setDate(d.getDate() + 1);
    sheet("Prévoir une session", `<form data-form="plan"><div class="two"><label>Jour<input type="date" name="d" required value="${b.dataset.day || iso(d)}" min="${iso(new Date())}"></label><label>Heure<input type="time" name="h" required value="21:00"></label></div><label>Au programme<input name="note" maxlength="80" placeholder="Ranked à cinq"></label>${S.friends.length ? `<fieldset><legend>Qui invites-tu ?</legend>${S.friends.map((f) => `<label class="chk"><input type="checkbox" name="to" value="${f.id}"><span>${esc(f.handle)}</span></label>`).join("")}</fieldset>` : `<p class="soft">Ajoute des amis pour pouvoir les inviter.</p>`}<button class="btn">Prévoir la session</button></form>`);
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
