import { DurableObject } from "cloudflare:workers";

export const PART = 1_500_000; // taille d'un morceau envoyé par l'appli
export const MIMES = ["video/mp4", "video/webm", "video/quicktime"];

// "bytes=a-b" vers [début, fin inclus] ; null si absent, false si impossible.
export function parseRange(h, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(h || "");
  if (!m || (!m[1] && !m[2])) return null;
  const from = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const to = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  return from > to || from >= size ? false : [from, to];
}

// Un objet par clip : les morceaux de la vidéo et sa miniature.
export class Clip extends DurableObject {
  put(n, data) {
    const sql = this.ctx.storage.sql;
    sql.exec("CREATE TABLE IF NOT EXISTS part (n INTEGER PRIMARY KEY, data BLOB)");
    sql.exec("INSERT OR REPLACE INTO part VALUES (?, ?)", n, data);
  }

  async finish(meta, poster) {
    const want = Math.ceil(meta.size / PART);
    let got = 0;
    try { got = this.ctx.storage.sql.exec("SELECT COUNT(*) AS c FROM part").one().c; } catch {}
    if (got !== want) return false;
    if (poster) await this.ctx.storage.put("poster", poster);
    await this.ctx.storage.put("meta", { size: meta.size, mime: meta.mime });
    return true;
  }

  wipe() { return this.ctx.storage.deleteAll(); }

  async fetch(req) {
    const none = () => new Response("Clip introuvable.", { status: 404 });
    const safe = { "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=86400" };
    const meta = await this.ctx.storage.get("meta");
    if (!meta) return none();
    if (new URL(req.url).pathname.endsWith("/image")) {
      const p = await this.ctx.storage.get("poster");
      return p ? new Response(p, { headers: { ...safe, "Content-Type": "image/jpeg" } }) : none();
    }
    const range = parseRange(req.headers.get("Range"), meta.size);
    if (range === false) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${meta.size}` } });
    const [from, to] = range || [0, meta.size - 1];
    const sql = this.ctx.storage.sql;
    let pos = from;
    const src = new ReadableStream({
      pull(c) {
        const n = Math.floor(pos / PART), row = sql.exec("SELECT data FROM part WHERE n = ?", n).toArray()[0];
        if (!row) return c.error(new Error("clip supprimé"));
        const end = Math.min(to + 1, (n + 1) * PART);
        c.enqueue(new Uint8Array(row.data, pos - n * PART, end - pos));
        pos = end;
        if (pos > to) c.close();
      },
    }, { highWaterMark: 0 });
    const { readable, writable } = new FixedLengthStream(to - from + 1);
    src.pipeTo(writable).catch(() => {}); // le lecteur coupe souvent en route
    return new Response(readable, {
      status: range ? 206 : 200,
      headers: { ...safe, "Content-Type": meta.mime, "Accept-Ranges": "bytes", ...(range && { "Content-Range": `bytes ${from}-${to}/${meta.size}` }) },
    });
  }
}
