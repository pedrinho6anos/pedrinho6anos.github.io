const $ = id => document.getElementById(id);
const norm = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const el = (tag, props = {}, ...filhos) => { const n = Object.assign(document.createElement(tag), props); n.append(...filhos.filter(Boolean)); return n; };
const ZAP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/></svg>';
const CHAVE = API.teste ? "pedro6-painel-teste" : "pedro6-painel";
let token = null, dados = [], filtro = "todos", ocupado = 0;
$("teste").hidden = !API.teste;

const ERROS = {
  senha: "Não é essa senha. Tente de novo.",
  travado: "Foram muitas senhas erradas. Espere 5 minutos e tente de novo.",
  sem_senha: "A senha ainda não foi criada. Abra a página de novo.",
  ja_tem: "A senha já foi criada. Abra a página de novo e entre com ela.",
  curta: "Use 8 letras ou números, no mínimo.",
  get rede() { return navigator.onLine === false ? "Sem internet agora. Tente de novo." : "O Google está demorando. Tente de novo em um minuto."; }
};
let tAviso;
function avisar(t) {
  const a = $("aviso"); a.textContent = t;
  // popover fica por cima da folha aberta
  if (a.showPopover) { if (a.matches(":popover-open")) a.hidePopover(); a.showPopover(); } else a.style.display = "block";
  clearTimeout(tAviso); tAviso = setTimeout(() => a.hidePopover ? a.hidePopover() : a.style.display = "none", 3000);
}
function guardar(t) { token = t; try { t ? localStorage.setItem(CHAVE, t) : localStorage.removeItem(CHAVE); } catch (_) {} }

async function pedir(acao, d = {}, quieto) {
  ocupado++;
  const r = await API.chamar(acao, { ...d, token });
  ocupado--;
  if (r.erro === "sessao") { sair("Entre de novo, por favor."); return null; }
  if (!r.ok) { if (!quieto) avisar(ERROS[r.erro] || "Não foi salvo. Tente de novo."); return null; }
  if (r.convidados && !ocupado) { dados = r.convidados; desenhar(); }
  return r;
}

/* ---------- Entrar ---------- */
function falha(t) { $("erro").textContent = t; $("erro").hidden = !t; }
function sair(msg) { guardar(null); dados = []; carregou = false; clearTimeout(tVolta); $("atraso").hidden = true; try { localStorage.removeItem(LISTA); } catch (_) {} if ($("folha").open) $("folha").close(); $("painel").hidden = true; $("entrada").hidden = false; falha(msg || ""); }
// O painel não espera a planilha: abre com a última lista salva neste aparelho e se atualiza sozinho.
const LISTA = CHAVE + "-lista";
let carregou = false, tVolta;
function guardarLista() { try { localStorage.setItem(LISTA, JSON.stringify(dados)); } catch (_) {} }
function lerLista() { try { const l = JSON.parse(localStorage.getItem(LISTA)); return Array.isArray(l) ? l : null; } catch (_) { return null; } }
async function buscarLista() {
  clearTimeout(tVolta);
  const r = await pedir("listar", {}, true);
  if (!token) return; // a senha venceu: já voltou para a entrada
  if (r && !carregou) { carregou = true; dados = r.convidados; desenhar(); }
  $("atraso").hidden = !!r;
  if (!r) {
    $("atraso").textContent = navigator.onLine === false ? "Sem internet agora." : "O Google está demorando.";
    $("atraso").textContent += lerLista() ? " Esta é a última lista salva neste aparelho. Ela se atualiza sozinha." : " A lista aparece aqui assim que ele responder.";
    tVolta = setTimeout(buscarLista, 8000);
  }
}
async function abrir() {
  dados = lerLista() || [];
  $("entrada").hidden = true; $("painel").hidden = false;
  desenhar(); buscarLista();
  return true;
}
$("ver").onchange = () => $("senha").type = $("ver").checked ? "text" : "password";
$("login").onsubmit = async e => {
  e.preventDefault(); falha("");
  const b = e.target.querySelector("button"); b.disabled = true; b.textContent = "Entrando…";
  const r = await API.chamar(criando ? "criarSenha" : "entrar", { senha: $("senha").value.trim() });
  if (r.ok) { criando = false; document.querySelector("label[for=senha]").textContent = "Qual é a senha?"; guardar(r.token); $("senha").value = ""; if (!await abrir()) falha(ERROS.rede); }
  else falha(ERROS[r.erro] || "Não deu para entrar. Tente de novo.");
  b.disabled = false; b.textContent = criando && !r.ok ? "Criar senha" : "Entrar";
};
// Primeiro acesso de todos: quem abre o painel cria a senha.
let criando = false;
API.chamar("estado").then(r => {
  if (!r.semSenha) return;
  criando = true; token = null;
  document.querySelector("label[for=senha]").textContent = "Crie a senha do painel";
  $("senha").autocomplete = "new-password"; $("senha").minLength = 8;
  $("login").querySelector("button").textContent = "Criar senha";
});

/* ---------- Tela principal ---------- */
// Um convite pode ter até nove pessoas: o convidado e oito que vão junto. O placar conta pessoas.
const JUNTO = ["pai", "mae", "p3", "p4", "p5", "p6", "p7", "p8"]; // nomes das colunas na planilha
// Convite da escola: a criança e um acompanhante, sem nome. Quem é chamado no convite é só a criança.
const ACOMP = "Acompanhante";
const daEscola = c => c.pai === ACOMP;
// Quem tem menos de 6 anos em cada convite: o buffet não cobra. Só aparece aqui no painel, nunca no convite.
// A coluna menor6 guarda "sim" (a pessoa do convite), "nao", ou a lista de quem é: "eu,mae,p3".
const menoresDe = c => c.menor6 === "sim" ? ["eu"] : String(c.menor6 || "").split(",").filter(q => q === "eu" || JUNTO.includes(q));
const TXT_MENOR = "Menos de 6 anos, não paga";
function chaveMenor(ligada, aoMudar, texto) {
  const b = el("button", { type: "button", className: "quem-vai verde", textContent: texto || TXT_MENOR, onclick: () => { ligada = !ligada; b.setAttribute("aria-pressed", ligada); aoMudar(ligada); } });
  b.setAttribute("aria-pressed", ligada);
  return b;
}
function marcarMenor(c, quem, v) {
  const x = achar(c.id) || c, l = menoresDe(x).filter(q => q !== quem).concat(v ? quem : []);
  x.menor6 = c.menor6 = l.join() === "eu" ? "sim" : l.join();
  desenhar();
  pedir("menor", { id: c.id, quem, menor: v }).then(r => { if (!r) pedir("listar", {}, true); });
}
function telaMenores() {
  const ps = dados.flatMap(c => pessoasDe(c).filter(p => p.status === "sim" && !p.acomp).map(p => ({ c, p }))).sort((a, b) => a.p.nome.localeCompare(b.p.nome, "pt-BR"));
  folha("", el("h2", { textContent: "Quem tem menos de 6 anos?" }),
    el("p", { textContent: ps.length ? "Toque em quem já confirmou e tem menos de 6 anos. O buffet não cobra. Ninguém recebe aviso, e o convite não muda." : "Ninguém confirmou ainda." }),
    ...ps.map(({ c, p }) => chaveMenor(isento(c, p), v => marcarMenor(c, p.quem, v), p.nome + (daEscola(c) ? " (escola)" : p.quem === "eu" ? "" : ` (com ${c.nome})`))),
    grande("Pronto", "verde", () => $("folha").close()));
}
const chamados = ps => { const r = ps.filter(p => !p.acomp && p.nome !== ACOMP); return r.length ? r : ps; };
const chamar = todos => chamarPor(chamados(todos));
const chamarPor = ps => ps.length > 2 ? ps[0].nome + " e família" : juntar(ps.map(p => p.nome));
const pessoasDe = c => [["eu", "nome", "status"], ...JUNTO.map(q => [q, q, q + "Status"])].filter(p => c[p[1]]).map(([quem, n, campo]) => { const acomp = quem === "pai" && daEscola(c); return { quem, acomp, nome: acomp && c.acomp ? c.acomp : c[n], campo, status: c[campo] || "pendente" }; });
// Pagante e não pagante só valem para quem confirmou. Não paga: quem tem menos de 6 anos.
const isento = (c, p) => !p.acomp && menoresDe(c).includes(p.quem);
const passa = (c, p, f) => f === "pagam" ? p.status === "sim" && !isento(c, p) : f === "gratis" ? p.status === "sim" && isento(c, p) : p.status === f;
const tem = (c, status) => pessoasDe(c).some(p => passa(c, p, status));
const contar = status => dados.reduce((n, c) => n + pessoasDe(c).filter(p => !status || passa(c, p, status)).length, 0);
const juntar = ns => ns.join(", ").replace(/, ([^,]*)$/, " e $1");
const naoEnviado = c => !c.enviadoEm && pessoasDe(c).every(p => p.status === "pendente");
// Lembrete: "hoje" no dia da festa, "amanhã" na véspera, vazio no resto do ano. No modo teste, sempre "hoje".
const quando = () => { const d = new Date(), k = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); return API.teste || k === 20270111 ? "hoje" : k === 20270110 ? "amanhã" : ""; };
const paraLembrar = () => dados.filter(c => tem(c, "sim") && !c.lembradoEm).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
// Cobrar: recebeu o convite há 3 dias ou mais, não respondeu e não foi cobrado nos últimos 3 dias. Some na véspera da festa.
const faz3dias = d => Date.now() - new Date(d) >= 3 * 86400000;
const paraCobrar = () => !API.teste && Date.now() >= new Date("2027-01-10T00:00-03:00") ? [] : dados.filter(c => tem(c, "pendente") && c.enviadoEm && (API.teste || faz3dias(c.enviadoEm)) && (!c.cobradoEm || faz3dias(c.cobradoEm)))
  .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
const GRUPOS = {
  sim: ["Vão", "verde", "Quem vai"],
  pendente: ["Sem resposta", "amarelo", "Quem não respondeu"],
  nao: ["Não vão", "rosa", "Quem não vai"]
};
const CONTA = {
  pagam: ["Pagantes", "ciano", "Pagantes confirmados"],
  gratis: ["Não pagantes", "verde", "Não pagantes confirmados"]
};
// Pacote fechado com o buffet: 50 pagantes e mais 5 de cortesia. Do 56º em diante, cada um custa R$ 75.
const PACOTE = 50, CORTESIAS = 5, POR_EXTRA = 75;
const cortesias = () => Math.min(CORTESIAS, Math.max(0, contar("pagam") - PACOTE));
function contaExtra() {
  const total = contar("pagam"), usadas = cortesias(), extras = Math.max(0, total - PACOTE - CORTESIAS), cabem = PACOTE - total, livres = CORTESIAS - usadas;
  // Cortesia não é uma pessoa marcada: são as primeiras vagas depois do pacote. Por isso sai da conta de pagantes.
  const [pagam, gratis] = $("conta").children;
  pagam.querySelector("strong").textContent = total - usadas;
  gratis.before(el("button", { type: "button", className: "amarelo", onclick: () => avisar(`Depois dos ${PACOTE} do pacote, ${CORTESIAS} pagantes entram de graça`) },
    el("strong", { textContent: usadas }), `Cortesias (até\u00a0${CORTESIAS})`));
  $("extra").classList.toggle("passou", extras > 0);
  $("extra").replaceChildren(el("span", { textContent: "A pagar a mais" }), el("strong", { textContent: "R$ " + (extras * POR_EXTRA).toLocaleString("pt-BR") }),
    el("small", { textContent: extras ? `${extras} ${extras === 1 ? "pagante" : "pagantes"} além do pacote e das cortesias × R$ ${POR_EXTRA}`
      : cabem > 0 ? `${cabem === 1 ? "Ainda cabe 1" : `Ainda cabem ${cabem}`} no pacote de ${PACOTE}, mais ${CORTESIAS} cortesias`
      : livres ? `Pacote de ${PACOTE} completo. ${livres === 1 ? "Resta 1 cortesia" : `Restam ${livres} cortesias`}` : `Pacote e cortesias completos. O próximo pagante custa R$ ${POR_EXTRA}` }));
}
const selo = c => {
  const ps = pessoasDe(c), vao = ps.filter(p => p.status === "sim").length;
  if (ps.every(p => p.status === "pendente")) return c.enviadoEm ? ["Sem resposta", "amarelo"] : ["Não enviado", ""];
  if (ps.length === 1) return vao ? ["Vai", "verde"] : ["Não vai", "rosa"];
  if (!vao) return tem(c, "pendente") ? ["Falta alguém", "amarelo"] : ["Não vão", "rosa"];
  return vao === ps.length ? [`Vão os ${vao}`, "verde"] : [vao === 1 ? "Vai 1" : `Vão ${vao}`, "verde"];
};

function desenhar() {
  if (carregou) guardarLista();
  const botoes = grupos => Object.entries(grupos).map(([k, [rotulo, cor]]) => {
    const b = el("button", { type: "button", className: cor, onclick: () => { filtro = filtro === k ? "todos" : k; desenhar(); } },
      el("strong", { textContent: contar(k) }), rotulo);
    b.setAttribute("aria-pressed", filtro === k);
    return b;
  });
  $("placar").replaceChildren(...botoes(GRUPOS));
  $("conta").replaceChildren(...botoes(CONTA));
  contaExtra();
  const lembrar = !quando() ? 0 : dados.filter(c => tem(c, "sim")).length;
  $("lembrar").hidden = !lembrar;
  $("lembrar").textContent = "Lembrar todo mundo";
  const cobrar = paraCobrar().length;
  $("cobrar").hidden = !cobrar;
  $("cobrar").textContent = `Cobrar quem não respondeu (${cobrar})`;
  const faltam = dados.filter(naoEnviado).length;
  $("fila").hidden = !faltam;
  $("fila").textContent = faltam === 1 ? "Enviar 1 convite que falta" : `Enviar ${faltam} convites que faltam`;

  $("busca").hidden = dados.length < 9;
  const q = $("busca").hidden ? "" : norm($("busca").value);
  const grupo = dados.filter(c => filtro === "todos" || tem(c, filtro));
  const itens = grupo.filter(c => pessoasDe(c).some(p => norm(p.nome).includes(q))).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  $("titulo").textContent = `${filtro === "todos" ? "Convidados" : filtro === "pagam" && cortesias() ? "Pagantes e cortesias" : (GRUPOS[filtro] || CONTA[filtro])[2]} (${contar(filtro === "todos" ? "" : filtro)})`;
  $("todos").hidden = filtro === "todos";
  $("lista").replaceChildren(...itens.map(c => {
    const [t, cor] = selo(c);
    return el("li", {}, el("button", { type: "button", onclick: () => telaPessoa(c.id) },
      el("span", { className: "nome", textContent: c.nome }, familiaDe(c)), el("span", { className: "selo " + cor, textContent: t })));
  }));
  $("vazio").hidden = itens.length > 0;
  $("vazio").textContent = !dados.length && !carregou ? "Buscando a lista…" : !dados.length ? "Ninguém na lista ainda. Toque em “Convidar alguém” para começar." : q ? "Não achei esse nome." : "Ninguém aqui por enquanto.";
}
function familiaDe(c) {
  const ps = pessoasDe(c);
  const menores = ps.filter(p => isento(c, p));
  if (ps.length < 2) return menores.length ? el("small", { textContent: "menos de 6" }) : null;
  const alguns = filtro === "todos" ? ps : ps.filter(p => passa(c, p, filtro));
  const texto = alguns.length === ps.length ? "com " + juntar(ps.slice(1).map(p => p.nome))
    : (filtro === "pendente" ? "Falta: " : "Só ") + juntar(alguns.map(p => p.nome));
  return el("small", { textContent: texto + (!menores.length ? "" : daEscola(c) ? " · menos de 6" : " · menos de 6: " + juntar(menores.map(p => p.nome))) });
}
$("busca").oninput = desenhar;
$("menores").onclick = () => telaMenores();
$("todos").onclick = () => { filtro = "todos"; desenhar(); };

/* ---------- Folha ---------- */
function folha(meio, ...filhos) {
  const barra = el("div", { className: "barra" }, meio && el("span", { textContent: meio }), el("button", { type: "button", textContent: "Fechar", onclick: () => $("folha").close() }));
  $("conteudo").replaceChildren(barra, ...filhos.filter(Boolean));
  if (!$("folha").open) $("folha").showModal();
  $("folha").scrollTop = 0;
}
$("folha").onclick = e => { if (e.target === $("folha")) $("folha").close(); };
const grande = (textContent, cor, onclick) => el("button", { type: "button", className: "grande " + cor, textContent, onclick });
const opcao = (textContent, onclick, classe = "") => el("button", { type: "button", className: "opcao " + classe, textContent, onclick });
const achar = id => dados.find(c => c.id === id);

/* ---------- WhatsApp ---------- */
let BASE = "https://pedrinho6anos.github.io/";
try { BASE = new URL("./", location.href).href; } catch (_) {}
if (!BASE.startsWith("http")) BASE = "https://pedrinho6anos.github.io/";
const linkDe = c => BASE + "#" + c.id;
const DADOS_FESTA = `📅 Dia 11/01, segunda-feira
⏰ Às 19h30
⚓ Buffet Tendetudu Festas 2, Santos`;
const mensagem = c => {
  if (daEscola(c)) return `Oi! 🌊 Chegou um convite do fundo do mar para *${c.nome}*! 🐠

O *Pedro* vai fazer 6 anos e quer a turma da escola mergulhando nessa festa com ele! 🎉

${DADOS_FESTA}
✅ Confirme até 05/01

👇 Clique no link, aumente o volume e mergulhe com a gente!
${linkDe(c)}

💕 Uma informação importante sobre a festinha!

Como estamos organizando tudo com muito carinho e temos uma limitação de espaço, pedimos, por gentileza, que acompanhe a criança apenas um responsável (pai ou mãe).

Agradecemos muito a compreensão e esperamos vocês para comemorar esse dia especial com o Pedro! 🥰🎂

📲 Salve meu contato, porque o lembrete da festa é enviado por aqui.`;
  const ps = pessoasDe(c), varios = ps.length > 1;
  return `Ei, ${chamar(ps)}! 🌊

Chegou um convite do fundo do mar só pra ${varios ? "vocês" : "você"}: o *Pedro* vai fazer *6 anos*, e a festa vai ser um mergulho! 🐠🎉

${DADOS_FESTA}
✅ Confirme até 05/01

👇 Clique no link, aumente o volume e mergulhe com a gente!
${linkDe(c)}

📲 Salve meu contato, porque o lembrete da festa é enviado por aqui.`;
};
const cobranca = c => {
  const noPrazo = Date.now() < new Date("2027-01-06T00:00-03:00");
  const prazo = noPrazo ? "⏳ O barco fecha a lista dia 05/01." : "⏳ O barco está quase saindo, me responde hoje?";
  if (daEscola(c)) return `Oi! 🌊 O cardume do Pedro está quase completo, só falta saber se *${c.nome}* vem! 🐠

🎈 *Aniversário de 6 anos do Pedro*
${DADOS_FESTA}
🎟️ O convite vale para *a criança e 1 acompanhante*.

👇 É rapidinho, toca aqui e confirma:
${linkDe(c)}

${prazo} O Pedro vai amar! 💛`;
  const ps = pessoasDe(c).filter(p => p.status === "pendente"), varios = ps.length > 1;
  return `Ei, ${chamar(ps)}! 🌊

O cardume do Pedro está quase completo, só ${varios ? "faltam vocês" : "falta você"}! 🐠
O *aniversário de 6 anos do Pedro* é dia 11/01, às 19h30.

👇 É rapidinho, toca aqui e me diz ${varios ? "quem vem mergulhar" : "se vem mergulhar"} com a gente:
${linkDe(c)}

${prazo} O Pedro vai amar ${varios ? "ver vocês" : "te ver"} lá! 💛`;
};

// Links curtos do próprio site: waze.html, uber.html e mapa.html levam ao ponto exato.
const comoChegar = `📍 Buffet Tendetudu Festas 2
Av. Bernardino de Campos, 79, Santos.

🚗 *Ir de Waze:* ${BASE}waze
🚕 *Ir de Uber:* ${BASE}uber
🗺️ *Google Maps:* ${BASE}mapa`;
const lembrete = c => `Ei, ${chamar(pessoasDe(c).filter(p => p.status === "sim"))}! 🌊\n\nTudo pronto para o mergulho: é ${quando()} o *aniversário de 6 anos do Pedro*, às 19h30! 🐠🎉\n\n${daEscola(c) ? "🎟️ Lembrando: o convite vale para *a criança e 1 acompanhante*.\n\n" : ""}${comoChegar}\n\nAté lá! 💛`;

function botaoZap(c, texto, cor, depois, tipo) {
  // iPad e iPhone em "site para computador" se dizem Mac, mas têm tela de toque.
  const celular = (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 0)), solto = self === top;
  const recado = ({ lembrete, cobranca }[tipo] || mensagem)(c), txt = encodeURIComponent(recado), tel = c.telefone;
  // Nada de wa.me: o redirecionamento dele troca os emojis por "\uFFFD".
  // Abre o WhatsApp instalado, no celular e no computador, sem deixar uma aba perdida no navegador.
  const a = el("a", { href: solto ? `whatsapp://send?${tel ? `phone=${tel}&` : ""}text=${txt}` : `https://web.whatsapp.com/send?${tel ? `phone=${tel}&` : ""}text=${txt}` });
  a.className = cor ? "grande " + cor : "opcao";
  if (!solto) { a.target = "_blank"; a.rel = "noopener"; }
  if (cor) a.innerHTML = ZAP;
  if (!cor) a.style.textDecoration = "none";
  a.append(texto);
  a.onclick = () => {
    // No computador a mensagem também vai copiada: se o programa abrir vazio ou estranho, é só colar.
    if (!celular && navigator.clipboard) navigator.clipboard.writeText(recado).then(() => avisar("Mensagem copiada também. Se precisar, cole com Ctrl+V")).catch(() => {});
    c[{ lembrete: "lembradoEm", cobranca: "cobradoEm" }[tipo] || "enviadoEm"] = new Date().toISOString();
    pedir("enviado", { id: c.id, tipo });
    setTimeout(() => { desenhar(); depois(); }, 400);
  };
  return a;
}

/* ---------- Convidar alguém ---------- */
$("novo").onclick = () => { tipoNovo = "um"; telaNovo(); };
let tipoNovo = "um";
function telaNovo() {
  const TIPOS = { um: ["Uma pessoa", 1], casal: ["Casal", 2], familia: ["Família", 3], escola: ["Da escola", 1] };
  const escolha = el("div", { className: "tipos", role: "group", ariaLabel: "Tipo de convite" }), caixa = el("div", { style: "display:grid;gap:.6rem" });
  const previa = el("p", { className: "previa" }), campos = [];
  const regra = el("p", { textContent: "Vale para a criança e 1 acompanhante. Quem confirma escreve o nome do acompanhante e diz se ela tem menos de 6 anos. Use nome e sobrenome." });
  const mais = opcao("Adicionar mais uma pessoa", () => { abrirCampo().focus(); });
  const b = el("button", { type: "submit", className: "grande verde", textContent: "Criar convite" });
  const agenda = opcao("Escolher nos meus contatos", contatos);
  const limpo = x => (separar(x.value.replace(/[,;\t]/g, " "))[0] || {}).nome || "";
  const pintar = () => {
    const nomes = campos.map(limpo).filter(Boolean);
    previa.textContent = nomes.length > 1 ? `No convite: “Ei, ${chamar(nomes.map(nome => ({ nome })))}!”` : "";
    previa.hidden = nomes.length < 2;
  };
  const abrirCampo = valor => {
    const n = campos.length, rotulo = tipoNovo === "escola" ? "Nome da criança" : tipoNovo === "um" ? "Nome da pessoa" : n === 0 ? "Primeiro nome no convite" : tipoNovo === "casal" ? "Nome do par" : "Mais alguém da família";
    const x = el("input", { className: "campo", value: valor || "", placeholder: rotulo, ariaLabel: rotulo, autocomplete: "off", autocapitalize: "words", maxLength: 80, enterKeyHint: "done", oninput: pintar });
    campos.push(x); caixa.append(x); mais.hidden = tipoNovo !== "familia" || campos.length > JUNTO.length; return x;
  };
  const montar = () => {
    const antes = campos.map(x => x.value); // trocar de tipo não apaga o que já foi escrito
    campos.length = 0; caixa.replaceChildren();
    const qtd = Math.max(TIPOS[tipoNovo][1], tipoNovo === "familia" ? antes.length : 0);
    for (let n = 0; n < qtd; n++) abrirCampo(antes[n]);
    escolha.replaceChildren(...Object.entries(TIPOS).map(([k, [rotulo]]) => {
      const t = opcao(rotulo, () => { tipoNovo = k; montar(); }, "verde"); t.setAttribute("aria-pressed", k === tipoNovo); return t;
    }));
    agenda.hidden = tipoNovo !== "um"; regra.hidden = tipoNovo !== "escola"; pintar();
  };
  const f = el("form", {}, caixa, regra, mais, previa, b);
  f.onsubmit = async e => {
    e.preventDefault();
    const nomes = campos.map(limpo).filter(Boolean);
    if (!nomes.length) { avisar("Escreva o nome da pessoa"); campos[0].focus(); return; }
    if (tipoNovo === "escola") nomes.push(ACOMP);
    if (tipoNovo !== "um" && nomes.length < 2) { avisar(tipoNovo === "casal" ? "Escreva os dois nomes" : "Escreva quem é da família"); campos.find(x => !limpo(x)).focus(); return; }
    b.disabled = true; b.textContent = "Criando…";
    const r = await pedir("importar", { pessoas: [{ nome: nomes[0], telefone: "", junto: nomes.slice(1) }] });
    b.disabled = false; b.textContent = "Criar convite";
    if (!r) return;
    dados = r.convidados; desenhar();
    const c = dados.find(x => norm(x.nome) === norm(nomes[0]));
    if (r.repetidos) avisar(c.nome + " já estava na lista");
    const repetido = dados.find(x => x.id !== c.id && nomes.slice(1).some(n => norm(n) === norm(x.nome)));
    if (repetido) avisar(repetido.nome + " também está na lista sozinho e conta duas vezes");
    telaEnviar([c.id], 0, true);
  };
  montar();
  folha("", el("h2", { textContent: "Quem você vai convidar?" }), escolha, f, agenda);
  campos[0].focus();
}

/* ---------- Contatos do celular ---------- */
const TEM_AGENDA = !!(navigator.contacts && navigator.contacts.select);
async function contatos() {
  if (!TEM_AGENDA) return telaArquivo();
  let cs;
  try { cs = await navigator.contacts.select(["name", "tel"], { multiple: true }); } catch (_) { return IPHONE ? telaArquivo() : avisar("O celular não abriu os contatos."); }
  const ps = cs.map(c => ({ nome: capricho((c.name && c.name[0] || "").trim()), telefone: melhorFone(c.tel) })).filter(p => p.nome || p.telefone);
  if (ps.length) telaRevisar(ps);
}

// iPhone não deixa site abrir os contatos: ele exporta e escolhe o arquivo aqui.
const IPHONE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 0);
function telaArquivo() {
  // No iPhone, sem filtro de tipo: com filtro o .vcf pode aparecer apagado em Arquivos.
  const arq = el("input", { type: "file", hidden: true });
  if (!IPHONE) arq.accept = ".vcf,text/vcard,text/x-vcard";
  const b = grande("Escolher o arquivo", "verde", () => arq.click());
  arq.onchange = async () => {
    const f = arq.files[0];
    if (!f) return;
    b.disabled = true; b.textContent = "Lendo os contatos…";
    let ps = [];
    try { const t = await f.text(); await new Promise(r => setTimeout(r, 30)); ps = lerVcf(t); } catch (_) {}
    arq.value = ""; b.disabled = false; b.textContent = "Escolher o arquivo";
    if (!ps.length) return avisar("Não achei contatos nesse arquivo. Escolha o que termina em .vcf");
    ps.length > 1 ? telaMarcar(ps) : telaRevisar(ps);
  };
  folha("", el("h2", { textContent: "Trazer dos contatos" }),
    IPHONE ? passos("Abra o app Contatos e toque em Listas, no alto da tela", "Segure o dedo em “Todos os Contatos” e toque em Exportar", "Toque em Salvar em Arquivos e em Salvar", "Volte aqui e toque no botão verde. O arquivo termina em .vcf")
      : passos("Abra os contatos e escolha Exportar", "Salve o arquivo .vcf", "Volte aqui e escolha o arquivo"),
    el("p", { textContent: "Você marca só quem vai convidar. O resto da agenda não sai do seu celular." }),
    b, arq, opcao("Voltar", telaNovo));
}

function lerVcf(t) {
  const deQP = (v, l) => { if (!/QUOTED-PRINTABLE/i.test(l)) return v; try { return decodeURIComponent(v.replace(/%/g, "%25").replace(/=([0-9A-F]{2})/gi, "%$1")); } catch (_) { return v; } };
  const vistos = new Set();
  // Fotos primeiro: a agenda do iPhone traz todas dentro do arquivo e não servem aqui.
  t = t.replace(/^(?:item\d+\.)?(?:PHOTO|LOGO|KEY)[^\r\n]*(?:\r?\n[ \t][^\r\n]*)*/gim, "");
  // Android antigo quebra nomes com "=" no fim da linha.
  if (/QUOTED-PRINTABLE/i.test(t)) t = t.replace(/^[^\r\n]*QUOTED-PRINTABLE[^\r\n]*?(?:=\r?\n[^\r\n]*?)*$/gim, l => l.replace(/=\r?\n/g, ""));
  return t.replace(/\r?\n[ \t]/g, "").split(/BEGIN:VCARD/i).slice(1).map(v => {
      const campo = n => { const m = v.match(new RegExp("^(?:item\\d+\\.)?(" + n + "[^:\\r\\n]*):(.*)$", "im")); return m ? deQP(m[2].trim(), m[1]) : ""; };
      const tels = [...v.matchAll(/^(?:item\d+\.)?TEL[^:\r\n]*:(.*)$/gim)].map(m => m[1]);
      return { nome: capricho((campo("FN") || campo("N").split(";").slice(0, 2).reverse().join(" ")).replace(/\\([,;])/g, "$1").trim()), telefone: melhorFone(tels) };
    }).filter(p => { const k = norm(p.nome); if (!k || vistos.has(k)) return false; return vistos.add(k); }).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

// O arquivo traz a agenda inteira: ela procura e marca só quem vai convidar.
function telaMarcar(ps) {
  const marcados = new Set(), busca = el("input", { className: "campo", type: "search", placeholder: "Procurar um nome", ariaLabel: "Procurar um nome" });
  const lista = el("div", { className: "marcar" });
  const b = grande("Continuar", "verde", () => telaRevisar([...marcados])); b.disabled = true;
  const pintar = () => lista.replaceChildren(...ps.filter(p => norm(p.nome).includes(norm(busca.value))).slice(0, 200).map(p => {
    const x = el("button", { type: "button", className: "quem-vai verde", textContent: p.nome, onclick: () => {
      marcados.has(p) ? marcados.delete(p) : marcados.add(p);
      x.setAttribute("aria-pressed", marcados.has(p));
      b.disabled = !marcados.size; b.textContent = marcados.size ? `Continuar com ${marcados.size}` : "Continuar";
    } });
    x.setAttribute("aria-pressed", marcados.has(p)); return x;
  }));
  busca.oninput = pintar; pintar();
  folha(`${ps.length} contatos`, el("h2", { textContent: "Quem você vai convidar?" }), busca, lista, el("div", { className: "preso" }, b));
}

// "Zé Encanador" vira "José Silva" antes de entrar no convite.
function telaRevisar(ps) {
  const entrada = (valor, dica, rotulo, tipo) => el("input", { className: "campo" + (tipo === "tel" ? " tel" : ""), type: tipo || "text", value: valor, placeholder: dica, ariaLabel: rotulo, autocomplete: "off", autocapitalize: "words", maxLength: 80 });
  const linhas = ps.map(p => ({ nome: entrada(p.nome, "Nome da pessoa", "Nome no convite"), tel: entrada(verFone(p.telefone), "Sem número. WhatsApp com DDD", "WhatsApp de " + p.nome, "tel"), junto: [] }));
  const ok = x => x.value.trim().length > 1, limpo = x => capricho(x.value.replace(/\s+/g, " ").trim());
  const b = grande("", "verde", () => {
    const ruim = linhas.find(l => ok(l.nome) && l.tel.value.trim() && !fone(l.tel.value));
    if (ruim) { avisar("Confira o número de " + ruim.nome.value); ruim.tel.focus(); return; }
    const vistos = new Set();
    adicionar(linhas.filter(l => ok(l.nome)).map(l => ({ nome: limpo(l.nome), telefone: fone(l.tel.value), junto: l.junto.filter(ok).map(limpo) })).filter(p => { const k = norm(p.nome); if (vistos.has(k)) return false; return vistos.add(k); }), b);
  });
  const pintar = () => {
    const vale = linhas.filter(l => ok(l.nome)), n = vale.reduce((t, l) => t + 1 + l.junto.filter(ok).length, 0);
    b.disabled = !n; b.textContent = n === 1 ? "Adicionar 1 pessoa" : `Adicionar ${n} pessoas`;
    for (const l of linhas) {
      const nomes = [l.nome, ...l.junto].filter(ok).map(x => ({ nome: limpo(x) }));
      l.previa.hidden = nomes.length < 2; l.previa.textContent = nomes.length > 1 ? `No convite: “Ei, ${chamar(nomes)}!”` : "";
    }
  };
  const tirar = (rotulo, onclick) => el("button", { type: "button", className: "x", textContent: "×", ariaLabel: rotulo, onclick });
  const caixa = el("div", { className: "revisar" }, ...linhas.map(l => {
    l.nome.oninput = pintar;
    l.previa = el("p", { className: "previa" });
    const lugar = el("div", { className: "juntos" });
    const mais = el("button", { type: "button", className: "mais-um", textContent: "+ Alguém vai junto", onclick: () => {
      const x = entrada("", "Nome de quem vai junto", "Nome de quem vai junto"); x.oninput = pintar;
      const par = el("div", {}, x, tirar("Tirar quem vai junto", () => { l.junto.splice(l.junto.indexOf(x), 1); par.remove(); mais.hidden = false; pintar(); }));
      l.junto.push(x); lugar.append(par); mais.hidden = l.junto.length >= JUNTO.length; x.focus();
    } });
    const linha = el("section", {}, el("div", {}, l.nome, tirar("Tirar " + l.nome.value, () => { l.nome.value = l.tel.value = ""; l.junto.length = 0; linha.remove(); pintar(); })), l.tel, lugar, l.previa, mais);
    return linha;
  }));
  pintar();
  const sem = ps.filter(p => !p.telefone).length;
  const falta = sem && sem === ps.length && TEM_AGENDA ? "Os números não vieram. Na janela dos contatos, deixe “Telefone” marcado, no alto da tela."
    : sem === 1 ? "1 contato veio sem número." : `${sem} contatos vieram sem número.`;
  folha("", el("h2", { textContent: "Confira os convidados" }), el("p", { textContent: "Os nomes aparecem assim no convite. Toque para corrigir." }),
    sem ? el("p", { className: "falta", textContent: falta }) : null, caixa, el("div", { className: "preso" }, b));
}

async function adicionar(pessoas, botao) {
  if (!pessoas.length) return;
  if (botao) { botao.disabled = true; botao.textContent = "Salvando…"; }
  const r = await pedir("importar", { pessoas });
  if (!r) { if (botao) { botao.disabled = false; botao.textContent = "Tentar de novo"; } return; }
  dados = r.convidados; desenhar();
  const nomes = new Set(pessoas.map(p => norm(p.nome)));
  const ids = dados.filter(c => nomes.has(norm(c.nome)) && naoEnviado(c)).map(c => c.id);
  folha("", el("h2", { textContent: r.novos === 1 ? "1 pessoa entrou na lista" : `${r.novos} pessoas entraram na lista` }),
    r.repetidos ? el("p", { textContent: r.repetidos === 1 ? "1 já estava lá." : `${r.repetidos} já estavam lá.` }) : null,
    ids.length && grande("Enviar os convites agora", "verde", () => telaEnviar(ids, 0)),
    opcao("Enviar depois", () => $("folha").close()));
}

function telaLista() {
  const t = el("textarea", { className: "campo", placeholder: "Ana Souza\nPedro Lima" });
  t.setAttribute("aria-label", "Nomes, um por linha");
  let escola = false;
  const b = grande("Adicionar", "verde", () => adicionar(separar(t.value).map(p => escola ? { ...p, junto: [ACOMP] } : p), b));
  const marca = el("button", { type: "button", className: "quem-vai verde", textContent: "É a lista da escola: cada criança com 1 acompanhante", onclick: () => { escola = !escola; marca.setAttribute("aria-pressed", escola); t.oninput(); } });
  marca.setAttribute("aria-pressed", false);
  b.disabled = true;
  t.oninput = () => { const n = separar(t.value).length; b.disabled = !n; b.textContent = n ? `Adicionar ${n} ${escola ? (n === 1 ? "criança" : "crianças") : n === 1 ? "pessoa" : "pessoas"}` : "Adicionar"; };
  folha("", el("h2", { textContent: "Cole a lista aqui" }), el("p", { textContent: "Um nome em cada linha. Telefone e quem vai junto são opcionais: Ana Souza; 13 99999-0000; com Carlos; com Marta" }), t, marca, b);
}

// Aceita o número do jeito que estiver salvo no celular. Sem DDD, usa o 13 (Baixada Santista).
const DDD = "13";
const fone = t => {
  const cru = String(t || "").trim(); let d = cru.replace(/\D/g, "");
  if (/^(\+|00)/.test(cru)) { d = d.replace(/^00/, ""); if (!d.startsWith("55")) return d.length >= 12 && d.length <= 15 ? d : ""; } // outro país; com até 11 dígitos a planilha confundiria com número daqui
  else if (d.startsWith("0")) { d = d.replace(/^0+/, ""); if (d.length === 12 || d.length === 13) d = d.slice(2); } // 0 + operadora + DDD
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) d = d.slice(2);
  if (d.length === 8 || d.length === 9) d = DDD + d;
  if (d.length === 10 && /[6-9]/.test(d[2])) d = d.slice(0, 2) + "9" + d.slice(2); // celular antigo, sem o nono dígito
  return d.length === 10 || d.length === 11 ? "55" + d : "";
};
const melhorFone = ts => { const v = [...(ts || [])].map(fone).filter(Boolean); return v.find(x => /^55\d\d9\d{8}$/.test(x)) || v[0] || ""; };
const verFone = t => /^55\d{10,11}$/.test(t || "") ? `(${t.slice(2, 4)}) ${t.slice(4, -4)}-${t.slice(-4)}` : t ? "+" + t : "";
// "maria da silva" ou "MARIA DA SILVA" viram "Maria da Silva"; nome já escrito certo não muda.
const capricho = n => n !== n.toLowerCase() && n !== n.toUpperCase() ? n
  : n.toLowerCase().split(" ").map((p, i) => i && /^(de|da|do|das|dos|e)$/.test(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)).join(" ");
// "com Marta", "namorada Bia", "pai: Carlos"
const PREFIXO = /^\s*(?:com|pai|m[aã]e|namorad[oa]|noiv[oa]|marido|espos[oa]|mulher|companheir[oa]|parceir[oa]|filh[oa]|irm[aã]o?|av[oóô])(?:\s*:\s*|\s+)(.+)$/i;
function separar(texto) {
  const vistos = new Set(), letra = /[a-zà-ÿ]/i;
  const celulas = cs => {
    const junto = cs.map(x => x.trim().match(PREFIXO)).filter(Boolean).map(m => m[1]);
    return { nome: cs.find(x => letra.test(x) && !PREFIXO.test(x)) || "", telefone: cs.filter(x => !letra.test(x)).map(fone).find(Boolean) || "", junto: junto.slice(0, JUNTO.length) };
  };
  return texto.split(/\r?\n/).flatMap(l => {
    const cs = l.split(/[;\t]/);
    if (cs.length > 1) return [celulas(cs)];
    const vs = l.split(",");
    if (vs.length > 1) return vs.some(x => PREFIXO.test(x) || !letra.test(x) && fone(x)) ? [celulas(vs)] : vs.map(nome => ({ nome, telefone: "" }));
    const m = l.match(/^(.*[a-zà-ÿ][^\d+(]*)([+(]?\d[\d\s().-]{7,})$/i);
    return [m && fone(m[2]) ? { nome: m[1], telefone: fone(m[2]) } : { nome: l, telefone: "" }];
  }).map(p => ({ ...p, nome: p.nome.replace(/["*_]/g, "").replace(/^[^a-zà-ÿ]+/i, "").replace(/[\s:–-]+$/, "").replace(/\s+/g, " ").trim().slice(0, 80) }))
    .map(p => ({ ...p, nome: capricho(p.nome), junto: (p.junto || []).map(capricho) }))
    .filter(({ nome }) => { const k = norm(nome); if (k.length < 2 || /^(nomes?|convidad[oa]s?|nome completo)$/.test(k) || vistos.has(k)) return false; return vistos.add(k); });
}

/* ---------- Enviar, um por vez ---------- */
$("fila").onclick = () => telaEnviar(dados.filter(naoEnviado).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")).map(c => c.id), 0);

function telaEnviar(ids, i, avulso, enviado) {
  const c = achar(ids[i]);
  if (!c) return i < ids.length ? telaEnviar(ids, i + 1, avulso) : telaFim();
  const ultimo = i + 1 >= ids.length, prox = achar(ids[i + 1]);
  const adiante = () => ultimo ? telaFim() : telaEnviar(ids, i + 1);
  const conta = ids.length > 1 ? `${i + 1} de ${ids.length}` : "";
  if (enviado) return folha(conta,
    el("h2", { textContent: c.nome }), el("p", { className: "certo", textContent: "Marquei como enviado" }),
    avulso ? grande("Convidar outra pessoa", "verde", telaNovo) : grande(ultimo || !prox ? "Terminar" : `Próximo: ${prox.nome}`, "verde", adiante),
    botaoZap(c, "Não foi? Mandar de novo", "", () => {}));
  folha(conta,
    el("h2", { textContent: chamar(pessoasDe(c)) }),
    el("p", { textContent: c.telefone ? `Vai direto para ${verFone(c.telefone)}. É só enviar.` : "O WhatsApp abre com a mensagem pronta. Escolha o contato e envie." }),
    botaoZap(c, "Enviar no WhatsApp", "verde", () => telaEnviar(ids, i, avulso, true)),
    el("div", { className: "par" }, opcaoFamilia(c, () => telaEnviar(ids, i, avulso)), opcao("Nome e WhatsApp", () => telaNome(c, () => telaEnviar(ids, i, avulso)))),
    !avulso && opcao("Pular", adiante));
}
function telaFim() {
  const n = dados.filter(naoEnviado).length;
  folha("", el("h2", { textContent: n ? "Pronto por agora!" : "Todos os convites foram enviados!" }),
    el("p", { textContent: n ? (n === 1 ? "Ainda falta enviar 1 convite." : `Ainda falta enviar ${n} convites.`) : "Agora é só esperar as respostas aparecerem aqui." }),
    grande("Ver a lista", "verde", () => $("folha").close()));
}

/* ---------- Lembrar todo mundo ---------- */
$("lembrar").onclick = () => lembrarTodos();
const lembreteLista = () => `🌊 Tudo pronto para o mergulho: é ${quando()} o *aniversário de 6 anos do Pedro*, às 19h30! 🐠🎉\n\n${comoChegar}\n\nTe esperamos lá! 💛`;

// Uma mensagem só, pela lista de transmissão do WhatsApp.
function lembrarTodos() {
  if (!quando()) return folha("", el("h2", { textContent: "Ainda não é hora" }), el("p", { textContent: "Este botão libera na véspera e no dia da festa. Até lá, vá montando a lista de transmissão no WhatsApp." }),
    grande("Como montar a lista", "ciano", telaMontar), opcao("Fechar", () => $("folha").close()));
  const caixa = el("textarea", { className: "campo recado", value: lembreteLista(), readOnly: true, ariaLabel: "Mensagem do lembrete" });
  folha("", el("h2", { textContent: "Lembrar todo mundo" }), el("p", { textContent: "Copie e cole na sua lista de transmissão." }), caixa,
    grande("Copiar mensagem", "verde", async () => await copiar(caixa) ? telaColar() : avisar("Segure o dedo no texto e toque em Copiar")),
    el("div", { className: "par" }, opcao("Como montar a lista", telaMontar), opcao("Mandar um por um", umPorUm)));
}
// Dois caminhos: alguns navegadores só aceitam um deles.
async function copiar(caixa) {
  caixa.focus({ preventScroll: true }); caixa.select(); caixa.setSelectionRange(0, caixa.value.length);
  try { if (document.execCommand("copy")) return true; } catch (_) {}
  try { await navigator.clipboard.writeText(caixa.value); return true; } catch (_) { return false; }
}
const passos = (...ts) => el("ol", { className: "passos" }, ...ts.map(textContent => el("li", { textContent })));
function telaColar() {
  folha("", el("h2", { textContent: "Mensagem copiada!" }),
    passos("Abra o WhatsApp", "Entre na sua lista da festa", "Segure o dedo onde escreve e toque em Colar", "Envie"),
    grande("Já mandei", "verde", () => { $("folha").close(); avisar("Boa! Lembrete enviado"); }), opcao("Copiar de novo", lembrarTodos));
}
function telaMontar() {
  const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent);
  folha("", el("h2", { textContent: "Montar a lista de transmissão" }),
    passos("Abra o WhatsApp, na tela das conversas", iphone ? "Procure por Listas de transmissão e toque em Nova lista" : "Toque nos três pontinhos, depois em Listas de transmissão e crie uma nova", "Marque quem vai à festa (cabem até 256)", "Toque em Criar"),
    el("p", { textContent: "Só recebe quem tem o seu número salvo. Para os outros, use Mandar um por um." }),
    grande("Ver quem vai", "verde", () => { filtro = "sim"; desenhar(); $("folha").close(); }), opcao("Voltar", lembrarTodos));
}
function umPorUm() {
  const ids = paraLembrar().map(c => c.id);
  if (!ids.length) return folha("", el("h2", { textContent: "Ninguém para lembrar" }), el("p", { textContent: "Quem confirmou já recebeu o lembrete." }), grande("Ver a lista", "ciano", () => $("folha").close()));
  telaAviso("lembrete", ids, 0);
}
/* ---------- Um por um: lembrete ou cobrança ---------- */
const AVISOS = {
  lembrete: { titulo: c => `Lembrar ${c.nome}`, texto: () => `A mensagem já diz que a festa é ${quando()} e leva os links do Waze e do Uber.`, feito: "Marquei como lembrado", fim: "Lembretes prontos!", fecho: "Agora é só curtir a festa." },
  cobranca: { titulo: c => `Cobrar ${c.nome}`, texto: () => "Vai uma mensagem simpática, com o link do convite.", feito: "Marquei como cobrado", fim: "Todo mundo cobrado!", fecho: "Se alguém não responder, o botão volta em 3 dias." }
};
$("cobrar").onclick = () => telaCobrar();
function telaCobrar() {
  const ids = paraCobrar().map(c => c.id);
  if (ids.length) return telaAviso("cobranca", ids, 0);
  const esperando = dados.filter(c => c.enviadoEm && tem(c, "pendente")).length;
  folha("", el("h2", { textContent: "Ninguém para cobrar agora" }),
    el("p", { textContent: esperando ? "Quem não respondeu entra aqui 3 dias depois do convite ou da última cobrança. Para cobrar antes, toque no nome da pessoa." : "Todo mundo que recebeu o convite já respondeu." }),
    grande("Entendi", "ciano", () => $("folha").close()));
}
function telaAviso(tipo, ids, i, enviado) {
  const c = achar(ids[i]), v = AVISOS[tipo];
  if (i >= ids.length) return folha("", el("h2", { textContent: v.fim }), el("p", { textContent: v.fecho }), grande("Ver a lista", "ciano", () => $("folha").close()));
  if (!c) return telaAviso(tipo, ids, i + 1);
  const prox = achar(ids[i + 1]), adiante = () => telaAviso(tipo, ids, i + 1), conta = ids.length > 1 ? `${i + 1} de ${ids.length}` : "";
  if (enviado) return folha(conta, el("h2", { textContent: c.nome }), el("p", { className: "certo", textContent: v.feito }),
    grande(prox ? `Próximo: ${prox.nome}` : "Terminar", "verde", adiante), botaoZap(c, "Não foi? Mandar de novo", "", () => {}, tipo));
  folha(conta, el("h2", { textContent: v.titulo(c) }), el("p", { textContent: v.texto() }),
    botaoZap(c, "Enviar no WhatsApp", "verde", () => telaAviso(tipo, ids, i, true), tipo), opcao("Pular", adiante));
}

/* ---------- Uma pessoa ---------- */
function telaPessoa(id) {
  const c = achar(id);
  if (!c) return $("folha").close();
  const ps = pessoasDe(c), um = ps.length === 1;
  const marcar = (p, status, rotulo, cor) => {
    const b = opcao(rotulo, () => {
      c[p.campo] = p.status === status ? "pendente" : status;
      pedir("status", { id, quem: p.quem, status: c[p.campo] }).then(r => { if (!r) pedir("listar", {}, true); });
      desenhar();
      const y = $("folha").scrollTop; telaPessoa(id); $("folha").scrollTop = y;
    }, cor);
    b.setAttribute("aria-pressed", p.status === status);
    b.setAttribute("aria-label", `${p.nome}: ${rotulo}`);
    return b;
  };
  const texto = ps.every(p => p.status === "pendente") ? (c.enviadoEm ? "Recebeu o convite e ainda não respondeu" : "Ainda não recebeu o convite")
    : um ? (c.status === "sim" ? "Confirmou que vai" : "Avisou que não vai") : "Veja abaixo quem vai";
  folha("", el("h2", { textContent: c.nome }), el("p", { textContent: texto + (c.telefone ? ". " + verFone(c.telefone) : "") }),
    ...(c.enviadoEm && tem(c, "pendente")
      ? [botaoZap(c, "Cobrar resposta", "verde", () => telaPessoa(id), "cobranca"), botaoZap(c, "Mandar o convite de novo", "", () => telaPessoa(id))]
      : [botaoZap(c, c.enviadoEm ? "Mandar de novo" : "Enviar no WhatsApp", "verde", () => telaPessoa(id))]),
    um && el("h3", { textContent: "Falou com você? Marque aqui" }),
    ...ps.flatMap(p => [!um && el("h3", { className: "pessoa", textContent: p.nome }),
      el("div", { className: "par" }, marcar(p, "sim", "Vai", "verde"), marcar(p, "nao", "Não vai", "rosa")),
      !p.acomp && p.status !== "nao" && chaveMenor(isento(c, p), v => marcarMenor(c, p.quem, v))]),
    el("div", { className: "par", style: "margin-top:.7rem" }, opcaoFamilia(c, () => telaPessoa(id)), opcao("Nome e WhatsApp", () => telaNome(c, () => telaPessoa(id)))),
    opcao("Tirar da lista", () => telaTirar(c), "perigo"));
}

// Escola: o nome do acompanhante vem de quem confirma. Aqui é só para corrigir.
function telaAcomp(c, voltar) {
  const nome = el("input", { className: "campo", value: c.acomp || "", placeholder: "Nome do acompanhante", ariaLabel: "Nome do acompanhante", autocomplete: "off", autocapitalize: "words", maxLength: 60 });
  const b = el("button", { type: "submit", className: "grande verde", textContent: "Salvar" });
  const f = el("form", {}, nome, b);
  f.onsubmit = async e => {
    e.preventDefault();
    const novo = capricho(nome.value.replace(/\s+/g, " ").trim());
    if (novo.length < 2) return avisar("Escreva o nome do acompanhante");
    b.disabled = true; b.textContent = "Salvando…";
    const r = await pedir("acomp", { id: c.id, nome: novo });
    if (!r) { b.disabled = false; b.textContent = "Salvar"; return; }
    dados = r.convidados; desenhar(); voltar();
  };
  folha("", el("h2", { textContent: `Quem acompanha ${c.nome}?` }), el("p", { textContent: "Quem confirma já escreve esse nome no convite." }), f, opcao("Voltar", voltar));
}
const opcaoFamilia = (c, voltar) => daEscola(c) ? opcao("Nome do acompanhante", () => telaAcomp(c, voltar)) : opcao(pessoasDe(c).length > 1 ? "Mudar quem vai junto" : "Quem vai junto?", () => telaFamilia(c, voltar));
function telaFamilia(c, voltar) {
  const campo = (rotulo, value) => el("input", { className: "campo", value: value || "", placeholder: rotulo, ariaLabel: rotulo, autocomplete: "off", autocapitalize: "words", maxLength: 80 });
  // Cada campo tem seu lugar fixo: corrigir um nome não mexe na resposta de ninguém.
  const campos = [], caixa = el("div", { style: "display:grid;gap:.6rem" });
  const mais = opcao("Adicionar mais uma pessoa", () => { abrirCampo().focus(); });
  const abrirCampo = () => { const x = campo("Nome da pessoa", c[JUNTO[campos.length]]); campos.push(x); caixa.append(x); mais.hidden = campos.length >= JUNTO.length; return x; };
  const ultimo = JUNTO.reduce((n, q, i) => c[q] ? i + 1 : n, 0);
  do abrirCampo(); while (campos.length < ultimo);
  const b = el("button", { type: "submit", className: "grande verde", textContent: "Salvar" });
  const f = el("form", {}, caixa, mais, b);
  f.onsubmit = async e => {
    e.preventDefault();
    const junto = campos.map(x => capricho(x.value.trim()));
    b.disabled = true; b.textContent = "Salvando…";
    const r = await pedir("familia", { id: c.id, junto });
    if (!r) { b.disabled = false; b.textContent = "Salvar"; return; }
    dados = r.convidados; desenhar();
    const repetido = dados.find(x => x.id !== c.id && junto.some(n => n && norm(n) === norm(x.nome)));
    if (repetido) avisar(repetido.nome + " também está na lista sozinho e conta duas vezes");
    voltar();
  };
  folha("", el("h2", { textContent: `Quem vai junto com ${c.nome}?` }), el("p", { textContent: "Namorada, marido, a família, quem for. Todos entram no mesmo convite e contam como convidados." }), f, opcao("Voltar", voltar));
  if (!ultimo) campos[0].focus();
}

function telaNome(c, voltar) {
  const nome = el("input", { className: "campo", value: c.nome, autocapitalize: "words", maxLength: 80 });
  nome.setAttribute("aria-label", "Nome");
  const b = el("button", { type: "submit", className: "grande verde", textContent: "Salvar" });
  const tel = el("input", { className: "campo", type: "tel", value: verFone(c.telefone), placeholder: "WhatsApp com DDD", ariaLabel: "WhatsApp" });
  const f = el("form", {}, nome, tel, b);
  f.onsubmit = async e => {
    e.preventDefault();
    if (tel.value.trim() && !fone(tel.value)) { avisar("Confira o número, com DDD"); tel.focus(); return; }
    const novo = capricho(nome.value.trim());
    if (novo.length < 2) return avisar("Escreva o nome da pessoa");
    b.disabled = true; b.textContent = "Salvando…";
    const r = await pedir("editar", { id: c.id, nome: novo, telefone: fone(tel.value) });
    if (r) { dados = r.convidados; desenhar(); const x = achar(c.id); if (x) Object.assign(c, x); voltar(); }
    else { b.disabled = false; b.textContent = "Salvar"; }
  };
  folha("", el("h2", { textContent: "Nome no convite e WhatsApp" }), f, opcao("Voltar", voltar));
}

function telaTirar(c) {
  const b = grande("Sim, tirar da lista", "rosa", async () => {
    b.disabled = true; b.textContent = "Tirando…";
    const r = await pedir("remover", { id: c.id });
    if (!r) { b.disabled = false; b.textContent = "Tentar de novo"; return; }
    dados = r.convidados; desenhar(); $("folha").close(); avisar(c.nome + " saiu da lista");
  });
  folha("", el("h2", { textContent: `Tirar ${c.nome} da lista?` }), el("p", { textContent: "O link do convite para de funcionar." }), grande("Não, deixar na lista", "ciano", () => telaPessoa(c.id)), b);
}

/* ---------- Mais opções ---------- */
$("mais").onclick = () => folha("", el("h2", { textContent: "Mais opções" }),
  opcao("Colar uma lista de nomes", telaLista), opcao("Marcar menores de 6 anos", telaMenores), opcao("Cobrar quem não respondeu", telaCobrar), opcao("Lembrar todo mundo", () => lembrarTodos()), opcao("Baixar a lista em planilha", baixar), opcao("Sair do painel", () => sair()), el("p", { textContent: "Versão " + ((document.querySelector("script[src*='painel.js']") || { src: "" }).src.split("v=")[1] || "de teste") }));

function baixar() {
  const rot = { sim: "Vai", nao: "Não vai", pendente: "Sem resposta" };
  const cel = v => '"' + String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"';
  const quem = { eu: "Convidado" };
  const linhas = [["Nome", "Quem é", "Convite de", "Resposta", "WhatsApp", "Respondeu em", "Link do convite", "Pagante"],
    ...dados.flatMap(c => pessoasDe(c).map(p => [p.nome, p.acomp ? "Acompanhante" : quem[p.quem] || "Vai junto", c.nome, rot[p.status], c.telefone, c.respondeuEm ? new Date(c.respondeuEm).toLocaleString("pt-BR") : "", linkDe(c), isento(c, p) ? "Não, menos de 6 anos" : "Sim"]))];
  const a = el("a", { href: URL.createObjectURL(new Blob(["\ufeff" + linhas.map(l => l.map(cel).join(";")).join("\r\n")], { type: "text/csv" })), download: "convidados-6-anos-do-pedro.csv" });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// Respostas novas chegam sozinhas: a cada 30 s e sempre que ela volta para a tela.
const atualizar = () => { if (token && !$("painel").hidden && !document.hidden && !ocupado && !$("folha").open) pedir("listar", {}, true); };
setInterval(atualizar, 30000);
document.addEventListener("visibilitychange", atualizar);
$("folha").addEventListener("close", atualizar);

try { token = localStorage.getItem(CHAVE); } catch (_) {}
if (token) abrir().then(ok => { if (!ok && token) falha(ERROS.rede); });
