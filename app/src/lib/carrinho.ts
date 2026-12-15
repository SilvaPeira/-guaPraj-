/**
 * Carrinho do cliente, guardado no próprio aparelho (localStorage).
 * Um pedido é sempre de uma loja só: o carrinho guarda a loja e o link para fechar o pedido
 * (com a assinatura, quando é compra adicional na loja do plano).
 */

/**
 * Uma linha do carrinho: produto + opção. O mesmo produto pode ter várias linhas
 * (ex.: 1 fardo e 18 unidades, ou unidade normal e unidade retornável), cada uma com seu preço.
 */
export type ItemCarrinho = {
  /** Produto. */
  id: string;
  nome: string;
  qtd: number;
  /** Comprando o fardo/caixa (qtd = número de embalagens). */
  emb: boolean;
  /** Retornável: o cliente entrega o(s) casco(s) vazio(s) e paga o preço retornável. */
  ret?: boolean;
  /** Preço de cada (unidade ou embalagem), só para mostrar o total na barra. */
  precoCentavos: number;
};

export type Carrinho = {
  lojaId: string;
  lojaNome: string;
  /** Página do pedido desta loja (pode ter ?assinatura=). */
  link: string;
  galoes: number;
  precoGalaoCentavos: number;
  /** Chave: chaveItem(produto, emb, ret). */
  itens: Record<string, ItemCarrinho>;
};

/** "produto|e|r": uma linha por produto e opção (unidade/fardo, normal/retornável). */
export const chaveItem = (id: string, emb: boolean, ret: boolean) => `${id}|${emb ? "e" : "u"}|${ret ? "r" : "n"}`;

export function lerChave(chave: string): { id: string; emb: boolean; ret: boolean } {
  const [id, e, r] = chave.split("|");
  return { id, emb: e === "e", ret: r === "r" };
}

/** Carrinho guardado antes das linhas por opção (chave = só o produto): converte. */
function normalizar(c: Carrinho): Carrinho {
  if (!c.itens || Object.keys(c.itens).every((k) => k.includes("|"))) return c;
  const itens: Carrinho["itens"] = {};
  for (const [k, it] of Object.entries(c.itens)) {
    const id = k.includes("|") ? lerChave(k).id : k;
    itens[chaveItem(id, !!it.emb, !!it.ret)] = { ...it, id };
  }
  return { ...c, itens };
}

const CHAVE = "aguapraja:carrinho";
const EVENTO = "aguapraja:carrinho";

let cache: { bruto: string | null; valor: Carrinho | null } = { bruto: null, valor: null };

export function lerCarrinho(): Carrinho | null {
  if (typeof window === "undefined") return null;
  let bruto: string | null = null;
  try {
    bruto = window.localStorage.getItem(CHAVE);
  } catch {
    return null;
  }
  // Mesma referência enquanto nada mudou (useSyncExternalStore exige).
  if (bruto === cache.bruto) return cache.valor;
  let valor: Carrinho | null = null;
  try {
    valor = bruto ? normalizar(JSON.parse(bruto) as Carrinho) : null;
  } catch {
    valor = null;
  }
  cache = { bruto, valor };
  return valor;
}

function gravar(c: Carrinho | null) {
  try {
    if (!c || (c.galoes <= 0 && !Object.values(c.itens).some((i) => i.qtd > 0))) window.localStorage.removeItem(CHAVE);
    else window.localStorage.setItem(CHAVE, JSON.stringify(c));
  } catch {
    // Sem armazenamento (modo anônimo antigo): o carrinho só vale nesta tela.
  }
  window.dispatchEvent(new Event(EVENTO));
}

export function salvarCarrinho(c: Carrinho | null) {
  gravar(c);
}

export function limparCarrinho() {
  gravar(null);
}

/** Para useSyncExternalStore: avisa quando o carrinho muda (nesta aba ou em outra). */
export function assinarCarrinho(aviso: () => void) {
  window.addEventListener(EVENTO, aviso);
  window.addEventListener("storage", aviso);
  return () => {
    window.removeEventListener(EVENTO, aviso);
    window.removeEventListener("storage", aviso);
  };
}

export type LojaCarrinho = { lojaId: string; lojaNome: string; link: string };

/** O que o cliente escolheu na janela do produto. */
export type EscolhaCarrinho = {
  id: string;
  nome: string;
  galao?: boolean;
  qtd: number;
  emb?: boolean;
  ret?: boolean;
  /** Preço de cada, já na opção escolhida. */
  precoCentavos: number;
};

/**
 * Coloca o produto no carrinho. Mesma opção (unidade/fardo, retornável): soma na mesma linha;
 * opção diferente: linha nova (preços diferentes ficam separados). Se o carrinho é de outra loja, não mexe e devolve
 * "outra_loja" (a tela pergunta antes de começar um carrinho novo).
 */
export function adicionarAoCarrinho(loja: LojaCarrinho, e: EscolhaCarrinho, trocarLoja = false): "ok" | "outra_loja" {
  const atual = lerCarrinho();
  if (atual && atual.lojaId !== loja.lojaId && !trocarLoja) return "outra_loja";
  const c: Carrinho =
    atual && atual.lojaId === loja.lojaId
      ? { ...atual, link: loja.link, itens: { ...atual.itens } }
      : { ...loja, galoes: 0, precoGalaoCentavos: 0, itens: {} };
  if (e.galao) {
    c.galoes += e.qtd;
    c.precoGalaoCentavos = e.precoCentavos;
  } else {
    const k = chaveItem(e.id, !!e.emb, !!e.ret);
    c.itens[k] = { id: e.id, nome: e.nome, qtd: (c.itens[k]?.qtd ?? 0) + e.qtd, emb: !!e.emb, ret: !!e.ret, precoCentavos: e.precoCentavos };
  }
  gravar(c);
  return "ok";
}

export function resumoCarrinho(c: Carrinho | null) {
  if (!c) return { n: 0, total: 0 };
  const itens = Object.values(c.itens).filter((i) => i.qtd > 0);
  return {
    n: c.galoes + itens.reduce((s, i) => s + i.qtd, 0),
    total: c.galoes * c.precoGalaoCentavos + itens.reduce((s, i) => s + i.qtd * i.precoCentavos, 0),
  };
}
