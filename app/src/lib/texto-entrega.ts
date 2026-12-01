// Texto da taxa de entrega da loja, igual em todas as telas (site, lista, loja, planos).
// A mesma taxa vale para cada entrega: pedido avulso e cada entrega do plano mensal.

const brl = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** "Entrega grátis" | "Entrega R$ 3,00" (null = loja só de retirada). */
export function textoEntrega(loja: { fazEntrega: boolean; taxaEntregaCentavos: number }): string | null {
  if (!loja.fazEntrega) return null;
  return loja.taxaEntregaCentavos > 0 ? `Entrega ${brl(loja.taxaEntregaCentavos)}` : "Entrega grátis";
}

/** Para o plano: "entrega grátis" | "+ R$ 3,00 por entrega". */
export function textoEntregaPlano(loja: { fazEntrega: boolean; taxaEntregaCentavos: number }): string | null {
  if (!loja.fazEntrega) return null;
  return loja.taxaEntregaCentavos > 0 ? `+ ${brl(loja.taxaEntregaCentavos)} por entrega` : "entrega grátis";
}

/** Ao lado do preço avulso: "+ entrega R$ 3,00" | "entrega grátis". */
export function textoEntregaAvulso(loja: { fazEntrega: boolean; taxaEntregaCentavos: number }): string | null {
  if (!loja.fazEntrega) return null;
  return loja.taxaEntregaCentavos > 0 ? `+ entrega ${brl(loja.taxaEntregaCentavos)}` : "entrega grátis";
}
