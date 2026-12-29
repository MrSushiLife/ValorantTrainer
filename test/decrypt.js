// Déchiffrement côté « téléphone », écrit avec node:crypto pour vérifier src/push.js indépendamment.
import { hkdfSync, createDecipheriv } from "node:crypto";
export function decrypt(buf, ecdh, auth) {
  const salt = buf.subarray(0, 16), len = buf[20], as = buf.subarray(21, 21 + len), ct = buf.subarray(21 + len);
  const h = (ikm, s, info, n) => Buffer.from(hkdfSync("sha256", ikm, s, info, n));
  const ikm = h(ecdh.computeSecret(as), auth, Buffer.concat([Buffer.from("WebPush: info\0"), ecdh.getPublicKey(), as]), 32);
  const d = createDecipheriv("aes-128-gcm", h(ikm, salt, "Content-Encoding: aes128gcm\0", 16), h(ikm, salt, "Content-Encoding: nonce\0", 12));
  d.setAuthTag(ct.subarray(-16));
  const p = Buffer.concat([d.update(ct.subarray(0, -16)), d.final()]);
  return p.subarray(0, p.lastIndexOf(2)).toString();
}
