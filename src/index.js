import { DurableObject } from "cloudflare:workers";
import { newVapid, sendPush } from "./push.js";
import { REGIONS, parseRiotId, fetchPlayer, fetchOlder } from "./riot.js";
import { Clip, PART, MIMES } from "./clip.js";

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const FRESH = 4 * MIN;                 // âge à partir duquel on redemande les stats
const OLDER_PAGES = 5;                 // pages d'historique reprises à la première visite
const KEEP_MATCHES = 600;
const CLIP_MAX = 200_000_000, USER_MAX = 1_000_000_000, CLIPS_MAX = 4_000_000_000; // Cloudflare offre 5 Go
const REMIND = 15 * MIN;
const SESSION = 180 * DAY;

const te = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const rnd = (n = 24) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async (s) => hex(await crypto.subtle.digest("SHA-256", te.encode(s)));
const json = (o, status = 200) => Response.json(o, { status, headers: { "Cache-Control": "no-store" } });
const str = (v, n) => (typeof v === "string" || typeof v === "number" ? String(v) : "").trim().slice(0, n);
class Oops extends Error { constructor(msg, status = 400) { super(msg); this.status = status; } }
const no = (msg, status) => { throw new Oops(msg, status); };

async function pbkdf(pass, salt) {
  const k = await crypto.subtle.importKey("raw", te.encode(pass), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: te.encode(salt), iterations: 100_000 }, k, 256));
}
const same = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

export { Clip };

export default {
  async fetch(req, env) {
    const p = new URL(req.url).pathname;
    // L'adresse d'un clip contient un identifiant aléatoire de 48 caractères, donné aux amis seulement.
    const clip = p.match(/^\/clip\/([a-f0-9]{48})(\/image)?$/);
    if (clip) return req.method === "GET" ? env.CLIP.get(env.CLIP.idFromName(clip[1])).fetch(req) : new Response(null, { status: 405 });
    if (p.startsWith("/api/")) return env.HUB.get(env.HUB.idFromName("hub")).fetch(req);
    return env.ASSETS.fetch(req);
  },
};

const SCHEMA = `
CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS user (id INTEGER PRIMARY KEY AUTOINCREMENT, handle TEXT, low TEXT UNIQUE, salt TEXT, hash TEXT, at INTEGER, admin INTEGER DEFAULT 0, pid TEXT, prefs TEXT DEFAULT '{}', subs TEXT DEFAULT '[]', clipseen INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS session (token TEXT PRIMARY KEY, uid INTEGER, at INTEGER);
CREATE TABLE IF NOT EXISTS friend (a INTEGER, b INTEGER, ok INTEGER DEFAULT 0, at INTEGER, PRIMARY KEY (a, b));
CREATE TABLE IF NOT EXISTS msg (id INTEGER PRIMARY KEY AUTOINCREMENT, a INTEGER, b INTEGER, text TEXT, at INTEGER);
CREATE INDEX IF NOT EXISTS msg_pair ON msg (a, b, id);
CREATE TABLE IF NOT EXISTS seen (uid INTEGER, other INTEGER, id INTEGER, PRIMARY KEY (uid, other));
CREATE TABLE IF NOT EXISTS plan (id TEXT PRIMARY KEY, uid INTEGER, at INTEGER, note TEXT, reminded INTEGER, origin TEXT);
CREATE TABLE IF NOT EXISTS invite (plan TEXT, uid INTEGER, answer TEXT, reply TEXT DEFAULT '', PRIMARY KEY (plan, uid));
CREATE TABLE IF NOT EXISTS clip (id TEXT PRIMARY KEY, uid INTEGER, title TEXT, map TEXT, agent TEXT, size INTEGER, mime TEXT, at INTEGER, dur INTEGER, w INTEGER, h INTEGER, ready INTEGER DEFAULT 0, image INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS score (id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, game TEXT, pts INTEGER, acc INTEGER, at INTEGER);
CREATE TABLE IF NOT EXISTS log (id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, name TEXT, secs INTEGER, at INTEGER);
CREATE TABLE IF NOT EXISTS player (pid TEXT PRIMARY KEY, name TEXT, tag TEXT, region TEXT, puuid TEXT, data TEXT, at INTEGER DEFAULT 0, err TEXT DEFAULT '', older INTEGER DEFAULT 0, rev INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS game (pid TEXT, id TEXT, at INTEGER, data TEXT, PRIMARY KEY (pid, id));
CREATE TABLE IF NOT EXISTS rr (pid TEXT, id TEXT, at INTEGER, data TEXT, PRIMARY KEY (pid, id));
CREATE TABLE IF NOT EXISTS tries (k TEXT, at INTEGER);`;

// Routes ouvertes, puis routes qui demandent d'être connecté
const OPEN = { "GET hello": "hello", "POST signup": "signup", "POST login": "login" };
const PRIVATE = {
  "GET state": "state", "GET player": "player", "POST tracker": "tracker", "POST prefs": "prefs", "POST password": "password",
  "POST friend": "addFriend", "POST friend/answer": "answerFriend", "POST friend/remove": "removeFriend",
  "GET chat": "chat", "POST chat": "sendMsg", "POST plan": "addPlan", "POST plan/answer": "answerPlan", "POST plan/delete": "deletePlan",
  "GET clips": "clips", "POST clip/new": "newClip", "PUT clip/part": "putPart", "POST clip/done": "doneClip", "POST clip/delete": "deleteClip",
  "POST score": "score", "POST log": "log", "POST subscribe": "subscribe", "POST logout": "logout", "POST delete": "deleteMe",
  "GET admin": "admin", "POST admin": "setAdmin", "POST admin/reset": "resetPass",
};

export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.queue = []; this.busy = new Set(); this.pause = 0; this.reading = new Map();
    ctx.blockConcurrencyWhile(async () => {
      ctx.storage.sql.exec(SCHEMA);
      this.vapid = JSON.parse(this.kv("vapid") || "null");
      if (!this.vapid) { this.vapid = await newVapid(); this.kv("vapid", JSON.stringify(this.vapid)); }
    });
  }
  all(q, ...a) { return this.ctx.storage.sql.exec(q, ...a).toArray(); }
  one(q, ...a) { return this.all(q, ...a)[0]; }
  kv(k, v) {
    if (v === undefined) return this.one("SELECT v FROM kv WHERE k=?", k)?.v || "";
    this.all("INSERT OR REPLACE INTO kv VALUES (?,?)", k, v);
  }
  key() { return this.env.HENRIK_KEY || this.kv("key"); }

  async fetch(req) {
    const url = new URL(req.url), route = `${req.method} ${url.pathname.slice(5)}`;
    try {
      const open = Object.hasOwn(OPEN, route) && OPEN[route], priv = Object.hasOwn(PRIVATE, route) && PRIVATE[route];
      if (!open && !priv) no("Introuvable.", 404);
      let b = {};
      if (req.method === "POST") {
        if (Number(req.headers.get("Content-Length")) > 700_000) no("Trop gros.", 413);
        try { b = JSON.parse(await req.text()); } catch { no("Requête invalide."); }
        if (!b || typeof b !== "object") no("Requête invalide.");
      }
      const c = { b, q: url.searchParams, req, origin: url.origin, ip: req.headers.get("CF-Connecting-IP") || "local" };
      if (open) return json((await this[open](c)) || { ok: true });
      const token = (req.headers.get("Authorization") || "").replace(/^Bearer /, "");
      c.hash = token ? await sha(token) : "";
      const s = this.one("SELECT uid, at FROM session WHERE token=?", c.hash);
      const me = s && Date.now() - s.at < SESSION && this.one("SELECT * FROM user WHERE id=?", s.uid);
      if (!me) no("Reconnecte-toi.", 401);
      if (Date.now() - s.at > DAY) this.all("UPDATE session SET at=? WHERE token=?", Date.now(), c.hash);
      return json((await this[priv](me, c)) || { ok: true });
    } catch (e) {
      if (!(e instanceof Oops)) console.error(route, e?.stack || e);
      return json({ error: e instanceof Oops ? e.message : "Quelque chose a planté côté serveur. Réessaie." }, e.status || 500);
    }
  }

  // Compte les essais par clé et bloque au-delà de la limite
  limit(k, max, span) {
    const now = Date.now();
    this.all("DELETE FROM tries WHERE at<?", now - DAY);
    if (this.one("SELECT COUNT(*) c FROM tries WHERE k=? AND at>?", k, now - span).c >= max) no("Trop d'essais. Réessaie un peu plus tard.", 429);
    this.all("INSERT INTO tries VALUES (?,?)", k, now);
  }

  // ---------- comptes ----------
  hello() { return { first: !this.one("SELECT 1 FROM user"), code: !!this.kv("code"), vapid: this.vapid.pub }; }

  async openSession(uid) {
    const token = rnd();
    this.all("INSERT INTO session VALUES (?,?,?)", await sha(token), uid, Date.now());
    this.all("DELETE FROM session WHERE uid=? AND token NOT IN (SELECT token FROM session WHERE uid=? ORDER BY at DESC LIMIT 10)", uid, uid);
    return { token };
  }

  async signup({ b, ip }) {
    const riot = parseRiotId(str(b.riot, 400)), handle = str(b.handle, 20), pass = typeof b.pass === "string" ? b.pass : "";
    if (!riot) no("Colle ton lien tracker.gg, ou écris ton Riot ID comme ceci : Pseudo#TAG.");
    if (!REGIONS.includes(b.region)) no("Choisis ta région.");
    if (!/^[\p{L}\p{N}_.\- ]{2,20}$/u.test(handle)) no("Le pseudo doit faire 2 à 20 caractères : lettres, chiffres, espaces, points et tirets.");
    if (pass.length < 8 || pass.length > 200) no("Le mot de passe doit faire au moins 8 caractères.");
    const code = this.kv("code");
    if (code && !same(await sha(str(b.code, 60)), await sha(code))) { this.limit(`code ${ip}`, 10, HOUR); no("Ce n'est pas le bon code d'invitation.", 403); }
    if (this.one("SELECT 1 FROM user WHERE low=?", handle.toLowerCase())) no("Ce pseudo est déjà pris.", 409);
    this.limit(`new ${ip}`, 8, DAY);
    const salt = rnd(16), hash = await pbkdf(pass, salt);
    const pid = this.ensurePlayer(riot, b.region);
    let u;
    try {
      u = this.one("INSERT INTO user (handle, low, salt, hash, at, admin, pid, prefs) VALUES (?,?,?,?,?,(SELECT COUNT(*)=0 FROM user),?,?) RETURNING id",
        handle, handle.toLowerCase(), salt, hash, Date.now(), pid, "{}");
    } catch { no("Ce pseudo est déjà pris.", 409); }
    this.ask(pid);
    return this.openSession(u.id);
  }

  async login({ b, ip }) {
    const low = str(b.handle, 20).toLowerCase();
    this.limit(`login ${ip}`, 30, 15 * MIN);
    this.limit(`user ${low}`, 15, 15 * MIN);
    const u = this.one("SELECT id, salt, hash FROM user WHERE low=?", low);
    const h = await pbkdf(str(b.pass, 200) === "" ? "x" : String(b.pass), u?.salt || "x");
    if (!u || !same(h, u.hash)) no("Pseudo ou mot de passe incorrect.", 401);
    this.all("DELETE FROM tries WHERE k=?", `user ${low}`);
    return this.openSession(u.id);
  }

  logout(me, c) {
    this.all("DELETE FROM session WHERE token=?", c.hash);
    if (c.b.endpoint) this.setSubs(me.id, JSON.parse(me.subs).filter((s) => s.endpoint !== c.b.endpoint));
  }

  async password(me, { b, hash }) {
    this.limit(`pass ${me.id}`, 10, HOUR);
    if (!same(await pbkdf(String(b.old || "x"), me.salt), me.hash)) no("L'ancien mot de passe n'est pas le bon.", 401);
    if (typeof b.pass !== "string" || b.pass.length < 8 || b.pass.length > 200) no("Le mot de passe doit faire au moins 8 caractères.");
    const salt = rnd(16);
    this.all("UPDATE user SET salt=?, hash=? WHERE id=?", salt, await pbkdf(b.pass, salt), me.id);
    this.all("DELETE FROM session WHERE uid=? AND token<>?", me.id, hash);
  }

  async deleteMe(me, { b }) {
    this.limit(`pass ${me.id}`, 10, HOUR);
    if (!same(await pbkdf(String(b.pass || "x"), me.salt), me.hash)) no("Ce n'est pas le bon mot de passe.", 401);
    for (const c of this.all("SELECT id FROM clip WHERE uid=?", me.id)) await this.dropClip(c.id);
    this.all("DELETE FROM invite WHERE uid=? OR plan IN (SELECT id FROM plan WHERE uid=?)", me.id, me.id);
    this.all("DELETE FROM friend WHERE a=? OR b=?", me.id, me.id);
    this.all("DELETE FROM msg WHERE a=? OR b=?", me.id, me.id);
    this.all("DELETE FROM seen WHERE uid=? OR other=?", me.id, me.id);
    for (const t of ["session", "plan", "score", "log"]) this.all(`DELETE FROM ${t} WHERE uid=?`, me.id);
    this.all("DELETE FROM user WHERE id=?", me.id);
    this.cleanPlayer(me.pid);
    // Il faut toujours un admin, sinon plus personne ne peut changer la clé de stats.
    if (me.admin) this.all("UPDATE user SET admin=1 WHERE id=(SELECT MIN(id) FROM user)");
    await this.schedule();
  }

  prefs(me, { b }) {
    const s = JSON.stringify(b.prefs ?? null);
    if (!b.prefs || typeof b.prefs !== "object" || Array.isArray(b.prefs)) no("Réglages invalides.");
    if (s.length > 40_000) no("Tu as trop de programmes enregistrés. Supprimes-en un.", 413);
    this.all("UPDATE user SET prefs=? WHERE id=?", s, me.id);
  }

  // ---------- stats ----------
  ensurePlayer(riot, region) {
    const pid = `${region}:${riot.name}#${riot.tag}`.toLowerCase();
    this.all("INSERT OR IGNORE INTO player (pid, name, tag, region) VALUES (?,?,?,?)", pid, riot.name, riot.tag, region);
    return pid;
  }
  cleanPlayer(pid) {
    if (!pid || this.one("SELECT 1 FROM user WHERE pid=?", pid)) return;
    for (const t of ["player", "game", "rr"]) this.all(`DELETE FROM ${t} WHERE pid=?`, pid);
  }
  tracker(me, { b }) {
    const riot = parseRiotId(str(b.riot, 400));
    if (!riot) no("Colle ton lien tracker.gg, ou écris ton Riot ID comme ceci : Pseudo#TAG.");
    if (!REGIONS.includes(b.region)) no("Choisis ta région.");
    this.limit(`tracker ${me.id}`, 10, HOUR);
    const pid = this.ensurePlayer(riot, b.region);
    this.all("UPDATE user SET pid=? WHERE id=?", pid, me.id);
    if (pid !== me.pid) this.cleanPlayer(me.pid);
    this.all("UPDATE player SET at=0 WHERE pid=?", pid);
    this.ask(pid);
  }

  loading(pid) { return this.busy.has(pid) || this.queue.some((t) => t.pid === pid && !t.start); }
  ask(pid) {
    if (!pid || !this.key() || this.loading(pid)) return;
    const p = this.one("SELECT at FROM player WHERE pid=?", pid);
    if (!p || Date.now() - p.at < FRESH) return;
    // Les stats récentes passent devant la reprise de l'historique.
    const i = this.queue.findIndex((t) => t.start);
    this.queue.splice(i < 0 ? this.queue.length : i, 0, { pid });
    this.ctx.waitUntil(this.pump());
  }

  // Une seule demande à la fois, avec pause quand l'API approche de sa limite
  async pump() {
    if (this.pumping) return;
    this.pumping = true;
    try {
      while (this.queue.length && Date.now() >= this.pause) {
        const t = this.queue.shift();
        this.busy.add(t.pid);
        try { await (t.start ? this.loadOlder(t) : this.load(t)); }
        catch (e) { console.error("stats", e?.stack || e); }
        finally { this.busy.delete(t.pid); }
      }
    } finally { this.pumping = false; }
    if (this.queue.length) await this.schedule();
  }

  slow(left, wait) {
    if (wait) this.pause = Date.now() + wait;
    else if (Number.isFinite(left) && left !== null && left < 14) this.pause = Date.now() + MIN;
  }

  async load({ pid }) {
    const p = this.one("SELECT * FROM player WHERE pid=?", pid);
    if (!p) return;
    try {
      const r = await fetchPlayer(p, this.key(), this.env.HENRIK_BASE);
      if (!this.one("SELECT 1 FROM player WHERE pid=?", pid)) return;
      const data = JSON.stringify({ rank: r.rank, level: r.level ?? JSON.parse(p.data || "{}").level ?? null, card: r.card || JSON.parse(p.data || "{}").card || "" });
      this.saveGames(pid, r.matches);
      for (const h of r.rr) this.all("INSERT OR REPLACE INTO rr VALUES (?,?,?,?)", pid, h.id, h.at, JSON.stringify(h));
      this.all("DELETE FROM rr WHERE pid=? AND id NOT IN (SELECT id FROM rr WHERE pid=? ORDER BY at DESC LIMIT 200)", pid, pid);
      // Une réponse incomplète sera redemandée dans la minute.
      this.all("UPDATE player SET puuid=?, data=?, at=?, err='', rev=rev+1 WHERE pid=?", r.puuid || "", data, r.partial ? Date.now() - FRESH + MIN : Date.now(), pid);
      if (!p.older && r.more && !r.partial) { this.all("UPDATE player SET older=1 WHERE pid=?", pid); this.queue.push({ pid, start: 10 }); }
      this.slow(r.left, r.wait);
    } catch (e) {
      const soon = e.status === 429;
      this.all("UPDATE player SET err=?, at=?, rev=rev+1 WHERE pid=?", e.status === undefined ? "Les stats n'ont pas pu être lues." : e.message, Date.now() - (soon ? FRESH : 0), pid);
      if (soon) { this.slow(null, e.wait); this.queue.unshift({ pid }); }
      if (e.status === undefined) throw e;
    }
  }

  async loadOlder(t) {
    const p = this.one("SELECT * FROM player WHERE pid=?", t.pid);
    if (!p?.puuid) return;
    try {
      const r = await fetchOlder(p, p.puuid, t.start, this.key(), this.env.HENRIK_BASE);
      if (!this.one("SELECT 1 FROM player WHERE pid=?", t.pid)) return;
      this.saveGames(t.pid, r.matches);
      this.all("UPDATE player SET rev=rev+1 WHERE pid=?", t.pid);
      if (r.more && t.start < OLDER_PAGES * 10) this.queue.push({ pid: t.pid, start: t.start + 10 });
      this.slow(r.left);
    } catch (e) {
      if (e.status === 429) { this.slow(null, e.wait); this.queue.push(t); }
    }
  }

  saveGames(pid, list) {
    for (const m of list) {
      // Une partie complète (avec durée) n'est jamais écrasée par sa version archivée.
      const old = this.one("SELECT data FROM game WHERE pid=? AND id=?", pid, m.id);
      if (old && !m.len) continue;
      this.all("INSERT OR REPLACE INTO game VALUES (?,?,?,?)", pid, m.id, m.at, JSON.stringify(m));
    }
    this.all("DELETE FROM game WHERE pid=? AND id NOT IN (SELECT id FROM game WHERE pid=? ORDER BY at DESC LIMIT ?)", pid, pid, KEEP_MATCHES);
  }

  card(pid) {
    const p = pid && this.one("SELECT * FROM player WHERE pid=?", pid);
    return p ? { name: p.name, tag: p.tag, region: p.region, ...JSON.parse(p.data || "{}"), at: p.at, err: p.err, rev: p.rev, loading: this.loading(pid) } : null;
  }

  player(me, { q }) {
    const id = Number(q.get("u")) || me.id;
    if (id !== me.id && !this.friends(me.id).includes(id)) no("Vous n'êtes pas amis.", 403);
    const u = this.one("SELECT * FROM user WHERE id=?", id);
    this.ask(u.pid);
    const p = this.card(u.pid), pf = JSON.parse(u.prefs);
    const out = { id, handle: u.handle, riot: p, best: this.best(id), sens: pf.sens || null, cross: pf.cross || [] };
    if (Number(q.get("rev")) === p?.rev) return { ...out, same: true };
    const rr = this.all("SELECT data FROM rr WHERE pid=? ORDER BY at", u.pid).map((r) => JSON.parse(r.data));
    return { ...out, rr, games: this.all("SELECT data FROM game WHERE pid=? ORDER BY at DESC", u.pid).map((g) => JSON.parse(g.data)) };
  }

  // ---------- état général ----------
  state(me) {
    this.ask(me.pid);
    const now = Date.now(), fr = this.friends(me.id);
    const who = (id) => { const u = this.one("SELECT id, handle, pid FROM user WHERE id=?", id), p = this.card(u.pid); if (p) delete p.acts; return { id: u.id, handle: u.handle, riot: p }; };
    return {
      me: { id: me.id, handle: me.handle, admin: !!me.admin, riot: this.card(me.pid) }, prefs: JSON.parse(me.prefs), hasKey: !!this.key(), notif: JSON.parse(me.subs).length > 0,
      friends: fr.map((id) => {
        const last = this.one("SELECT * FROM msg WHERE (a=? AND b=?) OR (a=? AND b=?) ORDER BY id DESC LIMIT 1", me.id, id, id, me.id);
        const seen = this.one("SELECT id FROM seen WHERE uid=? AND other=?", me.id, id)?.id || 0;
        return { ...who(id), best: this.best(id), unread: this.one("SELECT COUNT(*) c FROM msg WHERE a=? AND b=? AND id>?", id, me.id, seen).c,
          last: last ? { text: last.text.slice(0, 80), mine: last.a === me.id, at: last.at } : null };
      }),
      asks: this.all("SELECT a FROM friend WHERE b=? AND ok=0", me.id).map((r) => who(r.a)),
      sent: this.all("SELECT b FROM friend WHERE a=? AND ok=0", me.id).map((r) => { const { id, handle } = who(r.b); return { id, handle }; }),
      plans: this.all("SELECT * FROM plan WHERE at>? AND (uid=? OR id IN (SELECT plan FROM invite WHERE uid=?)) ORDER BY at", now - 60 * DAY, me.id, me.id).map((p) => ({
        id: p.id, by: p.uid, mine: p.uid === me.id, at: p.at, note: p.note, host: this.one("SELECT handle FROM user WHERE id=?", p.uid)?.handle || "",
        guests: this.all("SELECT i.uid id, i.answer, i.reply, u.handle FROM invite i JOIN user u ON u.id=i.uid WHERE i.plan=?", p.id) })),
      newClips: fr.length ? this.one(`SELECT COUNT(*) c FROM clip WHERE ready=1 AND at>? AND uid IN (${fr.join()})`, me.clipseen).c : 0,
      clipRev: this.kv("cliprev"),
      best: this.best(me.id),
      scores: this.all("SELECT game, pts, acc, at FROM score WHERE uid=? ORDER BY id DESC LIMIT 60", me.id).reverse(),
      log: this.all("SELECT name, secs, at FROM log WHERE uid=? AND at>? ORDER BY id DESC LIMIT 200", me.id, now - 90 * DAY),
    };
  }
  best(uid) { return Object.fromEntries(this.all("SELECT game, MAX(pts) p FROM score WHERE uid=? GROUP BY game", uid).map((r) => [r.game, r.p])); }

  score(me, { b }) {
    const pts = Math.round(Number(b.pts)), acc = Math.round(Number(b.acc));
    if (!["grille", "flick", "suivi"].includes(b.game) || !(pts >= 0 && pts < 1e6) || !(acc >= 0 && acc <= 100)) no("Score invalide.");
    this.all("INSERT INTO score (uid, game, pts, acc, at) VALUES (?,?,?,?,?)", me.id, b.game, pts, acc, Date.now());
    // On garde les 200 derniers scores et le record de chaque exercice.
    this.all("DELETE FROM score WHERE uid=? AND id NOT IN (SELECT id FROM score WHERE uid=? ORDER BY id DESC LIMIT 200) AND id NOT IN (SELECT id FROM (SELECT id, MAX(pts) FROM score WHERE uid=? GROUP BY game))", me.id, me.id, me.id);
  }
  log(me, { b }) {
    const secs = Math.round(Number(b.secs));
    if (!(secs > 0 && secs < 4 * 3600)) no("Durée invalide.");
    this.all("INSERT INTO log (uid, name, secs, at) VALUES (?,?,?,?)", me.id, str(b.name, 40) || "Échauffement", secs, Date.now());
  }

  // ---------- amis et messages ----------
  friends(id) { return this.all("SELECT CASE WHEN a=? THEN b ELSE a END id FROM friend WHERE (a=? OR b=?) AND ok=1 ORDER BY at", id, id, id).map((r) => r.id); }

  async addFriend(me, { b, origin }) {
    const q = str(b.who, 400), riot = parseRiotId(q);
    this.limit(`friend ${me.id}`, 40, HOUR);
    let u = this.one("SELECT id, handle FROM user WHERE low=?", q.toLowerCase());
    if (!u && riot) {
      const l = this.all("SELECT u.id, u.handle FROM user u JOIN player p ON p.pid=u.pid WHERE lower(p.name)=? AND lower(p.tag)=? AND u.id<>?", riot.name.toLowerCase(), riot.tag.toLowerCase(), me.id);
      if (l.length > 1) no(`Plusieurs comptes suivent ce tracker : ${l.slice(0, 5).map((x) => x.handle).join(", ")}. Ajoute-le par son pseudo ValoTrainer.`);
      u = l[0];
    }
    if (!u) no("Personne avec ce pseudo ou ce tracker sur ValoTrainer. Envoie-lui le lien de l'appli.", 404);
    if (u.id === me.id) no("C'est toi.");
    const back = this.one("SELECT ok FROM friend WHERE a=? AND b=?", u.id, me.id);
    if (back && !back.ok) return this.answerFriend(me, { b: { id: u.id, yes: true }, origin });
    if (back || this.one("SELECT 1 FROM friend WHERE a=? AND b=?", me.id, u.id)) no(`${u.handle} est déjà dans ta liste ou n'a pas encore répondu.`, 409);
    this.all("INSERT INTO friend VALUES (?,?,0,?)", me.id, u.id, Date.now());
    this.ctx.waitUntil(this.notify(u.id, { type: "friend", title: `${me.handle} veut t'ajouter`, body: "Ouvre ValoTrainer pour répondre." }, origin));
    return { handle: u.handle };
  }
  answerFriend(me, { b, origin }) {
    const id = Number(b.id);
    if (!this.one("SELECT 1 FROM friend WHERE a=? AND b=? AND ok=0", id, me.id)) no("Cette demande n'existe plus.", 404);
    if (b.yes !== true) return void this.all("DELETE FROM friend WHERE a=? AND b=?", id, me.id);
    this.all("UPDATE friend SET ok=1, at=? WHERE a=? AND b=?", Date.now(), id, me.id);
    this.ctx.waitUntil(this.notify(id, { type: "friend", title: `${me.handle} a accepté`, body: "Vous voyez maintenant vos stats et vos clips." }, origin));
    return { ok: true, friend: true };
  }
  removeFriend(me, { b }) {
    const id = Number(b.id);
    this.all("DELETE FROM friend WHERE (a=? AND b=?) OR (a=? AND b=?)", me.id, id, id, me.id);
    this.all("DELETE FROM invite WHERE (uid=? AND plan IN (SELECT id FROM plan WHERE uid=?)) OR (uid=? AND plan IN (SELECT id FROM plan WHERE uid=?))", id, me.id, me.id, id);
  }
  mustFriend(me, id) { if (!this.friends(me.id).includes(id)) no("Vous n'êtes pas amis.", 403); return id; }

  // N'est appelé que lorsque la discussion est affichée : lire vaut accusé de lecture.
  chat(me, { q }) {
    const id = this.mustFriend(me, Number(q.get("u"))), since = Number(q.get("since")) || 0;
    this.reading.set(`${me.id}:${id}`, Date.now());
    const list = this.all("SELECT * FROM (SELECT * FROM msg WHERE ((a=? AND b=?) OR (a=? AND b=?)) AND id>? ORDER BY id DESC LIMIT 200) ORDER BY id", me.id, id, id, me.id, since);
    if (list.length) this.all("INSERT OR REPLACE INTO seen VALUES (?,?,?)", me.id, id, list.at(-1).id);
    return { list: list.map((m) => ({ id: m.id, mine: m.a === me.id, text: m.text, at: m.at })), read: this.one("SELECT id FROM seen WHERE uid=? AND other=?", id, me.id)?.id || 0 };
  }
  sendMsg(me, { b, origin }) {
    const id = this.mustFriend(me, Number(b.u)), text = str(b.text, 1000);
    if (!text) no("Écris un message.");
    if (this.one("SELECT COUNT(*) c FROM msg WHERE a=? AND at>?", me.id, Date.now() - MIN).c >= 40) no("Doucement, attends quelques secondes.", 429);
    this.all("INSERT INTO msg (a, b, text, at) VALUES (?,?,?,?)", me.id, id, text, Date.now());
    this.all("DELETE FROM msg WHERE ((a=? AND b=?) OR (a=? AND b=?)) AND id NOT IN (SELECT id FROM msg WHERE (a=? AND b=?) OR (a=? AND b=?) ORDER BY id DESC LIMIT 500)", me.id, id, id, me.id, me.id, id, id, me.id);
    if (Date.now() - (this.reading.get(`${id}:${me.id}`) || 0) > 9000) this.ctx.waitUntil(this.notify(id, { type: "msg", from: me.id, title: me.handle, body: text.slice(0, 300) }, origin, DAY / 1000));
  }

  // ---------- sessions ----------
  async addPlan(me, { b, origin }) {
    const at = Number(b.at), now = Date.now(), fr = this.friends(me.id);
    const to = [...new Set((Array.isArray(b.to) ? b.to : []).map(Number))].filter((i) => fr.includes(i)).slice(0, 9);
    if (!Number.isFinite(at) || at < now - MIN) no("Choisis une heure à venir.");
    if (at > now + 366 * DAY) no("Choisis une date dans l'année.");
    if (this.one("SELECT COUNT(*) c FROM plan WHERE uid=? AND at>?", me.id, now).c >= 50) no("Tu as déjà 50 sessions prévues. Annules-en une d'abord.");
    const id = rnd(), note = str(b.note, 80);
    this.all("INSERT INTO plan VALUES (?,?,?,?,?,?)", id, me.id, at, note, at - now < REMIND ? 1 : 0, origin);
    for (const u of to) this.all("INSERT INTO invite (plan, uid) VALUES (?,?)", id, u);
    await this.schedule();
    this.ctx.waitUntil(Promise.all(to.map((u) => this.notify(u, { type: "plan", name: me.handle, at, note }, origin, DAY / 1000))));
    return { id };
  }
  answerPlan(me, { b }) {
    const p = this.one("SELECT * FROM plan WHERE id=?", str(b.id, 60)), a = ["yes", "maybe", "no"].includes(b.answer) ? b.answer : no("Réponse invalide.");
    if (!p || !this.one("SELECT 1 FROM invite WHERE plan=? AND uid=?", p.id, me.id)) no("Cette session n'existe plus.", 404);
    this.all("UPDATE invite SET answer=?, reply=? WHERE plan=? AND uid=?", a, str(b.reply, 100), p.id, me.id);
    this.ctx.waitUntil(this.notify(p.uid, { type: "answer", name: me.handle, at: p.at, answer: a, note: str(b.reply, 100) }, p.origin, DAY / 1000));
  }
  async deletePlan(me, { b }) {
    const p = this.one("SELECT * FROM plan WHERE id=?", str(b.id, 60));
    if (!p) return;
    if (p.uid !== me.id) no("Seul celui qui a prévu la session peut l'annuler.", 403);
    const g = this.all("SELECT uid FROM invite WHERE plan=? AND answer IS NOT 'no'", p.id);
    this.all("DELETE FROM invite WHERE plan=?", p.id); this.all("DELETE FROM plan WHERE id=?", p.id);
    await this.schedule();
    if (p.at > Date.now()) this.ctx.waitUntil(Promise.all(g.map((x) => this.notify(x.uid, { type: "cancel", name: me.handle, at: p.at }, p.origin, DAY / 1000))));
  }

  // Un seul réveil sert aux rappels de session et à la reprise des stats
  async schedule() {
    const next = this.one("SELECT MIN(at) m FROM plan WHERE reminded=0")?.m, t = [];
    if (next) t.push(next - REMIND);
    if (this.queue.length) t.push(this.pause);
    if (t.length) await this.ctx.storage.setAlarm(Math.max(Date.now() + 500, Math.min(...t)));
    else await this.ctx.storage.deleteAlarm();
  }
  async alarm() {
    const now = Date.now();
    this.all("DELETE FROM invite WHERE plan IN (SELECT id FROM plan WHERE at<?)", now - 90 * DAY);
    this.all("DELETE FROM plan WHERE at<?", now - 90 * DAY);
    const due = this.all("SELECT * FROM plan WHERE reminded=0 AND at<=?", now + REMIND);
    for (const p of due) this.all("UPDATE plan SET reminded=1 WHERE id=?", p.id);
    for (const p of due) if (p.at > now) {
      const to = [p.uid, ...this.all("SELECT uid FROM invite WHERE plan=? AND answer IN ('yes','maybe')", p.id).map((x) => x.uid)];
      await Promise.all(to.map((u) => this.notify(u, { type: "reminder", at: p.at, note: p.note }, p.origin, 900)));
    }
    await this.pump();
    await this.schedule();
  }

  // ---------- clips ----------
  bump() { this.kv("cliprev", rnd(6)); }
  obj(id) { return this.env.CLIP.get(this.env.CLIP.idFromName(id)); }
  async dropClip(id) { await this.obj(id).wipe(); this.all("DELETE FROM clip WHERE id=?", id); this.bump(); }
  clips(me) {
    const ids = [me.id, ...this.friends(me.id)];
    this.all("UPDATE user SET clipseen=? WHERE id=?", Date.now(), me.id);
    return { rev: this.kv("cliprev"), used: this.one("SELECT COALESCE(SUM(size),0) s FROM clip WHERE uid=?", me.id).s, max: USER_MAX, limit: CLIP_MAX, part: PART,
      list: this.all(`SELECT c.id, c.uid, c.title, c.map, c.agent, c.at, c.dur, c.w, c.h, c.image, u.handle FROM clip c JOIN user u ON u.id=c.uid WHERE c.ready=1 AND c.uid IN (${ids.join()}) ORDER BY c.at DESC LIMIT 200`)
        .map((c) => ({ ...c, mine: c.uid === me.id })) };
  }
  async newClip(me, { b }) {
    // Envois abandonnés : on libère la place.
    for (const c of this.all("SELECT id FROM clip WHERE ready=0 AND at<?", Date.now() - 6 * HOUR)) await this.dropClip(c.id);
    const size = Number(b.size), num = (v, max) => Math.min(max, Math.max(0, Math.round(Number(v)) || 0));
    if (!MIMES.includes(b.mime)) no("Ce format n'est pas accepté. Utilise une vidéo MP4, MOV ou WebM.");
    if (!Number.isInteger(size) || size < 1) no("Ce fichier est vide.");
    if (size > CLIP_MAX) no("Ce clip dépasse 200 Mo. Raccourcis-le ou baisse sa qualité.", 413);
    const sum = (w, ...a) => this.one(`SELECT COALESCE(SUM(size),0) s FROM clip ${w}`, ...a).s;
    if (sum("WHERE uid=?", me.id) + size > USER_MAX) no("Tu as utilisé ton Go de clips. Supprimes-en un d'abord.", 413);
    if (sum("") + size > CLIPS_MAX) no("L'espace commun est plein. Il faut supprimer d'anciens clips.", 413);
    const id = rnd();
    this.all("INSERT INTO clip (id, uid, title, map, agent, size, mime, at, dur, w, h) VALUES (?,?,?,?,?,?,?,?,?,?,?)", id, me.id, str(b.title, 80) || "Sans titre", str(b.map, 30), str(b.agent, 30), size, b.mime, Date.now(), num(b.dur, 86400), num(b.w, 9999), num(b.h, 9999));
    return { id };
  }
  draft(me, id) { return this.one("SELECT * FROM clip WHERE id=? AND uid=? AND ready=0", str(id, 60), me.id) || no("Cet envoi n'existe plus. Recommence.", 404); }
  async putPart(me, { q, req }) {
    const c = this.draft(me, q.get("id")), n = Number(q.get("n"));
    if (!Number.isInteger(n) || n < 0 || n * PART >= c.size) no("Envoi invalide.");
    if (Number(req.headers.get("Content-Length")) > PART) no("Envoi invalide.", 413);
    const data = await req.arrayBuffer();
    if (data.byteLength !== Math.min(PART, c.size - n * PART)) no("Morceau incomplet.");
    await this.obj(c.id).put(n, data);
  }
  async doneClip(me, { b, origin }) {
    const c = this.draft(me, b.id);
    let image = null;
    try { if (b.image && String(b.image).length < 400_000) image = Uint8Array.from(atob(b.image), (x) => x.charCodeAt(0)).buffer; } catch {}
    if (!(await this.obj(c.id).finish({ size: c.size, mime: c.mime }, image))) no("L'envoi est incomplet. Recommence.");
    this.all("UPDATE clip SET ready=1, image=?, at=? WHERE id=?", image ? 1 : 0, Date.now(), c.id);
    this.bump();
    this.ctx.waitUntil(Promise.all(this.friends(me.id).map((u) => this.notify(u, { type: "clip", title: `${me.handle} a mis un clip`, body: c.title }, origin, DAY / 1000))));
  }
  async deleteClip(me, { b }) {
    const c = this.one("SELECT id, uid FROM clip WHERE id=?", str(b.id, 60));
    if (c && c.uid !== me.id) no("Ce clip n'est pas à toi.", 403);
    if (c) await this.dropClip(c.id);
  }

  // ---------- notifications ----------
  setSubs(id, l) { this.all("UPDATE user SET subs=? WHERE id=?", JSON.stringify(l), id); }
  subscribe(me, { b }) {
    const s = b.sub, end = str(s?.endpoint, 1000);
    if (!/^https:\/\//.test(end) || !s?.keys?.p256dh || !s?.keys?.auth) no("Abonnement invalide.");
    for (const u of this.all("SELECT id, subs FROM user WHERE instr(subs, ?)>0", end)) this.setSubs(u.id, JSON.parse(u.subs).filter((x) => x.endpoint !== end));
    const mine = JSON.parse(this.one("SELECT subs FROM user WHERE id=?", me.id).subs);
    this.setSubs(me.id, [...mine, { endpoint: end, keys: { p256dh: str(s.keys.p256dh, 200), auth: str(s.keys.auth, 100) } }].slice(-5));
  }
  async notify(id, payload, origin, ttl = 3600) {
    const subs = JSON.parse(this.one("SELECT subs FROM user WHERE id=?", id)?.subs || "[]");
    const res = await Promise.all(subs.map((s) => sendPush(s, payload, this.vapid, origin.startsWith("https") ? origin : "https://example.com", ttl)));
    const dead = subs.filter((_, i) => res[i] === "gone").map((s) => s.endpoint);
    if (dead.length) this.setSubs(id, JSON.parse(this.one("SELECT subs FROM user WHERE id=?", id)?.subs || "[]").filter((s) => !dead.includes(s.endpoint)));
  }

  // ---------- admin ----------
  must(me) { if (!me.admin) no("Réservé à l'admin.", 403); }
  admin(me) {
    this.must(me);
    return { hasKey: !!this.key(), envKey: !!this.env.HENRIK_KEY, code: this.kv("code"), users: this.one("SELECT COUNT(*) c FROM user").c, clips: this.one("SELECT COALESCE(SUM(size),0) s FROM clip").s, max: CLIPS_MAX };
  }
  setAdmin(me, { b }) {
    this.must(me);
    if (typeof b.code === "string") this.kv("code", str(b.code, 60));
    if (str(b.key, 200)) { this.kv("key", str(b.key, 200)); this.pause = 0; this.all("UPDATE player SET at=0, err=''"); this.ask(me.pid); }
    return this.admin(me);
  }
  // Pas d'adresse mail dans l'appli : l'admin donne un mot de passe provisoire à celui qui a oublié le sien.
  async resetPass(me, { b }) {
    this.must(me);
    const u = this.one("SELECT id, handle FROM user WHERE low=?", str(b.handle, 20).toLowerCase());
    if (!u) no("Aucun compte avec ce pseudo.", 404);
    const pass = rnd(6), salt = rnd(16);
    this.all("UPDATE user SET salt=?, hash=? WHERE id=?", salt, await pbkdf(pass, salt), u.id);
    this.all("DELETE FROM session WHERE uid=?", u.id);
    return { handle: u.handle, pass };
  }
}
