/** Tipos de produto (regras do sistema). As categorias que o cliente vê ficam em Admin → Categorias. */
export const CATEGORIAS = {
  agua_galao: { nome: "Água em galão 20 L" },
  agua: { nome: "Água (garrafa, fardo, com gás)" },
  refrigerante: { nome: "Refrigerante" },
  suco: { nome: "Suco, isotônico, energético" },
  gelo: { nome: "Gelo" },
  polpa: { nome: "Polpa de fruta / açaí" },
  alcoolica: { nome: "Bebida alcoólica (18+)" },
  acessorio: { nome: "Acessório (copo, suporte, bomba)" },
  casco: { nome: "Casco (vasilhame)" },
  gas: { nome: "Gás de cozinha (GLP)" },
} as const;

export type Categoria = keyof typeof CATEGORIAS;

/** Pode ser vendido agora? (ligado e, se controla estoque, com quantidade) */
export function podeVender(p: { disponivel: boolean; estoque: number | null; excluidoEm?: Date | null }): boolean {
  return !p.excluidoEm && p.disponivel && (p.estoque === null || p.estoque > 0);
}

/** Abaixo disso a loja recebe o alerta de estoque baixo. */
/** Categorias que podem ser vendidas como retornável (cliente traz o casco vazio). */
export const PODE_SER_RETORNAVEL = ["refrigerante", "suco", "alcoolica", "agua", "gas"] as const;
export const podeSerRetornavel = (categoria: string) => (PODE_SER_RETORNAVEL as readonly string[]).includes(categoria);

/**
 * Palavras do retornável por tipo. No gás: "Troca" (entrega o botijão vazio e paga só o gás)
 * e "Completo" (gás + botijão). Nas bebidas: "Retornável" e casco.
 */
export function textosRetorno(categoria: string) {
  return categoria === "gas"
    ? { normal: "Completo", detalheNormal: "gás + botijão", retorno: "Troca", vasilhame: "botijão", vasilhames: "botijões", conteudo: "só o gás" }
    : { normal: "Normal", detalheNormal: "com o casco", retorno: "Retornável", vasilhame: "casco", vasilhames: "cascos", conteudo: "só o líquido" };
}

export const ESTOQUE_BAIXO = 5;

/** Tipo liberado para a loja? Bebida alcoólica exige alvará; gás exige a declaração da ANP (Ajustes). */
export function tipoLiberado(tipo: string, loja: { vendeAlcool: boolean; vendeGas: boolean }): boolean {
  if (tipo === "alcoolica") return loja.vendeAlcool;
  if (tipo === "gas") return loja.vendeGas;
  return true;
}

/** Fardo/caixa não vale para galão, casco e gás (botijão é sempre por unidade). */
export const podeTerEmbalagem = (tipo: string) => tipo !== "agua_galao" && tipo !== "casco" && tipo !== "gas";

