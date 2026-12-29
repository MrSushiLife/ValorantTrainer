// Animations d'ouverture. Chaque agent a sa façon de faire sortir le nom.
import { $, esc, calm } from "./ui.js";

export const INTROS = {
  jett: ["Jett", "Dash", "#bfe9f5", "#17607a"], omen: ["Omen", "Pas de l'ombre", "#6d6bd0", "#201d52"], chamber: ["Chamber", "Rendez-vous", "#f1c97a", "#3d2b14"], yoru: ["Yoru", "Faille", "#3f6bff", "#0f1b5c"],
  reyna: ["Reyna", "Renvoi", "#c05bff", "#3d0f5e"], raze: ["Raze", "Grosse explosion", "#ff9a2e", "#0f5a4a"], neon: ["Neon", "Glissade", "#7ff0ff", "#101a6b"], phoenix: ["Phoenix", "Rideau de feu", "#ff7a2b", "#5a1200"],
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);
const OUT = "cubic-bezier(.16,1,.3,1)", IN = "cubic-bezier(.7,0,.84,0)", SNAP = "cubic-bezier(.9,0,.1,1)";

function particles(cv) {
  const x = cv.getContext("2d"), P = [], dpr = Math.min(2, devicePixelRatio || 1);
  const W = innerWidth, H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; x.scale(dpr, dpr);
  let on = true, last = performance.now(), hook = null;
  (function loop(t) {
    if (!on) return;
    const dt = Math.min(0.04, Math.max(0, (t - last) / 1000 || 0)); last = t;
    x.clearRect(0, 0, W, H); x.globalAlpha = 1; hook?.(x, t, W, H);
    for (let i = P.length; i--; ) {
      const p = P[i]; p.t += dt;
      if (p.t < 0) continue;
      if (p.t > p.life) { P.splice(i, 1); continue; }
      p.vy += (p.g || 0) * dt; p.vx *= 1 - (p.drag || 0) * dt; p.vy *= 1 - (p.drag || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const q = p.t / p.life, r = p.r * (1 + (p.grow || 0) * q);
      x.globalAlpha = (p.a ?? 1) * (q < 0.15 ? q / 0.15 : 1 - (q - 0.15) / 0.85); x.fillStyle = x.strokeStyle = p.c;
      if (p.kind === "line") { x.lineWidth = p.r; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - p.vx * p.len, p.y - p.vy * p.len); x.stroke(); }
      else if (p.kind === "shard") { x.save(); x.translate(p.x, p.y); x.rotate(p.t * p.spin); x.beginPath(); x.moveTo(-r, r * 0.6); x.lineTo(0, -r); x.lineTo(r, r * 0.5); x.fill(); x.restore(); }
      else if (p.kind === "puff") { const g = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); g.addColorStop(0, p.c); g.addColorStop(1, p.c + "00"); x.fillStyle = g; x.beginPath(); x.arc(p.x, p.y, r, 0, 7); x.fill(); }
      else { x.beginPath(); x.arc(p.x, p.y, r, 0, 7); x.fill(); }
    }
    requestAnimationFrame(loop);
  })(last);
  return { W, H, add: (n, f) => { for (let i = 0; i < n; i++) P.push({ t: 0, life: 1, vx: 0, vy: 0, r: 3, c: "#fff", ...f(i) }); }, hook: (f) => (hook = f), stop: () => (on = false) };
}
const bolt = (x, x1, y1, x2, y2, amp) => { x.beginPath(); x.moveTo(x1, y1); const n = 14; for (let i = 1; i < n; i++) x.lineTo(x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n + rand(-amp, amp)); x.lineTo(x2, y2); x.stroke(); };

const A = {
  async jett({ go, name, box, fx, H, W, ghosts }) {
    const wind = (n, y0, y1) => fx.add(n, () => ({ kind: "line", x: rand(-W * 0.4, W * 0.7), y: rand(y0, y1), vx: rand(2200, 4200), r: rand(1, 3.5), len: 0.07, life: rand(0.25, 0.55), c: "#e9fbff", a: 0.8 }));
    wind(26, H * 0.3, H * 0.7);
    await go(name, [{ transform: "translateX(-120vw) skewX(-28deg)", opacity: 1 }, { transform: "translateX(3vw) skewX(9deg)", offset: 0.75 }, { transform: "none", opacity: 1 }], 520, OUT);
    await go(name, [{ transform: "none" }, { transform: "translateY(-34px) scale(1.03)" }], 420, OUT); await wait(180);
    wind(70, 0, H); ghosts(name, 5, (i) => [{ transform: "translateY(-34px)", opacity: 0.5 - i * 0.08 }, { transform: "translate(125vw,-34px) skewX(-34deg)", opacity: 0 }], 460, 45);
    await go(name, [{ transform: "translateY(-34px) scale(1.03)" }, { transform: "translate(-3vw,-34px) skewX(12deg)", offset: 0.25 }, { transform: "translate(130vw,-34px) skewX(-34deg)" }], 430, IN);
    await go(box, [{ clipPath: "polygon(0 0,140% 0,100% 100%,-40% 100%)" }, { clipPath: "polygon(140% 0,140% 0,100% 100%,100% 100%)" }], 420, OUT);
  },
  async omen({ go, name, box, fx, W, H }) {
    const smoke = (x, y, n = 34) => fx.add(n, () => ({ kind: "puff", x: x + rand(-W * 0.2, W * 0.2), y: y + rand(-60, 60), vx: rand(-60, 60), vy: rand(-90, 10), r: rand(50, 130), grow: 0.8, life: rand(0.6, 1.3), c: Math.random() < 0.7 ? "#17143a" : "#4b48b5", a: 0.75 }));
    const gone = { opacity: 0, filter: "blur(26px)", transform: "scale(.7,1.5)" }, here = (t) => ({ opacity: 1, filter: "blur(0)", transform: t });
    smoke(W / 2, H / 2); await go(name, [gone, here("none")], 620, OUT); await wait(260);
    smoke(W / 2, H / 2, 24); await go(name, [here("none"), gone], 300, IN);
    const t = `translate(${W > 700 ? "17vw" : "0"},-24vh) scale(.8)`; smoke(W * (W > 700 ? 0.67 : 0.5), H * 0.27);
    await go(name, [{ ...gone, transform: t + " scale(.7,1.5)" }, here(t)], 420, OUT); await wait(220);
    fx.add(60, () => ({ kind: "puff", x: rand(0, W), y: rand(0, H), vx: rand(-80, 80), vy: rand(-80, 80), r: rand(150, 330), grow: 0.5, life: 0.95, c: "#17143a", a: 0.9 }));
    go(name, [here(t), { ...gone, transform: t }], 260, IN); await wait(240);
    await go(box, [{ opacity: 1, filter: "blur(0)" }, { opacity: 0, filter: "blur(18px)" }], 520, "ease-in");
  },
  async chamber({ go, name, box, fx, W, H }) {
    const gold = "#f1c97a", far = W > 700 ? 0.22 : 0, a = [W * (0.5 - far), H * 0.62], b = [W * (0.5 + far), H * 0.36]; let k = 0;
    const t0 = performance.now();
    fx.hook((x, t) => {
      const q = Math.min(1, (t - t0) / 500); x.strokeStyle = gold; x.fillStyle = gold;
      for (const [i, [cx, cy]] of [a, b].entries()) for (const r of [0.2, 0.17]) {
        x.lineWidth = r === 0.2 ? 3 : 1; x.globalAlpha = 0.9; x.beginPath(); x.ellipse(cx, cy + 60, Math.min(W, 1300) * r, 34 * (r / 0.2), 0, t / 700 + i, t / 700 + i + 6.1 * q); x.stroke();
      }
      if (k) { x.globalAlpha = k; x.fillRect(a[0] - W * 0.17, 0, W * 0.34, H * k); x.fillRect(b[0] - W * 0.17, H * (1 - k), W * 0.34, H); k = Math.max(0, k - 0.06); }
    });
    const at = ([x, y], s = "") => `translate(${x - W / 2}px,${y - H / 2}px) scale(.72) ${s}`;
    await go(name, [{ transform: at(a, "scaleX(0)"), opacity: 0 }, { transform: at(a), opacity: 1 }], 520, OUT); await wait(330);
    await go(name, [{ transform: at(a) }, { transform: at(a, "scale(.02,3)") }], 170, IN); k = 1;
    fx.add(40, () => ({ kind: "shard", x: b[0] + rand(-150, 150), y: b[1] + rand(-40, 40), vx: rand(-320, 320), vy: rand(-380, 60), g: 500, r: rand(3, 9), spin: rand(-9, 9), life: rand(0.5, 1), c: gold }));
    await go(name, [{ transform: at(b, "scale(.02,3)") }, { transform: at(b) }], 420, OUT); await wait(420);
    await go(box, [{ clipPath: "inset(0 0 0 0)" }, { clipPath: "inset(49.8% 0 49.8% 0)", offset: 0.7 }, { clipPath: "inset(49.8% 50% 49.8% 50%)" }], 560, SNAP);
  },
  async yoru({ go, name, box, fx, slices, W, H }) {
    const t0 = performance.now();
    fx.hook((x, t) => { const q = Math.min(1, (t - t0) / 350); for (const [c, w] of [["#3f6bff", 9], ["#dfe7ff", 2.5]]) { x.globalAlpha = 0.9; x.strokeStyle = c; x.lineWidth = w; bolt(x, W * 0.5 - W * 0.42 * q, H * 0.5 + H * 0.2 * q, W * 0.5 + W * 0.42 * q, H * 0.5 - H * 0.2 * q, 9); } });
    await wait(300);
    const s = slices(name, 7);
    await Promise.all(s.map((el, i) => go(el, [{ transform: `translateX(${i % 2 ? 60 : -60}vw)`, opacity: 0 }, { transform: `translateX(${i % 2 ? -14 : 14}px)`, opacity: 1, offset: 0.7 }, { transform: "none", opacity: 1 }], 520, OUT, i * 22)));
    await wait(200);
    for (let n = 0; n < 3; n++) { s.forEach((el) => (el.style.translate = `${rand(-26, 26)}px 0`)); await wait(45); s.forEach((el) => (el.style.translate = "0 0")); await wait(60); }
    await wait(160); fx.hook(null);
    s.forEach((el, i) => go(el, [{ transform: "none" }, { transform: `translateX(${i % 2 ? -110 : 110}vw)` }], 420, IN, i * 14));
    await wait(230);
    const c = box.cloneNode(); c.style.clipPath = "polygon(0 0,100% 0,100% 30%,0 70%)"; box.before(c); box.style.clipPath = "polygon(0 70%,100% 30%,100% 100%,0 100%)";
    go(c, [{ transform: "none" }, { transform: "translate(-12%,-105%)" }], 560, SNAP); await go(box, [{ transform: "none" }, { transform: "translate(12%,105%)" }], 560, SNAP); c.remove();
  },
  async reyna({ go, name, box, fx, W, H }) {
    fx.add(46, () => { const a = rand(0, 6.3), d = rand(260, 620), l = rand(0.45, 0.8); return { kind: "puff", x: W / 2 + Math.cos(a) * d, y: H / 2 + Math.sin(a) * d, vx: (-Math.cos(a) * d) / l, vy: (-Math.sin(a) * d) / l, r: rand(10, 30), life: l, c: Math.random() < 0.5 ? "#c05bff" : "#ff5bd8" }; });
    await wait(330);
    await go(name, [{ opacity: 0, letterSpacing: ".5em", filter: "blur(12px)", color: "#c05bff" }, { opacity: 1, letterSpacing: "0", filter: "blur(0)", color: "#ffffff" }], 620, OUT); await wait(260);
    await go(name, [{ opacity: 1, filter: "blur(0) hue-rotate(0)" }, { opacity: 0.22, filter: "blur(2px)", color: "#d79bff", transform: "translateY(-10px)" }], 260, "ease-out");
    fx.add(80, () => ({ kind: "puff", x: W / 2 + rand(-W * 0.3, W * 0.3), y: H / 2 + rand(-50, 50), vx: rand(-420, 420), vy: rand(-320, 320), drag: 1.5, r: rand(12, 60), life: rand(0.4, 0.9), c: "#a53bff", a: 0.8 }));
    go(name, [{ opacity: 0.22, transform: "translateY(-10px)" }, { opacity: 0, transform: "translateY(-60px) scale(1.25)" }], 320, "ease-in"); await wait(160);
    await go(box, [{ clipPath: "circle(120% at 50% 50%)" }, { clipPath: "circle(0% at 50% 50%)" }], 620, "cubic-bezier(.6,0,.3,1)");
  },
  async raze({ go, name, box, fx, letters, W, H }) {
    const s = letters(name);
    await Promise.all(s.map((el, i) => go(el, [{ transform: "translateY(-90vh) rotate(-30deg)" }, { transform: "none", offset: 0.6 }, { transform: "translateY(-26px) rotate(5deg)", offset: 0.78 }, { transform: "none" }], 640, "ease-in", i * 38)));
    fx.hook((x, t) => { const r = 26 + 9 * Math.sin(t / 45); x.globalAlpha = 0.95; x.fillStyle = "#ff9a2e"; x.beginPath(); x.arc(W / 2, H * 0.5 + 110, r, 0, 7); x.fill(); x.fillStyle = "#ffffff"; x.beginPath(); x.arc(W / 2, H * 0.5 + 110, r * 0.45, 0, 7); x.fill(); });
    await wait(430); fx.hook(null);
    const cx = W / 2, cy = H * 0.5 + 90, boom = () => { const a = rand(0, 6.3), v = rand(200, 1300); return { x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 2 }; };
    fx.add(60, () => ({ ...boom(), kind: "puff", r: rand(60, 190), grow: 1.2, life: rand(0.5, 1), c: ["#ff9a2e", "#ffd23f", "#ff5a1f", "#ffffff"][Math.floor(rand(0, 4))] }));
    fx.add(50, () => ({ ...boom(), kind: "shard", r: rand(5, 16), spin: rand(-14, 14), g: 900, life: rand(0.6, 1.1), c: ["#ffd23f", "#3fd6a0", "#ffffff"][Math.floor(rand(0, 3))] }));
    go(box, Array.from({ length: 9 }, (_, i) => ({ transform: `translate(${rand(-18, 18) * (1 - i / 9)}px,${rand(-18, 18) * (1 - i / 9)}px)` })), 420, "linear");
    s.forEach((el, i) => go(el, [{ transform: "none" }, { transform: `translate(${(i - s.length / 2) * rand(90, 190)}px,${rand(-130, -60)}vh) rotate(${rand(-540, 540)}deg)` }], 850, OUT));
    await wait(330); await go(box, [{ clipPath: "circle(130% at 50% 60%)", opacity: 1 }, { clipPath: "circle(130% at 50% 60%)", opacity: 0 }], 420, "ease-out");
  },
  async neon({ go, name, box, fx, W, H, ghosts }) {
    let gap = 0.5; const t0 = performance.now();
    fx.hook((x, t) => { const q = Math.min(1, (t - t0) / 420), h = Math.min(130, W * 0.16) * gap * 2; for (const y of [H / 2 - h, H / 2 + h]) for (const [c, w] of [["#2a6cff", 10], ["#7ff0ff", 4], ["#fff", 1.5]]) { x.globalAlpha = w === 10 ? 0.45 : 1; x.strokeStyle = c; x.lineWidth = w; bolt(x, 0, y, W * q, y, 13); } });
    await wait(300);
    ghosts(name, 4, (i) => [{ transform: "translateX(-110vw) skewX(-30deg)", opacity: 0.5 }, { transform: "none", opacity: 0 }], 620, 60);
    await go(name, [{ transform: "translateX(-110vw) skewX(-30deg)" }, { transform: "translateX(2vw) skewX(14deg)", offset: 0.7 }, { transform: "none" }], 620, OUT);
    for (let i = 0; i < 4; i++) { name.style.textShadow = `0 0 ${rand(10, 50)}px #7ff0ff`; name.style.opacity = i % 2 ? 1 : 0.6; await wait(55); }
    await wait(200);
    fx.add(50, () => ({ kind: "line", x: rand(0, W), y: H / 2 + rand(-90, 90), vx: rand(1500, 3200), vy: rand(-40, 40), r: 2, len: 0.05, life: rand(0.2, 0.5), c: "#7ff0ff" }));
    await go(name, [{ transform: "none" }, { transform: "translateX(120vw) skewX(-40deg)" }], 380, IN);
    const c = box.cloneNode(); c.style.clipPath = "inset(0 0 50% 0)"; box.before(c); box.style.clipPath = "inset(50% 0 0 0)"; fx.hook(null);
    go(c, [{ transform: "none" }, { transform: "translateY(-60%)" }], 460, SNAP); await go(box, [{ transform: "none" }, { transform: "translateY(60%)" }], 460, SNAP); c.remove();
  },
  async phoenix({ go, name, box, fx, W, H }) {
    let y = H + 60, on = true;
    fx.hook((x, t) => { if (!on) return; for (const [c, o, a] of [["#ff3d14", 0, 1], ["#ff8a1f", 34, 1], ["#ffd76a", 66, 0.9]]) { x.globalAlpha = a; x.fillStyle = c; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= 40; i++) x.lineTo((W * i) / 40, y + o + Math.sin(i * 1.7 + t / 90) * 18 + Math.sin(i * 0.6 - t / 130) * 26); x.lineTo(W, H); x.fill(); } });
    const rise = (to, ms) => new Promise((r) => { const f = y, s = performance.now(); (function k(t) { const q = Math.max(0, Math.min(1, (t - s) / ms)); y = f + (to - f) * (1 - (1 - q) ** 3); q < 1 ? requestAnimationFrame(k) : r(); })(s); });
    const ember = (n) => fx.add(n, () => ({ x: rand(0, W), y: H, vx: rand(-40, 40), vy: rand(-700, -250), r: rand(1.5, 4.5), life: rand(0.6, 1.5), c: Math.random() < 0.5 ? "#ffd76a" : "#ff8a1f" }));
    ember(70); const up = rise(H * 0.62, 700);
    await go(name, [{ clipPath: "inset(110% -5% -10% -5%)", color: "#ffd76a", transform: "translateY(40px)" }, { clipPath: "inset(-10% -5% -10% -5%)", color: "#ffffff", transform: "none" }], 820, OUT); await up;
    ember(60); await wait(380);
    go(name, [{ transform: "none", opacity: 1 }, { transform: "translateY(-60px)", opacity: 0, color: "#ffd76a" }], 360, IN); await rise(-90, 480); await wait(60);
    box.style.background = "transparent"; for (const e of box.children) if (e.tagName !== "CANVAS") e.style.visibility = "hidden";
    await go(box, [{ clipPath: "inset(0 0 0 0)" }, { clipPath: "inset(0 0 100% 0)" }], 520, IN); on = false;
  },
};

let playing = null;
export async function playIntro(kind, who) {
  if (calm() || !A[kind] || playing) return;
  const box = document.createElement("div");
  box.className = "intro"; box.setAttribute("aria-hidden", "true");
  box.innerHTML = `<div class="brand"><i></i><span>ValoTrainer</span></div><canvas></canvas><div class="mid"><div class="name" style="visibility:hidden">${esc(who)}</div></div><p>Clique pour passer</p>`;
  const wrap = document.createElement("div"); wrap.className = "introwrap"; wrap.append(box); document.body.append(wrap);
  const name = $(".name", box), brand = $(".brand", box), cv = $("canvas", box);
  await Promise.race([document.fonts.ready, wait(800)]);
  // Un pseudo long doit tenir sur la largeur
  const fit = Math.min(1, (innerWidth * 0.86) / name.scrollWidth); name.style.fontSize = `calc(var(--nm) * ${fit})`;
  const fx = particles(cv);
  const go = (el, k, ms, easing = "linear", delay = 0) => el.animate(k, { duration: ms, easing, delay, fill: "both" }).finished.catch(() => {});
  const cut = (el, n, f) => { const t = el.textContent; el.textContent = ""; return Array.from({ length: n }, (_, i) => { const s = document.createElement("span"); f(s, i, t); el.append(s); return s; }); };
  const c = { go, name, box, fx, W: fx.W, H: fx.H,
    letters: (el) => { const l = [...el.textContent]; return cut(el, l.length, (s, i) => { s.textContent = l[i] === " " ? "\u00a0" : l[i]; s.className = "lt"; }); },
    slices: (el, n) => cut(el, n, (s, i, t) => { s.textContent = t; s.className = i ? "sl over" : "sl"; s.style.clipPath = `inset(${(i * 100) / n}% -10% ${100 - ((i + 1) * 100) / n - 0.4}% -10%)`; }),
    ghosts: (el, n, k, ms, gap) => { for (let i = 0; i < n; i++) { const g = el.cloneNode(true); g.className = "name ghost"; el.parentNode.append(g); go(g, k(i), ms, IN, (i + 1) * gap).then(() => g.remove()); } } };
  let skip; const skipped = new Promise((r) => (skip = r));
  wrap.addEventListener("pointerdown", skip); addEventListener("keydown", skip, { once: true });
  playing = kind;
  const run = (async () => {
    name.style.visibility = "hidden";
    // Le nom de l'appli d'abord, puis il monte et laisse la place au joueur
    const T = "translate(-50%,-50%)";
    brand.classList.add("on");
    await go(brand, [{ clipPath: "polygon(0 0,0 0,-20% 100%,-20% 100%)", transform: T }, { clipPath: "polygon(0 0,120% 0,100% 100%,-20% 100%)", transform: T }], 520, OUT); await wait(420);
    await go(brand, [{ transform: T, top: "50%" }, { transform: `${T} scale(.34)`, top: "9%" }], 420, SNAP);
    // Le fond prend la couleur de l'agent, en diagonale
    const tint = document.createElement("div"); tint.className = "tint"; tint.style.background = INTROS[kind][3]; box.prepend(tint);
    box.animate([{}, { color: "#fff" }], { duration: 200, fill: "forwards" }); brand.animate([{}, { color: "#fff" }], { duration: 200, fill: "forwards" }); $("i", brand).animate([{}, { background: "#fff" }], { duration: 200, fill: "forwards" });
    await go(tint, [{ clipPath: "polygon(0 0,0 0,-30% 100%,-30% 100%)" }, { clipPath: "polygon(0 0,130% 0,100% 100%,-30% 100%)" }], 380, OUT);
    box.style.background = INTROS[kind][3]; tint.remove();
    name.style.visibility = ""; await A[kind](c);
  })().catch((e) => console.error(e));
  await Promise.race([run, skipped, wait(9000)]);
  removeEventListener("keydown", skip); fx.stop(); wrap.remove(); playing = null;
}
