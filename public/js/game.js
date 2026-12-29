// Images et noms officiels du jeu, chargés depuis valorant-api.com
import { store, esc } from "./ui.js";
const API = "https://valorant-api.com/v1/";
const G = { agents: {}, maps: {}, tiers: {}, ready: false };
const low = (s) => String(s || "").toLowerCase();
const RED = "#dc143c";

function use(d) {
  G.agents = Object.fromEntries(d.agents.map((a) => [low(a.name), a]));
  G.maps = Object.fromEntries(d.maps.map((m) => [low(m.name), m]));
  G.tiers = d.tiers; G.ready = true;
}
const get = async (p) => { const r = await fetch(API + p); if (!r.ok) throw new Error(p); return (await r.json()).data; };

export async function loadGame() {
  const old = store.get("game");
  if (old?.v === 2) { use(old); if (Date.now() - old.at < 864e5) return; }
  try {
    const [agents, maps, tiers] = await Promise.all([get("agents?isPlayableCharacter=true&language=fr-FR"), get("maps"), get("competitivetiers")]);
    const d = { v: 2, at: Date.now(),
      agents: agents.map((a) => ({ name: a.displayName, role: a.role?.displayName || "", icon: a.displayIcon, full: a.fullPortrait || a.bustPortrait, col: (a.backgroundGradientColors || []).map((c) => `#${c.slice(0, 6)}`) })),
      maps: maps.filter((m) => m.splash).map((m) => ({ name: m.displayName, splash: m.splash, list: m.listViewIcon, comp: !!m.tacticalDescription })),
      tiers: Object.fromEntries((tiers.at(-1)?.tiers || []).filter((t) => t.largeIcon).map((t) => [t.tier, { icon: t.largeIcon, color: `#${(t.color || "ffffff").slice(0, 6)}` }])) };
    use(d); store.set("game", d);
  } catch (e) { console.warn("Images du jeu indisponibles", e); }
}
export const agent = (n) => G.agents[low(n)] || { name: n || "?", role: "", icon: "", full: "", col: [RED] };
export const map = (n) => G.maps[low(n)] || { name: n || "?", splash: "", list: "" };
export const agentNames = () => Object.values(G.agents).map((a) => a.name).sort();
export const mapNames = () => Object.values(G.maps).filter((m) => m.comp).map((m) => m.name).sort();

const img = (src, cls, alt, extra = "") => (src ? `<img class="${cls}" src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" ${extra}>` : `<span class="${cls} noimg" role="img" aria-label="${esc(alt)}">${esc(String(alt || "?").slice(0, 2))}</span>`);
export const agentIcon = (n, cls = "") => img(agent(n).icon, `ag ${cls}`, n);
export const portrait = (n, cls = "") => (agent(n).full ? img(agent(n).full, `full ${cls}`, "") : "");
export const rankIcon = (tier, name = "", cls = "") => img(G.tiers[tier]?.icon || G.tiers[0]?.icon, `rk ${cls}`, name || "Rang");
export const mapBg = (n, wide) => { const m = map(n), s = wide ? m.splash : m.list || m.splash; return s ? `background-image:url('${esc(s)}')` : ""; };
