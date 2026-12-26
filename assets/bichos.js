// Turminha do mar, desenhada aqui: baiacu que afunda, tartaruga que nada e um cardume.
(function () {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cv = document.getElementById("bichos"), c = cv.getContext("2d");
  const D = Math.min(devicePixelRatio || 1, 2), TAU = Math.PI * 2, TINTA = "#0a3352";
  let W = 0, H = 0, E = 1;
  function medir() { W = innerWidth; H = innerHeight; cv.width = W * D; cv.height = (cv.clientHeight || H) * D; E = Math.min(1.5, Math.max(.95, W / 620)); }
  addEventListener("resize", medir); medir();

  const elipse = (x, y, a, b, cor, g = 0, linha = 2.5) => { c.beginPath(); c.ellipse(x, y, a, b, g, 0, TAU); c.fillStyle = cor; c.fill(); if (linha) { c.lineWidth = linha; c.strokeStyle = TINTA; c.stroke(); } };
  const forma = (pts, cor) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.fillStyle = cor; c.fill(); c.lineWidth = 2.5; c.strokeStyle = TINTA; c.stroke(); };
  const olho = (x, y, r, fecha) => { if (fecha) { c.beginPath(); c.arc(x, y, r * .7, .2, Math.PI - .2); c.lineWidth = 2.5; c.strokeStyle = TINTA; c.stroke(); return; } elipse(x, y, r, r, "#fff", 0, 2); elipse(x + r * .25, y, r * .5, r * .5, TINTA, 0, 0); elipse(x + r * .4, y - r * .22, r * .18, r * .18, "#fff", 0, 0); };
  const chapeu = (x, y, s, cor, bola) => { forma([[x - s * .55, y], [x + s * .55, y], [x, y - s * 1.3]], cor); elipse(x, y - s * 1.35, s * .24, s * .24, bola, 0, 2); };
  const bolha = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = "rgba(255,255,255,.2)"; c.fill(); c.lineWidth = 1.5; c.strokeStyle = "rgba(255,255,255,.85)"; c.stroke(); };
  const em = (x, y, s, g, desenho) => { c.save(); c.translate(x, y); c.rotate(g); c.scale(s * E, s < 0 ? -s * E : s * E); c.lineJoin = c.lineCap = "round"; desenho(); c.restore(); };

  // Baiacu: afunda balançando, senta na areia, tira uma soneca, enche de ar e sobe.
  function baiacu(t) {
    const ciclo = 20, k = t % ciclo, chao = H - 48 * E, x0 = W * .87;
    let x = x0, y, g = 0, cheio = 1, dorme = false;
    if (k < 8) { const p = k / 8; y = -60 + (chao + 60) * p; x += Math.sin(k * 1.7) * 14 * E; g = Math.sin(k * 1.7) * .3; }
    else if (k < 12.5) { const p = k - 8; y = chao - Math.abs(Math.sin(p * 5)) * 16 * Math.exp(-p * 2.2); dorme = p > 1.2 && p < 3.8; }
    else { const p = Math.min(1, (k - 12.5) / 7); cheio = 1 + Math.min(1, (k - 12.5) / .7) * .3; y = chao - (chao + 90) * p * p; x += Math.sin(k * 1.3) * 10; g = Math.sin(k * 2) * .1; }
    for (let i = 0; i < 3; i++) { const p = (t * .55 + i / 3) % 1; bolha(x - 12 * E + Math.sin(t * 3 + i * 2) * 5, y - 34 * E - p * 60, (2 + i * 1.6) * E); }
    em(x, y, .95 * cheio, g, () => {
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; forma([[Math.cos(a - .13) * 23, Math.sin(a - .13) * 21], [Math.cos(a + .13) * 23, Math.sin(a + .13) * 21], [Math.cos(a) * 32, Math.sin(a) * 29]], "#ff9d5c"); }
      forma([[20, 0], [38, -10 + Math.sin(t * 7) * 4], [38, 10 + Math.sin(t * 7) * 4]], "#ff7b54");
      elipse(0, 0, 26, 23, "#ffb36b"); elipse(-2, 9, 18, 11, "#fff0d6", 0, 0);
      elipse(12, 5, 8, 5, "#ff7b54", Math.sin(t * 9) * .4);
      olho(-13, -6, 6.5, dorme); olho(3, -6, 6.5, dorme);
      elipse(-5, 6, 3.6, dorme ? 2 : 3 + Math.sin(t * 4), "#b8433a", 0, 2);
      chapeu(-1, -20, 15, "#7a5cff", "#ffd42e");
    });
  }
  // Tartaruga: atravessa a tela por cima e volta para o outro lado.
  function tartaruga(t) {
    const ciclo = 26, n = Math.floor(t / ciclo), p = (t % ciclo) / ciclo, vai = n % 2 === 0, x = -80 + (W + 160) * (vai ? p : 1 - p), y = 50 * E + Math.sin(t * 1.1) * 9, r = Math.sin(t * 3);
    em(x, y, vai ? .85 : -.85, r * .04, () => {
      elipse(-20, 13, 13, 6, "#58b368", .6 - r * .4); elipse(16, 14, 16, 6.5, "#58b368", .9 + r * .6);
      elipse(37, -3, 13, 11.5, "#7ccf7f");
      c.beginPath(); c.ellipse(0, 4, 29, 25, 0, Math.PI, 0); c.closePath(); c.fillStyle = "#e0608f"; c.fill(); c.lineWidth = 2.5; c.strokeStyle = TINTA; c.stroke();
      elipse(-12, -7, 5, 5, "#ffd1e1", 0, 0); elipse(2, -13, 5, 5, "#ffd1e1", 0, 0); elipse(13, -5, 5, 5, "#ffd1e1", 0, 0);
      elipse(0, 5, 30, 5, "#ffe9b8");
      olho(41, -6, 4.5); c.beginPath(); c.arc(42, 0, 4.5, .3, 2); c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke();
      chapeu(35, -13, 11, "#ffd42e", "#ff6b57");
    });
  }
  // Cardume: passa rente à areia.
  function cardume(t) {
    const ciclo = 15, p = (t + 6) % ciclo / ciclo, x = W + 60 - (W + 260) * p, y = H - 24 * E;
    [["#ffd42e", 0, 0], ["#ff6b57", 34, -13], ["#fff8e3", 40, 9], ["#ff9ecb", 74, -3]].forEach(([cor, dx, dy], i) =>
      em(x + dx * E, y + dy * E + Math.sin(t * 3 + i) * 3, .6, 0, () => {
        forma([[13, 0], [25, -9 + Math.sin(t * 12 + i) * 4], [25, 9 + Math.sin(t * 12 + i) * 4]], cor);
        elipse(0, 0, 17, 11, cor); olho(-8, -2, 4.5);
      }));
  }
  let ini = null;
  function passo(ms) {
    if (document.hidden) return;
    if (ini === null) ini = ms;
    const t = (ms - ini) / 1000;
    c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H + 200);
    tartaruga(t + 3); cardume(t); baiacu(t + 1);
    requestAnimationFrame(passo);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) requestAnimationFrame(passo); });
  requestAnimationFrame(passo);
})();
