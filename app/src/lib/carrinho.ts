/**
 * Carrinho do cliente, guardado no próprio aparelho (localStorage).
 * Um pedido é sempre de uma loja só: o carrinho guarda a loja e o link para fechar o pedido
 * (com a assinatura, quando é compra adicional na loja do plano).
 */

export type ItemCarrinho = {
  nome: string;
  qtd: number;
  /** Comprando o fardo/caixa (qtd = número de embalagens). */
  emb: boolean;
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
  itens: Record<string, ItemCarrinho>;
};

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
    valor = bruto ? (JSON.parse(bruto) as Carrinho) : null;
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
export type ProdutoCarrinho = { id: string; nome: string; precoCentavos: number; galao?: boolean };

/**
 * Soma 1 do produto. Se o carrinho é de outra loja, não mexe e devolve "outra_loja"
 * (a tela pergunta antes de trocar).
 */
export function adicionarAoCarrinho(loja: LojaCarrinho, p: ProdutoCarrinho, trocarLoja = false): "ok" | "outra_loja" {
  const atual = lerCarrinho();
  if (atual && atual.lojaId !== loja.lojaId && !trocarLoja) return "outra_loja";
  const c: Carrinho =
    atual && atual.lojaId === loja.lojaId
      ? { ...atual, link: loja.link, itens: { ...atual.itens } }
      : { ...loja, galoes: 0, precoGalaoCentavos: 0, itens: {} };
  if (p.galao) {
    c.galoes += 1;
    c.precoGalaoCentavos = p.precoCentavos;
  } else {
    const it = c.itens[p.id];
    c.itens[p.id] = it ? { ...it, qtd: it.qtd + 1 } : { nome: p.nome, qtd: 1, emb: false, precoCentavos: p.precoCentavos };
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
