self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
const when = (at) => {
  const d = new Date(at), t = new Date(), m = new Date(); m.setDate(t.getDate() + 1);
  const h = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  const day = d.toDateString() === t.toDateString() ? "aujourd'hui" : d.toDateString() === m.toDateString() ? "demain" : d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  return `${day} à ${h}`;
};
const note = (d) => (d.note ? ` : ${d.note}` : "");
const TEXT = {
  plan: (d) => [`${d.name} t'invite à jouer`, `${when(d.at)}${note(d)}. Tu viens ?`],
  answer: (d) => [{ yes: `${d.name} sera là`, maybe: `${d.name} viendra peut-être`, no: `${d.name} ne sera pas là` }[d.answer], `Session ${when(d.at)}${d.note ? `. « ${d.note} »` : ""}`],
  cancel: (d) => [`${d.name} a annulé la session`, `Elle était prévue ${when(d.at)}.`],
  reminder: (d) => ["Session dans 15 minutes", `${when(d.at)}${note(d)}. L'heure de s'échauffer.`],
};
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data.json(); } catch {}
  const [title, body] = TEXT[d.type] ? TEXT[d.type](d) : [d.title || "ValoTrainer", d.body || ""];
  const go = { msg: `potes/${d.from}/messages`, friend: "potes", clip: "potes/clips" }[d.type] || "potes/sessions";
  e.waitUntil(Promise.all([
    self.registration.showNotification(title, { body, icon: "icon-192.png", badge: "badge.png", tag: d.type === "msg" ? `msg-${d.from}` : `${d.type}-${d.at || d.title}`, renotify: true, data: go }),
    self.clients.matchAll({ type: "window" }).then((l) => l.forEach((c) => c.postMessage("refresh"))),
  ]));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const [c] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (!c) return self.clients.openWindow(`./#${e.notification.data}`);
    await c.focus(); c.postMessage({ go: e.notification.data });
  })());
});
