// Test du vrai serveur (wrangler dev) face au faux service de stats : npm run test:api
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { mock, seen, refuseNext } from "./mock.js";
mock.listen(9797);
const dev = spawn("npx", ["wrangler", "dev", "--port", "8799", "--var", "HENRIK_BASE:http://127.0.0.1:9797", "--persist-to", mkdtempSync("/tmp/vt-")], { stdio: ["ignore", "pipe", "pipe"], detached: true });
let out = ""; dev.stdout.on("data", (d) => (out += d)); dev.stderr.on("data", (d) => (out += d));
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), B = "http://127.0.0.1:8799";
const call = async (tok, path, body, want = 200, raw) => {
  const r = await fetch(`${B}/api/${path}`, { method: raw ? "PUT" : body ? "POST" : "GET", headers: { ...(tok && { Authorization: `Bearer ${tok}` }) }, body: raw || (body && JSON.stringify(body)) });
  const j = await r.json(); assert.equal(r.status, want, `${path} -> ${r.status} ${JSON.stringify(j).slice(0, 200)}`); return j;
};
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(`${B}/api/hello`)).ok) break; } catch {} await wait(500); }
  assert.equal((await call(0, "hello")).first, true);
  const base = { region: "eu", pass: "motdepasse" };
  await call(0, "signup", { ...base, riot: "rien", handle: "Zed" }, 400);
  const a = (await call(0, "signup", { ...base, riot: "https://tracker.gg/valorant/profile/riot/Sushiii%231015/overview?platform=pc", handle: "Sushiii" })).token;
  await call(0, "signup", { ...base, riot: "X#1", handle: "sushiii" }, 409);
  const b = (await call(0, "signup", { ...base, riot: "M8 KANEKINI#UWU", handle: "Killian" })).token;
  const c = (await call(0, "signup", { ...base, riot: "Inconnu#1", handle: "Intrus" })).token;
  assert.equal((await call(a, "state")).me.admin, true); assert.equal((await call(b, "state")).me.admin, false);
  await call(b, "admin", undefined, 403); await call(b, "admin", { key: "x" }, 403);
  // 429 au premier appel : l'appli attend puis reprend seule
  refuseNext(1); await call(a, "admin", { key: "HDEV-ok" });
  let p; for (let i = 0; i < 60; i++) { p = await call(a, "player"); if (p.games.length >= 65) break; await wait(300); }
  assert.equal(p.games.length, 65, "historique complété"); assert.equal(p.riot.rank.name, "Platine 1"); assert.equal(p.rr.length, 10); assert.equal(p.riot.level, 214);
  assert.equal(p.games.find((g) => !g.len).win, 1); assert.equal(p.games[0].win, 0);
  assert.equal((await call(a, `player?rev=${p.riot.rev}`)).same, true);
  const n = seen.length; await call(a, "state"); await wait(300); assert.equal(seen.length, n, "pas de demande inutile");
  await call(c, "state"); for (let i = 0; i < 20 && !(await call(c, "state")).me.riot.err; i++) await wait(200);
  assert.match((await call(c, "state")).me.riot.err, /introuvable/);
  // amis
  const ida = (await call(a, "state")).me.id, idb = (await call(b, "state")).me.id, idc = (await call(c, "state")).me.id;
  await call(b, `player?u=${ida}`, undefined, 403); await call(b, "chat", { u: ida, text: "x" }, 403);
  await call(a, "friend", { who: "m8 kanekini#uwu" }); await call(a, "friend", { who: "Killian" }, 409); await call(a, "friend", { who: "Sushiii" }, 400);
  assert.equal((await call(b, "state")).asks[0].handle, "Sushiii");
  await call(a, "friend/answer", { id: idb, yes: true }, 404);
  await call(b, "friend/answer", { id: ida, yes: true });
  assert.equal((await call(b, `player?u=${ida}`)).games.length, 65);
  // messages
  await call(a, "chat", { u: idb, text: "<b>go</b>" }); assert.equal((await call(b, "state")).friends[0].unread, 1);
  assert.equal((await call(b, `chat?u=${ida}`)).list[0].text, "<b>go</b>"); assert.equal((await call(b, "state")).friends[0].unread, 0);
  await call(c, `chat?u=${ida}`, undefined, 403);
  // sessions
  const { id } = await call(a, "plan", { at: Date.now() + 864e5, note: "ranked", to: [idb, idc] });
  assert.deepEqual((await call(a, "state")).plans[0].guests.map((g) => g.id), [idb]);
  await call(c, "plan/answer", { id, answer: "yes" }, 404); await call(b, "plan/answer", { id, answer: "yes", reply: "chaud" });
  assert.equal((await call(a, "state")).plans[0].guests[0].reply, "chaud");
  await call(b, "plan/delete", { id }, 403); await call(a, "plan/delete", { id }); assert.equal((await call(b, "state")).plans.length, 0);
  await call(a, "plan", { at: Date.now() - 864e5, to: [] }, 400);
  // clips en morceaux
  const size = 2_000_000, vid = new Uint8Array(size).map((_, i) => i % 251);
  const k = (await call(a, "clip/new", { title: "Ace", size, mime: "video/mp4", dur: 12, map: "Ascent" })).id;
  await call(b, `clip/part?id=${k}&n=0`, null, 404, vid.slice(0, 1_500_000));
  await call(a, `clip/part?id=${k}&n=0`, null, 200, vid.slice(0, 1_500_000)); await call(a, "clip/done", { id: k }, 400);
  await call(a, `clip/part?id=${k}&n=1`, null, 200, vid.slice(1_500_000)); await call(a, "clip/done", { id: k });
  assert.equal((await call(b, "state")).newClips, 1); assert.equal((await call(b, "clips")).list[0].title, "Ace"); assert.equal((await call(c, "clips")).list.length, 0);
  const r = await fetch(`${B}/clip/${k}`, { headers: { Range: "bytes=1499990-1500009" } }); assert.equal(r.status, 206);
  assert.deepEqual([...new Uint8Array(await r.arrayBuffer())], [...vid.slice(1499990, 1500010)]);
  await call(b, "clip/delete", { id: k }, 403); await call(a, "clip/delete", { id: k }); assert.equal((await fetch(`${B}/clip/${k}`)).status, 404);
  // entraînement, réglages
  await call(a, "score", { game: "grille", pts: 900, acc: 88 }); await call(a, "score", { game: "grille", pts: 700, acc: 80 }); await call(a, "score", { game: "x", pts: 1, acc: 1 }, 400);
  await call(a, "log", { name: "Avant ranked", secs: 600 }); await call(a, "prefs", { prefs: { intro: "omen", sens: { dpi: 800 } } });
  const s = await call(a, "state"); assert.equal(s.best.grille, 900); assert.equal(s.log.length, 1); assert.equal(s.prefs.intro, "omen");
  // mots de passe, invitation, suppression
  await call(a, "admin", { code: "secret" }); await call(0, "signup", { ...base, riot: "Y#1", handle: "Yo" }, 403);
  const { pass } = await call(a, "admin/reset", { handle: "Killian" }); await call(b, "state", undefined, 401);
  await call(0, "login", { handle: "Killian", pass: "motdepasse" }, 401); const b2 = (await call(0, "login", { handle: "killian", pass })).token;
  await call(b2, "password", { old: pass, pass: "nouveau-mdp" }); await call(b2, "state");
  await call(a, "delete", { pass: "faux" }, 401); await call(a, "delete", { pass: "motdepasse" }); await call(a, "state", undefined, 401);
  const sb = await call(b2, "state"); assert.equal(sb.friends.length, 0); assert.equal(sb.me.admin, true);
  await call(b2, "__proto__", undefined, 404);
  console.log("API : tout est bon");
} catch (e) { console.error(e.message, "\n", out.slice(-2500)); process.exitCode = 1; }
finally { process.kill(-dev.pid); mock.close(); mock.closeAllConnections(); setTimeout(() => process.exit(), 300); }
