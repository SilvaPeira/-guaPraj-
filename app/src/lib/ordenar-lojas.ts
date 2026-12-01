// Ordem da lista de distribuidoras do cliente: mais perto, galão avulso mais barato
// ou plano mais barato para o consumo calculado da família.

export type OrdemLojas = "distancia" | "avulso" | "plano";

export const ORDENS: { valor: OrdemLojas; rotulo: string }[] = [
  { valor: "distancia", rotulo: "Mais perto" },
  { valor: "avulso", rotulo: "Galão avulso mais barato" },
  { valor: "plano", rotulo: "Plano mais barato" },
];

export function lerOrdem(v: unknown): OrdemLojas {
  return v === "avulso" || v === "plano" ? v : "distancia";
}

type PlanoBase = { galoesMes: number; precoCentavos: number; ativo: boolean };

/** O menor plano ativo que cobre a necessidade; se nenhum cobre, o maior. */
export function planoSugerido<P extends PlanoBase>(planos: P[], galoesMes: number): P | null {
  const ativos = planos.filter((p) => p.ativo).sort((a, b) => a.galoesMes - b.galoesMes);
  if (!ativos.length) return null;
  return ativos.find((p) => p.galoesMes >= galoesMes) ?? ativos[ativos.length - 1];
}

/**
 * Quanto a família gasta por mês com o plano sugerido: o plano e, se ele não cobre
 * todo o consumo, os galões que faltam pelo preço avulso. Null = loja sem plano.
 */
export function custoMensalPlano<P extends PlanoBase>(planos: P[], galoesMes: number, precoAvulsoCentavos: number | null) {
  const plano = planoSugerido(planos, galoesMes);
  if (!plano) return null;
  const faltam = Math.max(0, galoesMes - plano.galoesMes);
  return { plano, faltam, totalCentavos: plano.precoCentavos + faltam * (precoAvulsoCentavos ?? 0) };
}

type LojaOrdenavel = { distanciaKm: number; entregaAqui: boolean; precoGalaoCentavos: number | null; planos: PlanoBase[] };

/**
 * Ordena sem mudar a lista original. Empates (e quem não tem o que comparar, que vai
 * para o fim) seguem pela distância.
 */
export function ordenarLojas<L extends LojaOrdenavel>(lojas: L[], ordem: OrdemLojas, galoesMes: number): L[] {
  const perto = (a: L, b: L) => a.distanciaKm - b.distanciaKm;
  const valor = (l: L): number | null => {
    if (ordem === "avulso") return l.precoGalaoCentavos;
    if (ordem === "plano") return custoMensalPlano(l.planos, galoesMes, l.precoGalaoCentavos)?.totalCentavos ?? null;
    return null;
  };
  return [...lojas].sort((a, b) => {
    // Mais perto: primeiro quem entrega no endereço (como sempre foi).
    if (ordem === "distancia") return Number(b.entregaAqui) - Number(a.entregaAqui) || perto(a, b);
    const va = valor(a);
    const vb = valor(b);
    if (va === null && vb === null) return perto(a, b);
    if (va === null) return 1;
    if (vb === null) return -1;
    return va - vb || perto(a, b);
  });
}

/**
 * Destaques depois do cálculo: a loja do galão avulso mais barato e a do plano mais
 * barato para o consumo da família (custo do mês), com quanto % sai mais barato que a
 * média das outras lojas. Empate no menor valor: destaca todas as que empataram.
 * Sem outra loja mais cara para comparar (ou todas iguais), não há destaque.
 */
export function melhoresPrecos<L extends LojaOrdenavel>(lojas: L[], galoesMes: number): { avulso: Map<L, number>; plano: Map<L, number> } {
  const menores = (valor: (l: L) => number | null) => {
    const com = lojas.map((l) => ({ l, v: valor(l) })).filter((x): x is { l: L; v: number } => x.v !== null);
    const min = Math.min(...com.map((x) => x.v));
    const outras = com.filter((x) => x.v !== min);
    if (!outras.length) return new Map<L, number>();
    const media = outras.reduce((t, x) => t + x.v, 0) / outras.length;
    const pct = Math.round((1 - min / media) * 100);
    return new Map(com.filter((x) => x.v === min).map((x) => [x.l, pct] as const));
  };
  return {
    avulso: menores((l) => l.precoGalaoCentavos),
    plano: galoesMes > 0 ? menores((l) => custoMensalPlano(l.planos, galoesMes, l.precoGalaoCentavos)?.totalCentavos ?? null) : new Map<L, number>(),
  };
}
