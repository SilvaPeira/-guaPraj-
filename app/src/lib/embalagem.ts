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
