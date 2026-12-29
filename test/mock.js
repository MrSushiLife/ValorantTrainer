// Faux service de stats, avec la même forme de réponses que l'API HenrikDev
import http from "node:http";
const MAPS = ["Ascent", "Haven", "Split", "Lotus", "Bind"], AG = [["add6443a-41bd-e414-f6ad-e58d267f4e95", "Jett"], ["8e253930-4c05-31dd-1b6c-968525494517", "Omen"]];
const uid = (i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`, day = (i) => new Date(Date.now() - i * 8 * 3600e3).toISOString();
export const seen = [];
let refuse = 0; export const refuseNext = (n) => (refuse = n);
const live = (i, name, tag) => ({ metadata: { match_id: uid(i), map: { id: "m", name: MAPS[i % 5] }, started_at: day(i), is_completed: true, game_length_in_ms: 2e6, queue: { id: "competitive", name: "Competitive" }, season: { id: "s", short: "e11a6" } },
  players: [{ puuid: "P", name, tag, team_id: "Red", agent: { id: AG[i % 2][0], name: AG[i % 2][1] }, tier: { id: 15 }, stats: { score: 5000, kills: 20, deaths: 14, assists: 5, headshots: 20, bodyshots: 55, legshots: 5, damage: { dealt: 3500, received: 2900 } } }],
  teams: [{ team_id: "Red", won: i % 3 > 0, rounds: i % 3 ? { won: 13, lost: 8 } : { won: 7, lost: 13 } }] });
export const mock = http.createServer((q, r) => {
  const u = new URL(q.url, "http://x"), p = u.pathname.split("/").map(decodeURIComponent); seen.push(q.url);
  const send = (s, d, h = {}) => { r.writeHead(s, { "Content-Type": "application/json", "X-RateLimit-Remaining": "25", ...h }); r.end(JSON.stringify({ status: s, data: d })); };
  if (refuse > 0) { refuse--; return send(429, null, { "Retry-After": "1" }); }
  if (q.headers.authorization !== "HDEV-ok") return send(401, null);
  if (p.at(-2) === "Inconnu") return send(404, null);
  const [name, tag] = p.slice(-2);
  if (p[3] === "mmr") return send(200, { account: { puuid: "P" }, current: { tier: { id: 15, name: "Platinum 1" }, rr: 42, elo: 1242, last_change: 18 }, peak: { tier: { id: 18, name: "Diamond 1" }, season: { short: "e10a3" } }, seasonal: [{ season: { short: "e11a6" }, games: 30, wins: 16, end_tier: { id: 15, name: "Platinum 1" } }] });
  if (p[3] === "mmr-history") return send(200, { history: Array.from({ length: 10 }, (_, i) => ({ match_id: uid(i), tier: { id: 15 }, rr: 42 - i, last_change: 18, elo: 1242 - i * 4, date: day(i), map: { name: MAPS[i % 5] } })) });
  if (p[3] === "matches") { const s = Number(u.searchParams.get("start")) || 0; return send(200, Array.from({ length: s < 30 ? 10 : 3 }, (_, i) => live(s + i, name, tag))); }
  if (p[3] === "stored-matches") return send(200, Array.from({ length: 40 }, (_, i) => ({ meta: { id: uid(i + 25), map: { name: MAPS[i % 5] }, mode: "Competitive", started_at: day(i + 25), season: { short: "e11a5" } }, stats: { team: "Blue", character: { id: AG[1][0], name: "Omen" }, tier: 14, score: 4200, kills: 15, deaths: 15, assists: 7, shots: { head: 14, body: 50, leg: 3 }, damage: { made: 2800, received: 2700 } }, teams: { red: 9, blue: 13 } })));
  if (p[3] === "account") return send(200, { account_level: 214, card: "c" });
  send(404, null);
});
if (process.argv[1]?.endsWith("mock.js")) mock.listen(9797, () => console.log("faux service prêt sur 9797"));
