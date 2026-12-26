// Música do convite: assets/musica.mp3 (sem o arquivo, o botão de som some sozinho).
// Tenta tocar assim que o link abre. Se o celular bloquear, começa no primeiro toque em qualquer lugar.
(function () {
  const botao = document.getElementById("som"), musica = document.getElementById("musica"), CHAVE = "pedro6-mudo";
  const TOQUES = ["pointerup", "touchend", "click", "keydown"];
  const mergulho = document.getElementById("mergulho");
  let mudo = false, comecou = false;
  try { mudo = localStorage.getItem(CHAVE) === "1"; } catch (_) {}
  musica.volume = .6;

  function pintar() {
    const on = !musica.paused;
    botao.setAttribute("aria-pressed", on);
    botao.setAttribute("aria-label", on ? "Desligar a música" : "Ligar a música");
  }
  function tocar() {
    if (mudo || document.hidden) return;
    const p = musica.play(); if (p) p.catch(e => { if (e.name === "NotAllowedError" && !comecou && !tocou) mergulho.hidden = false; }); // bloqueada: pede o primeiro toque
  }
  let tocou = false;
  mergulho.onclick = () => { tocou = true; tocar(); mergulho.classList.add("foi"); setTimeout(() => { mergulho.hidden = true; }, 700); };
  const primeiro = e => { if (!botao.contains(e.target)) tocar(); };
  TOQUES.forEach(t => addEventListener(t, primeiro, { capture: true, passive: true }));
  musica.addEventListener("playing", () => { comecou = true; TOQUES.forEach(t => removeEventListener(t, primeiro, { capture: true })); pintar(); });
  musica.addEventListener("pause", pintar);
  musica.addEventListener("error", () => { botao.hidden = mergulho.hidden = true; });
  if (musica.error) botao.hidden = true;

  botao.onclick = () => {
    mudo = !musica.paused;
    mudo ? musica.pause() : tocar();
    try { localStorage.setItem(CHAVE, mudo ? "1" : "0"); } catch (_) {}
  };
  // Para quando a pessoa sai da tela e volta de onde estava.
  addEventListener("pagehide", () => musica.pause());
  document.addEventListener("visibilitychange", () => document.hidden ? musica.pause() : comecou && tocar());
  pintar(); tocar();
  window.Som = { tocar };
})();
