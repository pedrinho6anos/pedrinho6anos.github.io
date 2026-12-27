// Conversa com o Apps Script. Sem API_URL no config.js, usa dados de mentira (modo teste).
(function () {
  const URL_API = ((window.CONFIG && window.CONFIG.API_URL) || "").trim();
  const TESTE = !URL_API;

  async function real(acao, dados) {
    const corpo = JSON.stringify({ acao, ...dados });
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 30000);
    try {
      // text/plain evita a checagem CORS que o Apps Script não responde.
      const r = await fetch(URL_API, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: corpo,
        keepalive: corpo.length < 30000, // termina de salvar mesmo se o WhatsApp abrir por cima
        signal: ctrl.signal
      });
      return await r.json();
    } catch (e) {
      return { ok: false, erro: "rede" };
    } finally {
      clearTimeout(t);
    }
  }

  /* ---------- Modo teste ---------- */
  const CHAVE = "pedro6-teste", EXEMPLO = "exemplo";
  let memoria = null;
  const id = () => Math.random().toString(36).slice(2, 14);
  const norm = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const fone = t => { const d = String(t || "").replace(/\D/g, "").replace(/^0+/, ""); return /^\d{10,11}$/.test(d) ? "55" + d : d.length > 11 ? d : ""; };

  function ler() {
    if (memoria) return memoria;
    try { memoria = JSON.parse(localStorage.getItem(CHAVE)); } catch (e) {}
    if (!memoria) {
      const agora = new Date().toISOString();
      memoria = [
        ["Ana Exemplo", "pendente", 1, EXEMPLO], ["Bruno Exemplo", "sim", 1], ["Clara Exemplo", "sim", 1],
        ["Davi Exemplo", "nao", 1], ["Elisa Exemplo", "pendente", 0], ["Tio Exemplo", "pendente", 0]
      ].map(([nome, status, env, cod]) => ({ id: cod || id(), nome, telefone: "", status, enviadoEm: env ? agora : "", respondeuEm: status === "pendente" ? "" : agora }));
      Object.assign(memoria[0], { pai: "Carlos", paiStatus: "pendente", mae: "Marta", maeStatus: "pendente" });
    }
    return memoria;
  }
  const JUNTO = ["pai", "mae", "p3", "p4", "p5", "p6", "p7", "p8"];
  const CAMPOS = Object.fromEntries([["eu", ["nome", "status"]], ...JUNTO.map(q => [q, [q, q + "Status"]])]);
  const pessoas = c => Object.entries(CAMPOS).filter(([, [n]]) => c[n]).map(([quem, [n, s]]) => ({ quem, nome: c[n], status: c[s] }));
  const familia = (c, nomes) => JUNTO.forEach((q, i) => { c[q] = (nomes[i] || "").trim(); c[q + "Status"] = c[q] ? c[q + "Status"] || "pendente" : ""; });
  function gravar(l) { memoria = l; try { localStorage.setItem(CHAVE, JSON.stringify(l)); } catch (e) {} }

  async function falso(acao, d) {
    await new Promise(r => setTimeout(r, 350));
    let l = ler();
    const agora = new Date().toISOString(), c = l.find(x => x.id === (d.codigo || d.id));
    const fim = extra => { gravar(l); return { ok: true, convidados: l.map(x => ({ ...x })), ...extra }; };
    if (["convite", "confirmar"].includes(acao)) {
      if (!c) return { ok: false, erro: "convite" };
      if (acao === "confirmar") { pessoas(c).forEach(p => c[CAMPOS[p.quem][1]] = d.quem.includes(p.quem) ? "sim" : "nao"); c.respondeuEm = agora; if (c.pai === "Acompanhante" && typeof d.menor === "boolean") { c.menor6 = d.menor ? "sim" : "nao"; c.acomp = d.acomp || c.acomp; } gravar(l); }
      return { ok: true, nome: c.nome, pessoas: pessoas(c), acomp: c.acomp || "" };
    }
    switch (acao) {
      case "entrar": return d.senha === "teste" ? { ok: true, token: "teste" } : { ok: false, erro: "senha" };
      case "estado": return { ok: true, semSenha: false };
      case "sair": return { ok: true };
      case "importar": {
        let novos = 0, repetidos = 0;
        d.pessoas.forEach(p => {
          const x = l.find(y => norm(y.nome) === norm(p.nome));
          if (x) { x.telefone = fone(p.telefone) || x.telefone; if ((p.junto || []).some(Boolean)) familia(x, p.junto); repetidos++; return; }
          l.push({ id: id(), nome: p.nome, telefone: fone(p.telefone), menor6: p.menor6 ? "sim" : "", status: "pendente", enviadoEm: "", respondeuEm: "" });
          familia(l[l.length - 1], p.junto || []);
          novos++;
        });
        return fim({ novos, repetidos });
      }
      case "familia": familia(c, d.junto); break;
      case "acomp": c.acomp = d.nome; break;
      case "menor": { const q = d.quem || "eu", m = (c.menor6 === "sim" ? ["eu"] : String(c.menor6 || "").split(",").filter(x => CAMPOS[x])).filter(x => x !== q).concat(d.menor ? q : []); c.menor6 = m.join() === "eu" ? "sim" : m.join(); break; }
      case "status": c[CAMPOS[d.quem || "eu"][1]] = d.status; c.respondeuEm = d.status === "pendente" ? "" : agora; break;
      case "enviado": c[{ lembrete: "lembradoEm", cobranca: "cobradoEm" }[d.tipo] || "enviadoEm"] = agora; break;
      case "editar": c.nome = d.nome; c.telefone = fone(d.telefone); break;
      case "remover": l = l.filter(x => x !== c); break;
    }
    return fim();
  }

  window.API = { teste: TESTE, exemplo: EXEMPLO, chamar: async (acao, dados = {}) => {
    if (TESTE) return falso(acao, dados);
    const r = await real(acao, dados);
    // Repetir estes pedidos não duplica nada, então vale uma segunda tentativa.
    return r.erro === "rede" && ["convite", "confirmar", "estado"].includes(acao) ? real(acao, dados) : r;
  } };
})();
