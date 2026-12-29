// Stand de tir : la visée tourne exactement comme en jeu (0,07° par unité de souris x sensi)
import { $, nb } from "./ui.js";
import { YAW, cmText } from "./calc.js";
export const DRILLS = {
  grille: { name: "Grille", text: "Trois cibles à la fois. Enchaîne sans te crisper.", secs: 60 },
  flick: { name: "Flick", text: "Une petite cible, une seconde et demie pour l'avoir.", secs: 45 },
  suivi: { name: "Suivi", text: "Reste sur la cible qui bouge, sans cliquer.", secs: 45 },
};
const R = Math.PI / 180, rand = (a, b) => a + Math.random() * (b - a);

export function play(kind, sens, done) {
  const d = DRILLS[kind], box = document.createElement("dialog");
  box.className = "aim"; box.setAttribute("aria-label", `Exercice ${d.name}`);
  box.innerHTML = `<canvas></canvas><div class="hud"><b data-t></b><b data-p></b><b data-a></b></div><div class="panel"></div>`;
  $("#layer").append(box); box.showModal();
  const cv = $("canvas", box), x = cv.getContext("2d"), pan = $(".panel", box);
  let W, H, f, yaw = 0, pitch = 0, T = [], left = d.secs, state = "pret", hits = 0, shots = 0, pts = 0, on = 0, total = 0, last = 0, fx = [], alive = true;
  const css = getComputedStyle(document.documentElement), C = (n) => css.getPropertyValue(n).trim(), FOND = C("--pan"), RED = C("--vif"), GOLD = C("--or"), TXT = C("--texte"), LINE = `rgba(${C("--voile")}, .13)`;
  const size = () => { const p = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * p; cv.height = H * p; x.setTransform(p, 0, 0, p, 0, 0); f = ((H / 2) * (16 / 9)) / Math.tan(51.5 * R); };
  size(); addEventListener("resize", size);

  const proj = (ty, tp) => { // cible (degrés) vers écran
    const y = (ty - yaw) * R, p = tp * R, c = pitch * R;
    const vx = Math.cos(p) * Math.sin(y), vy = Math.sin(p), vz = Math.cos(p) * Math.cos(y);
    const Y = vy * Math.cos(c) - vz * Math.sin(c), Z = vy * Math.sin(c) + vz * Math.cos(c);
    return { x: W / 2 + (vx / Z) * f, y: H / 2 - (Y / Z) * f, z: Z, off: Math.acos(Math.max(-1, Math.min(1, Z))) / R };
  };
  const spawn = () => {
    if (kind === "grille") { let t; do t = { y: Math.round(rand(-2.49, 2.49)) * 5.2, p: Math.round(rand(-1.49, 1.49)) * 5.2, r: 1.25, born: performance.now() }; while (T.some((o) => o.y === t.y && o.p === t.p)); T.push(t); }
    if (kind === "flick") T = [{ y: Math.max(-40, Math.min(40, yaw + rand(8, 24) * (Math.random() < 0.5 ? -1 : 1))), p: rand(-5, 6), r: 0.75, born: performance.now() }];
    if (kind === "suivi") T = [{ y: 0, p: 0, r: 1.5, vy: 14, vp: 3, next: 0, born: performance.now() }];
  };
  const reset = () => { yaw = pitch = 0; T = []; left = d.secs; hits = shots = pts = on = total = 0; fx = []; for (let i = 0; i < (kind === "grille" ? 3 : 1); i++) spawn(); };
  const acc = () => (kind === "suivi" ? (total ? on / total : 0) : shots ? hits / shots : 0);

  function shoot() {
    if (state !== "jeu" || kind === "suivi") return;
    shots++;
    const i = T.findIndex((t) => proj(t.y, t.p).off <= t.r);
    if (i >= 0) {
      const [t] = T.splice(i, 1), ms = performance.now() - t.born; hits++;
      pts += kind === "flick" ? Math.round(60 + Math.max(0, 1 - ms / 1500) * 90) : 20;
      fx.push({ y: t.y, p: t.p, r: t.r, t: 0 }); spawn();
    } else pts = Math.max(0, pts - 5);
  }
  function step(dt) {
    left -= dt;
    if (kind === "flick" && performance.now() - T[0].born > 1500) { shots++; spawn(); }
    if (kind === "suivi") {
      const t = T[0]; t.next -= dt;
      if (t.next <= 0) { t.vy = rand(9, 24) * (Math.random() < 0.6 ? -Math.sign(t.vy) : Math.sign(t.vy)); t.vp = rand(-7, 7); t.next = rand(0.35, 1.2); }
      t.y += t.vy * dt; t.p += t.vp * dt;
      if (Math.abs(t.y) > 26) { t.y = 26 * Math.sign(t.y); t.vy *= -1; } if (Math.abs(t.p) > 8) { t.p = 8 * Math.sign(t.p); t.vp *= -1; }
      total += dt; if (proj(t.y, t.p).off <= t.r) { on += dt; pts += dt * 100; t.lit = true; } else t.lit = false;
    }
    if (left <= 0) end();
  }
  function draw(dt) {
    x.fillStyle = FOND; x.fillRect(0, 0, W, H);
    x.strokeStyle = LINE; x.lineWidth = 1;
    const line = (pts) => { x.beginPath(); let pen = false; for (const [a, b] of pts) { const q = proj(a, b); if (q.z < 0.15) { pen = false; continue; } pen ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y); pen = true; } x.stroke(); };
    for (let a = -120; a <= 120; a += 10) line(Array.from({ length: 13 }, (_, i) => [a, -60 + i * 10]));
    for (let b = -60; b <= 60; b += 10) line(Array.from({ length: 49 }, (_, i) => [-120 + i * 5, b]));
    for (const t of T) { const q = proj(t.y, t.p); if (q.z < 0.1) continue; const r = (f * Math.tan(t.r * R)) / q.z; x.fillStyle = t.lit ? GOLD : RED; x.beginPath(); x.arc(q.x, q.y, r, 0, 7); x.fill(); x.fillStyle = "#fff"; x.beginPath(); x.arc(q.x, q.y, r * 0.36, 0, 7); x.fill(); }
    fx = fx.filter((e) => (e.t += dt) < 0.25);
    for (const e of fx) { const q = proj(e.y, e.p); x.globalAlpha = 1 - e.t * 4; x.strokeStyle = GOLD; x.lineWidth = 3; x.beginPath(); x.arc(q.x, q.y, f * Math.tan(e.r * R) * (1 + e.t * 7), 0, 7); x.stroke(); x.globalAlpha = 1; }
    x.fillStyle = TXT; for (const [a, b, w, h] of [[-9, -1, 6, 2], [3, -1, 6, 2], [-1, -9, 2, 6], [-1, 3, 2, 6]]) x.fillRect(W / 2 + a, H / 2 + b, w, h);
    $("[data-t]", box).textContent = `${Math.max(0, Math.ceil(left))} s`; $("[data-p]", box).textContent = nb(Math.round(pts)); $("[data-a]", box).textContent = `${Math.round(acc() * 100)} %`;
  }
  (function loop(t) { if (!alive) return; const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; if (state === "jeu") step(dt); draw(dt); requestAnimationFrame(loop); })(0);

  const show = (h) => { pan.hidden = !h; pan.innerHTML = h; };
  const intro = () => { state = "pret"; reset(); show(`<h2>${d.name}</h2><p>${d.text}</p><p>Ta sensi : ${nb(sens.sens, 3)} à ${nb(sens.dpi)} DPI, soit ${cmText(sens)} pour un tour.</p><div class="btns"><button class="btn" data-go>Commencer</button><button class="btn line" data-quit>Quitter</button></div>${matchMedia("(pointer:coarse)").matches ? "<p>Cet exercice demande une souris : ouvre ValoTrainer sur ton PC.</p>" : ""}`); };
  const lock = async () => {
    try { await cv.requestPointerLock({ unadjustedMovement: true }); }
    catch { try { await cv.requestPointerLock(); } catch { show(`<h2>Souris indisponible</h2><p>Le navigateur n'a pas donné la souris. Attends une seconde et réessaie.</p><div class="btns"><button class="btn" data-go>Réessayer</button><button class="btn line" data-quit>Quitter</button></div>`); } }
  };
  const end = () => {
    state = "fini"; document.exitPointerLock?.();
    const r = { game: kind, pts: Math.round(pts), acc: Math.round(acc() * 100) };
    show(`<h2>${nb(r.pts)} points</h2><p>${r.acc} % ${kind === "suivi" ? "du temps sur la cible" : "de précision"}.</p><div class="btns"><button class="btn" data-again>Rejouer</button><button class="btn line" data-quit>Terminer</button></div>`);
    done(r);
  };
  const quit = () => { alive = false; removeEventListener("resize", size); document.removeEventListener("pointerlockchange", onlock); document.removeEventListener("mousemove", onmove); if (document.pointerLockElement) document.exitPointerLock(); box.close(); box.remove(); };
  const onlock = () => {
    if (document.pointerLockElement === cv) { if (state === "pret" || state === "pause") { state = "jeu"; T.forEach((t) => (t.born = performance.now())); show(""); } }
    else if (state === "jeu") { state = "pause"; show(`<h2>Pause</h2><div class="btns"><button class="btn" data-go>Reprendre</button><button class="btn line" data-quit>Quitter</button></div>`); }
  };
  const onmove = (e) => { if (state !== "jeu" || document.pointerLockElement !== cv) return; yaw += e.movementX * YAW * sens.sens; pitch = Math.max(-85, Math.min(85, pitch - e.movementY * YAW * sens.sens)); yaw = Math.max(-110, Math.min(110, yaw)); };
  document.addEventListener("pointerlockchange", onlock); document.addEventListener("mousemove", onmove);
  cv.addEventListener("mousedown", (e) => { if (e.button === 0) shoot(); });
  box.addEventListener("cancel", (e) => { e.preventDefault(); if (state !== "jeu") quit(); });
  pan.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if ("quit" in b.dataset) quit(); else if ("again" in b.dataset) { state = "pret"; reset(); lock(); } else lock(); });
  intro();
}
