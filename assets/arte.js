// Fundo do mar desenhado aqui, sem imagem: luz, bolhas, algas e areia.
(function () {
  const cv = document.getElementById("arte"), ctx = cv.getContext("2d");
  const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const D = Math.min(devicePixelRatio || 1, 2), R = Math.random, TAU = Math.PI * 2;
  let W = 0, H = 0, ceu, bolhas = [], confete = [], antes = 0;

  const nova = y => ({ x: R() * W, y, r: 3 + R() * R() * 20, v: 18 + R() * 34, f: R() * TAU });
  function medir() {
    const w = innerWidth, h = cv.clientHeight || innerHeight;
    if (w === W && h === H) return;
    W = w; H = h; cv.width = W * D; cv.height = H * D; ctx.setTransform(D, 0, 0, D, 0, 0);
    ceu = ctx.createLinearGradient(0, 0, 0, H);
    ceu.addColorStop(0, "#35cfd2"); ceu.addColorStop(.5, "#1594bd"); ceu.addColorStop(1, "#0b4f8a");
    bolhas = Array.from({ length: Math.round(Math.min(34, W / 18 + 8)) }, () => nova(R() * H));
    if (calmo) pintar(0);
  }
  function alga(x, alto, larg, cor, t, f) {
    const topo = Math.sin(t * .8 + f) * alto * .16, base = H - 26;
    ctx.fillStyle = cor; ctx.beginPath(); ctx.moveTo(x - larg, base);
    ctx.bezierCurveTo(x - larg * 2, base - alto * .4, x + larg + topo * .4, base - alto * .6, x + topo, base - alto);
    ctx.bezierCurveTo(x + larg * 3 + topo * .4, base - alto * .6, x, base - alto * .35, x + larg, base); ctx.fill();
  }
  function pintar(t) {
    ctx.fillStyle = ceu; ctx.fillRect(0, 0, W, H);
    // raios de luz
    for (let i = 0; i < 4; i++) {
      const x = W * (.08 + i * .28) + Math.sin(t * .22 + i * 2) * 24;
      ctx.fillStyle = `rgba(255,255,255,${.055 + .02 * Math.sin(t * .4 + i)})`;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 50, 0); ctx.lineTo(x + 10, H * .85); ctx.lineTo(x - 130, H * .85); ctx.fill();
    }
    for (const b of bolhas) {
      const x = b.x + Math.sin(t * 1.1 + b.f) * 9;
      ctx.fillStyle = "rgba(255,255,255,.13)"; ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, b.y, b.r, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.beginPath(); ctx.arc(x, b.y, b.r * .62, Math.PI * 1.08, Math.PI * 1.45); ctx.stroke();
    }
    // algas nos cantos e areia
    [[.03, 120, 7, "#0f7f6b"], [.09, 80, 6, "#18a07a"], [.15, 50, 5, "#0f7f6b"], [.86, 60, 5, "#18a07a"], [.92, 104, 7, "#0f7f6b"], [.98, 78, 6, "#18a07a"]].forEach(([x, a, l, c], i) => alga(x * W, a, l, c, t, i * 1.7));
    ctx.fillStyle = "#e9cf94"; ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H - 34);
    ctx.bezierCurveTo(W * .3, H - 62, W * .55, H - 14, W, H - 42); ctx.lineTo(W, H); ctx.fill();
    for (const c of confete) {
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.g); ctx.globalAlpha = Math.min(1, c.vida); ctx.fillStyle = c.cor;
      if (c.bola) { ctx.beginPath(); ctx.arc(0, 0, c.s * .6, 0, TAU); ctx.fill(); } else ctx.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2);
      ctx.restore();
    }
  }
  function passo(ms) {
    const dt = Math.min(.05, (ms - antes) / 1000 || 0); antes = ms;
    for (const b of bolhas) { b.y -= b.v * dt; if (b.y < -30) Object.assign(b, nova(H + 20)); }
    for (const c of confete) { c.vy += 420 * dt; c.vx *= 1 - .9 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.g += c.vg * dt; c.vida -= dt * .55; }
    confete = confete.filter(c => c.vida > 0);
    pintar(ms / 1000);
    if (!document.hidden) requestAnimationFrame(passo);
  }
  addEventListener("resize", medir); medir();
  if (!calmo) {
    requestAnimationFrame(passo);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) { antes = performance.now(); requestAnimationFrame(passo); } });
  }
  window.Arte = {
    festa(el) {
      if (calmo) return;
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, CORES = ["#ffd42e", "#ff6b57", "#fff8e3", "#7ddf64", "#ff9ecb"];
      for (let i = 0; i < 90; i++) { const a = -Math.PI / 2 + (R() - .5) * 2.4, v = 260 + R() * 460; confete.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: R() * TAU, vg: (R() - .5) * 12, s: 8 + R() * 9, cor: CORES[i % 5], bola: i % 3 === 0, vida: 1.4 + R() * .6 }); }
    }
  };
})();
