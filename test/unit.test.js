import test from "node:test";
import assert from "node:assert/strict";
import { parseRiotId, rankFr, readMatch, readStored } from "../src/riot.js";
import { encrypt, newVapid, vapidHeader } from "../src/push.js";
import { decrypt } from "./decrypt.js";
import { createECDH, randomBytes } from "node:crypto";

test("Riot ID : texte et liens tracker", () => {
  assert.deepEqual(parseRiotId("Mon Pseudo#EUW"), { name: "Mon Pseudo", tag: "EUW" });
  assert.deepEqual(parseRiotId("https://tracker.gg/valorant/profile/riot/Sushiii%231015/overview?platform=pc"), { name: "Sushiii", tag: "1015" });
  for (const x of ["sans tag", "a/../b#1", "https://tracker.gg/valorant/profile/riot/%E0%A4%A/x"]) assert.equal(parseRiotId(x), null);
  assert.equal(rankFr("Gold 3"), "Or 3");
});
test("parties : victoire, égalité, deathmatch sans résultat", () => {
  const s = (team, red, blue, mode) => readStored({ meta: { id: "1", mode, started_at: "2026-12-01T10:00:00Z" }, stats: { team }, teams: { red, blue } }).win;
  assert.equal(s("Blue", 9, 13, "Competitive"), 1); assert.equal(s("Red", 9, 13, "Competitive"), 0); assert.equal(s("Red", 14, 14, "Competitive"), 0.5);
  assert.equal(s("Red", 40, 20, "Deathmatch"), null); assert.equal(s("Red", 100, 80, "Team Deathmatch"), 1);
  assert.equal(readMatch({ metadata: { match_id: "1" }, players: [] }, "P"), null);
});
test("push : le téléphone déchiffre bien", async () => {
  const e = createECDH("prime256v1"); e.generateKeys(); const auth = randomBytes(16);
  assert.equal(decrypt(Buffer.from(await encrypt("salut é", { p256dh: e.getPublicKey("base64url"), auth: auth.toString("base64url") })), e, auth), "salut é");
  assert.match(await vapidHeader("https://push.example/x", await newVapid(), "https://a.b"), /^vapid t=/);
});
