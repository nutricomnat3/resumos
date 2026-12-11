// script.js

const WHATSAPP = "5581995101122";

let produtos = [];
let filtroAtual = "todos";
const selecionados = new Set(); // labels dos itens adicionados ao pedido
const CHAVE_PEDIDO = "resunutri-pedido";
let amostrasAbertas = [];
let amostraAtual = 0;

console.log("Resunutri - V.20261210.8");

const $ = id => document.getElementById(id);
const moeda = valor => valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const buscarProduto = label => produtos.find(p => p.label === label);
const normalizar = texto => texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const itensSelecionados = () => produtos.filter(p => selecionados.has(p.label));
const totalPedido = () => itensSelecionados().reduce((soma, p) => soma + p.price, 0);

fetch("src/data/data.json")
  .then(response => response.json())
  .then(data => {
    produtos = data.resumos;
    calcularValorDosCombos();
    restaurarPedido();
    renderCombos();
    atualizarSetas();
    atualizarTela();
    renderCatalogo();
  });

// Materiais individuais que fazem parte de um combo
const itensDoCombo = combo => (combo.includes || []).map(buscarProduto).filter(p => p && p.type !== "combo");

// O valor riscado do combo é a soma dos preços atuais de cada material
function calcularValorDosCombos() {
  produtos.filter(p => p.type === "combo").forEach(combo => {
    const soma = itensDoCombo(combo).reduce((total, p) => total + p.price, 0);
    combo.price_from = Math.round(soma * 100) / 100;
  });
}

// ---------- Pedido salvo no navegador ----------

function restaurarPedido() {
  try {
    JSON.parse(localStorage.getItem(CHAVE_PEDIDO) || "[]")
      .filter(buscarProduto) // ignora materiais que saíram do catálogo
      .forEach(label => selecionados.add(label));
  } catch {
    // navegador sem armazenamento: o site segue funcionando sem salvar
  }
}

function salvarPedido() {
  try {
    localStorage.setItem(CHAVE_PEDIDO, JSON.stringify([...selecionados]));
  } catch {
    // idem
  }
}

// ---------- Cards ----------

function criarCard(produto) {
  const card = document.createElement("article");
  card.className = `card-produto ${produto.type === "combo" ? "combo" : ""}`;
  card.innerHTML = `
    <button type="button" class="card-cover" data-detalhes="${produto.label}">
      <img src="${produto.image}" alt="Ver detalhes de ${produto.title}" loading="lazy">
    </button>
    <div class="card-info">
      ${produto.lancamento ? `<span class="badge-lancamento">Lançamento</span>` : ""}
      <h3>${produto.title}</h3>
      <p class="card-price">
        <s>${moeda(produto.price_from)}</s>
        <strong>${moeda(produto.price)}</strong>
      </p>
      <button type="button" class="btn-preview" data-detalhes="${produto.label}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>
        ${produto.type === "combo" ? "Ver o que vem" : produto.amostras ? "Ver por dentro" : "Ver detalhes"}
      </button>
      <button type="button" class="btn-add" data-add="${produto.label}"></button>
    </div>
  `;
  atualizarBotao(card.querySelector("[data-add]"), produto.label);
  return card;
}

function renderCombos() {
  $("combo-list").replaceChildren(...produtos.filter(p => p.type === "combo").map(criarCard));
}

function renderCatalogo() {
  const busca = normalizar($("search-input").value.trim());

  const visiveis = produtos.filter(p => {
    // A busca procura em todo o catálogo, independente do filtro
    if (busca) return normalizar(p.title).includes(busca);
    if (filtroAtual === "todos") return p.type !== "combo";
    if (filtroAtual === "lancamento") return p.lancamento;
    if (filtroAtual === "combo") return p.type === "combo";
    return p.area === filtroAtual;
  });

  $("resumos-list").replaceChildren(...visiveis.map(criarCard));
  $("empty-message").hidden = visiveis.length > 0;

  const area = busca ? null : document.querySelector(`.area-card[data-filter="${filtroAtual}"] strong`);
  $("filter-status").hidden = !area;
  $("filter-status").textContent = area ? `Mostrando: ${area.textContent}` : "";
}

// ---------- Seleção ----------

function atualizarBotao(botao, label) {
  const adicionado = selecionados.has(label);
  botao.dataset.add = label;
  botao.textContent = adicionado ? "✓ Adicionado" : "Adicionar";
  botao.classList.toggle("added", adicionado);
  botao.setAttribute("aria-pressed", adicionado);
}

function alternarProduto(label) {
  if (!selecionados.delete(label)) selecionados.add(label);
  atualizarTela();
}

function atualizarTela() {
  salvarPedido();
  document.querySelectorAll("[data-add]").forEach(botao => atualizarBotao(botao, botao.dataset.add));

  const quantidade = selecionados.size;
  $("cart-bar").hidden = quantidade === 0;
  document.body.classList.toggle("has-cart", quantidade > 0);
  $("cart-count").textContent = quantidade === 1 ? "1 item" : `${quantidade} itens`;
  $("total").textContent = moeda(totalPedido());
}

// Itens que já fazem parte de algum combo selecionado
function itensRepetidos() {
  const repetidos = new Set();
  itensSelecionados().forEach(combo => {
    (combo.includes || [])
      .filter(label => selecionados.has(label))
      .forEach(label => repetidos.add(label));
  });
  return [...repetidos];
}

// ---------- Detalhes ----------

function abrirDetalhes(label) {
  const produto = buscarProduto(label);
  $("resumoModalLabel").textContent = produto.title;
  $("detail-image").src = produto.image;
  $("detail-image").alt = produto.title;
  $("detail-description").textContent = produto.description;
  $("detail-from").textContent = moeda(produto.price_from);
  $("detail-price").textContent = moeda(produto.price);
  atualizarBotao($("detail-add"), label);

  const itens = itensDoCombo(produto);
  $("detail-combo").hidden = itens.length === 0;

  const amostras = produto.amostras || [];
  amostrasAbertas = amostras;
  $("detail-samples").hidden = amostras.length === 0;
  $("sample-list").innerHTML = amostras
    .map((src, i) => `<button type="button" data-amostra="${i}"><img src="${src}" alt="Ampliar página ${i + 1} de ${produto.title}" loading="lazy"></button>`)
    .join("");

  const temExtra = itens.length > 0 || amostras.length > 0;
  $("detail-more").hidden = !temExtra;
  $("detail-more-text").textContent = itens.length ? "Ver o que vem no combo" : "Ver páginas por dentro";
  document.querySelector("#resumoModal .detail").classList.toggle("has-more", temExtra);
  $("detail-combo-title").textContent = `O que vem no combo (${itens.length} materiais)`;
  $("detail-combo-list").innerHTML = itens
    .map(p => `<li><span>${p.title}</span><span>${moeda(p.price)}</span></li>`)
    .join("");
  $("detail-savings").textContent =
    `Separados: ${moeda(produto.price_from)}. No combo você economiza ${moeda(produto.price_from - produto.price)}.`;
  bootstrap.Modal.getOrCreateInstance($("resumoModal")).show();
}

// ---------- Pedido ----------

function renderPedido() {
  const itens = itensSelecionados();

  $("order-list").innerHTML = itens.map(p => `
    <li>
      <span>${p.title}</span>
      <span class="order-price">${moeda(p.price)}</span>
      <button type="button" class="order-remove" data-remover="${p.label}" aria-label="Remover ${p.title}">&times;</button>
    </li>
  `).join("");

  const totalDe = itens.reduce((soma, p) => soma + p.price_from, 0);
  $("order-discount").textContent = moeda(totalDe - totalPedido());
  $("order-total").textContent = moeda(totalPedido());

  const repetidos = itensRepetidos();
  $("duplicate-warning").hidden = repetidos.length === 0;
  $("duplicate-text").textContent =
    `Já incluídos em um combo do seu pedido: ${repetidos.map(l => buscarProduto(l).title.replace(/.$/, "")).join("; ")}.`;
}

function abrirPedido() {
  renderPedido();
  bootstrap.Modal.getOrCreateInstance($("pedidoModal")).show();
}

function montarMensagem() {
  const formaPagamento = document.querySelector('input[name="formaPagamento"]:checked').value;
  const parcelas = formaPagamento === "Cartão de Crédito" ? ` (${$("qtdParcelas").value}x)` : "";

  const hora = new Date().getHours();
  const saudacao = hora >= 5 && hora < 12 ? "Bom dia!" : hora >= 12 && hora < 18 ? "Boa tarde!" : "Boa noite!";

  return [
    saudacao,
    "",
    "Gostaria de comprar os seguintes materiais ♥:",
    ...itensSelecionados().map(p => `- *${p.title}* - ${moeda(p.price)}`),
    "",
    `Total: ${moeda(totalPedido())}`,
    "",
    `Forma de pagamento escolhida: *${formaPagamento}*${parcelas}`,
    "",
    "OBS: *Não se preocupe, responderei a sua mensagem assim que eu estiver disponível no WhatsApp!* 🌼",
    "",
    "Minhas redes sociais ♥:",
    "*Instagram:* instagram.com/natalyamirandanutri",
    "*TikTok:* tiktok.com/@nutricomnat"
  ].join("\n");
}

function finalizarPedido() {
  gtag("event", "clique_finalizar_pedido", {
    event_category: "pedido",
    event_label: "Botão Finalizar Pedido",
    value: 1
  });

  const url = `https://api.whatsapp.com/send?phone=${WHATSAPP}&text=${encodeURIComponent(montarMensagem())}`;

  // aguarda 500ms para garantir que o GA4 envie o evento
  setTimeout(() => {
    window.location.href = url;
  }, 500);
}

// ---------- Eventos ----------

document.addEventListener("click", event => {
  const alvo = event.target.closest("[data-add], [data-detalhes], [data-remover]");
  if (!alvo) return;

  const { add, detalhes, remover } = alvo.dataset;
  if (add) alternarProduto(add);
  if (detalhes) abrirDetalhes(detalhes);
  if (remover) removerDoPedido([remover]);
});

function removerDoPedido(labels) {
  labels.forEach(label => selecionados.delete(label));
  atualizarTela();
  renderPedido();
  if (selecionados.size === 0) bootstrap.Modal.getInstance($("pedidoModal")).hide();
}

$("detail-more").addEventListener("click", () => {
  const destino = $("detail-combo").hidden ? $("detail-samples") : $("detail-combo");
  destino.scrollIntoView({ behavior: "smooth" });
});

// ---------- Visualizador de amostras ----------

function mostrarAmostra(indice) {
  const total = amostrasAbertas.length;
  amostraAtual = (indice + total) % total;
  $("viewer-image").src = amostrasAbertas[amostraAtual];
  $("viewer-image").alt = `Página de amostra ${amostraAtual + 1} de ${total}`;
  $("viewer-count").textContent = `${amostraAtual + 1} de ${total}`;
  $("viewer-nav").hidden = total < 2;
}

$("sample-list").addEventListener("click", event => {
  const botao = event.target.closest("[data-amostra]");
  if (!botao) return;
  mostrarAmostra(Number(botao.dataset.amostra));
  $("viewer").showModal();
});
$("viewer-prev").addEventListener("click", () => mostrarAmostra(amostraAtual - 1));
$("viewer-next").addEventListener("click", () => mostrarAmostra(amostraAtual + 1));
$("viewer-close").addEventListener("click", () => $("viewer").close());

// A imagem ocupa a tela toda (object-fit: contain), então calculamos onde a página aparece de fato
function cliqueNaPagina(event) {
  const img = $("viewer-image");
  const area = img.getBoundingClientRect();
  const escala = Math.min(area.width / img.naturalWidth, area.height / img.naturalHeight);
  const sobraX = (area.width - img.naturalWidth * escala) / 2;
  const sobraY = (area.height - img.naturalHeight * escala) / 2;
  return event.clientX >= area.left + sobraX && event.clientX <= area.right - sobraX &&
    event.clientY >= area.top + sobraY && event.clientY <= area.bottom - sobraY;
}

// Clicar fora da página fecha a amostra
$("viewer").addEventListener("click", event => {
  if (event.target.closest("button, #viewer-count")) return;
  if (event.target === $("viewer-image") && cliqueNaPagina(event)) return;
  $("viewer").close();
});
// Evita que o Esc feche também a janela de detalhes
$("viewer").addEventListener("keydown", event => event.stopPropagation());
$("remove-duplicates").addEventListener("click", () => removerDoPedido(itensRepetidos()));
$("btn-finalizar").addEventListener("click", abrirPedido);
$("send-order").addEventListener("click", finalizarPedido);
$("search-input").addEventListener("input", renderCatalogo);

function aplicarFiltro(filtro) {
  filtroAtual = filtro;
  $("search-input").value = "";
  document.querySelectorAll("[data-filter]").forEach(botao => {
    botao.classList.toggle("active", botao.dataset.filter === filtro);
    botao.setAttribute("aria-pressed", botao.dataset.filter === filtro);
  });
  renderCatalogo();
}

document.querySelectorAll("[data-filter]").forEach(botao => {
  botao.addEventListener("click", () => {
    const area = botao.classList.contains("area-card");
    // Tocar de novo na área selecionada volta a mostrar tudo
    const limpar = area && botao.classList.contains("active");
    aplicarFiltro(limpar ? "todos" : botao.dataset.filter);
    if (area && !limpar) $("catalogo").scrollIntoView({ behavior: "smooth" });
  });
});

// ---------- Setas dos combos ----------

// Mostra cada seta apenas quando há combos escondidos naquele lado
function atualizarSetas() {
  const lista = $("combo-list");
  $("combo-prev").hidden = lista.scrollLeft <= 4;
  $("combo-next").hidden = lista.scrollLeft + lista.clientWidth >= lista.scrollWidth - 4;
}

function deslizarCombos(direcao) {
  const lista = $("combo-list");
  const passo = lista.firstElementChild.offsetWidth + parseFloat(getComputedStyle(lista).columnGap);
  lista.scrollBy({ left: direcao * passo, behavior: "smooth" });
}

$("combo-prev").addEventListener("click", () => deslizarCombos(-1));
$("combo-next").addEventListener("click", () => deslizarCombos(1));
$("combo-list").addEventListener("scroll", atualizarSetas, { passive: true });
window.addEventListener("resize", atualizarSetas);

document.querySelectorAll('input[name="formaPagamento"]').forEach(radio => {
  radio.addEventListener("change", () => {
    $("parcelas-container").hidden = radio.value !== "Cartão de Crédito";
  });
});

$("qtdParcelas").addEventListener("input", event => {
  $("valorParcelas").textContent = event.target.value;
});
