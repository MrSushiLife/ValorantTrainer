// Notifications Web Push : chiffrement RFC 8291 (aes128gcm) + signature VAPID, sans dépendance.
const te = new TextEncoder();
const EC = { name: "ECDH", namedCurve: "P-256" };
const SIG = { name: "ECDSA", namedCurve: "P-256" };

export const b64u = (buf) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const unb64u = (s) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const cat = (...a) => {
  const out = new Uint8Array(a.reduce((n, x) => n + x.length, 0));
  let i = 0;
  for (const x of a) { out.set(x, i); i += x.length; }
  return out;
};
async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, len * 8));
}

export async function newVapid() {
  const p = await crypto.subtle.generateKey(SIG, true, ["sign", "verify"]);
  return {
    pub: b64u(await crypto.subtle.exportKey("raw", p.publicKey)),
    jwk: await crypto.subtle.exportKey("jwk", p.privateKey),
  };
}

export async function encrypt(text, keys) {
  const uaPub = unb64u(keys.p256dh);
  const as = await crypto.subtle.generateKey(EC, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", as.publicKey));
  const ua = await crypto.subtle.importKey("raw", uaPub, EC, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: ua }, as.privateKey, 256));
  const ikm = await hkdf(unb64u(keys.auth), shared, cat(te.encode("WebPush: info\0"), uaPub, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const body = await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, cat(te.encode(text), new Uint8Array([2])));
  return cat(salt, new Uint8Array([0, 0, 16, 0, asPub.length]), asPub, new Uint8Array(body));
}

export async function vapidHeader(endpoint, vapid, subject) {
  const part = (o) => b64u(te.encode(JSON.stringify(o)));
  const data = part({ typ: "JWT", alg: "ES256" }) + "." +
    part({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject });
  const key = await crypto.subtle.importKey("jwk", vapid.jwk, SIG, false, ["sign"]);
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, te.encode(data));
  return `vapid t=${data}.${b64u(sig)}, k=${vapid.pub}`;
}

// "ok" | "gone" (abonnement mort, à supprimer) | "fail"
export async function sendPush(sub, payload, vapid, subject, ttl = 3600) {
  try {
    const r = await fetch(sub.endpoint, {
      method: "POST",
      headers: {
        Authorization: await vapidHeader(sub.endpoint, vapid, subject),
        "Content-Encoding": "aes128gcm",
        "Content-Type": "application/octet-stream",
        TTL: String(ttl),
        Urgency: "high",
      },
      body: await encrypt(JSON.stringify(payload), sub.keys),
    });
    if (r.ok) return "ok";
    if (r.status === 404 || r.status === 410) return "gone";
    console.log("push", r.status, (await r.text()).slice(0, 200));
    return "fail";
  } catch (e) {
    console.log("push", String(e));
    return "fail";
  }
}
