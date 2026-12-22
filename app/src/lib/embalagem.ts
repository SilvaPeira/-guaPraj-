/**
 * Venda em embalagem fechada (fardo ou caixa): o mesmo produto, com preço próprio
 * para a embalagem inteira. O estoque continua contado em unidades.
 */

export type TipoEmbalagem = "fardo" | "caixa";

export const TIPOS_EMBALAGEM: [TipoEmbalagem, string][] = [
  ["fardo", "Fardo"],
  ["caixa", "Caixa"],
];

type ComEmbalagem = { embalagemTipo: TipoEmbalagem | null; embalagemUnidades: number | null; embalagemPrecoCentavos: number | null };

/** O produto vende em fardo/caixa (os três campos preenchidos). */
export function temEmbalagem(p: ComEmbalagem): p is ComEmbalagem & { embalagemTipo: TipoEmbalagem; embalagemUnidades: number; embalagemPrecoCentavos: number } {
  return !!p.embalagemTipo && !!p.embalagemUnidades && p.embalagemUnidades > 1 && !!p.embalagemPrecoCentavos;
}

/** "Fardo" / "Caixa" */
export const rotuloEmbalagem = (t: TipoEmbalagem) => (t === "caixa" ? "Caixa" : "Fardo");

/** "fardo com 12 un." */
export const descricaoEmbalagem = (t: TipoEmbalagem, unidades: number) => `${rotuloEmbalagem(t).toLowerCase()} com ${unidades} un.`;

/** Estoque em unidades → quantas embalagens inteiras dá para vender. */
export const embalagensNoEstoque = (estoque: number, unidades: number) => Math.floor(estoque / unidades);

/** Fardo/caixa como as telas usam: preço normal e, se o produto é retornável, o preço entregando os cascos. */
export type DadosEmbalagem = { tipo: TipoEmbalagem; unidades: number; precoCentavos: number; precoLiquidoCentavos: number | null };

export function dadosEmbalagem(p: ComEmbalagem & { precoLiquidoCentavos: number | null; embalagemPrecoLiquidoCentavos: number | null }): DadosEmbalagem | null {
  if (!temEmbalagem(p)) return null;
  const liquido = p.precoLiquidoCentavos !== null && p.embalagemPrecoLiquidoCentavos && p.embalagemPrecoLiquidoCentavos < p.embalagemPrecoCentavos ? p.embalagemPrecoLiquidoCentavos : null;
  return { tipo: p.embalagemTipo, unidades: p.embalagemUnidades, precoCentavos: p.embalagemPrecoCentavos, precoLiquidoCentavos: liquido };
}

/** Item de pedido retornável: quantos cascos o cliente entrega (no fardo/caixa, um por unidade). */
type ItemRetornavel = { qtd: number; unidadesPorItem: number; precoUnitCentavos: number; precoCheioCentavos: number | null };
export const cascosDoItem = (i: Pick<ItemRetornavel, "qtd" | "unidadesPorItem">) => i.qtd * Math.max(1, i.unidadesPorItem);

/** Quanto cobrar por casco que faltar: a diferença entre o preço normal e o retornável, por casco. */
export const diferencaPorCasco = (i: ItemRetornavel) =>
  i.precoCheioCentavos === null ? 0 : Math.round((i.precoCheioCentavos - i.precoUnitCentavos) / Math.max(1, i.unidadesPorItem));

/** "Cerveja (retornável)" → "Cerveja"; "Cerveja (fardo com 12 un., retornável)" → "Cerveja (fardo com 12 un.)". */
export const nomeSemRetornavel = (nome: string) =>
  nome.replace(/ \(retornável\)$/, "").replace(/ \(troca do botijão\)$/, "").replace(/, retornável\)$/, ")");
/** Item de gás vendido na troca (o entregador recolhe o botijão vazio). */
export const ehTrocaDeBotijao = (nome: string) => / \(troca do botijão\)$/.test(nome);
