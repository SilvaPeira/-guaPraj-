/**
 * Cascos (vasilhames de galão) da loja: regras de empréstimo que cada loja configura,
 * o termo que o cliente aceita e textos usados nas telas. Sem acesso ao banco: vale
 * no servidor e no navegador. As garrafas de bebida ficam fora deste controle.
 */

export type RegrasCasco = {
  /** Empréstimo gratuito (Código Civil: comodato é gratuito). */
  comodato?: {
    ativo: boolean;
    /** Máximo de cascos em comodato com cada cliente (null = sem limite). */
    limitePorCliente: number | null;
    /** Dias para devolver (null = enquanto for cliente ativo). */
    prazoDias: number | null;
    /** Caução por casco, devolvida quando o casco volta (null = sem caução). */
    caucaoCentavos: number | null;
  };
  /** Aluguel mensal por casco (locação). */
  aluguel?: {
    ativo: boolean;
    valorMensalCentavos: number | null;
    limitePorCliente: number | null;
  };
  /** Cascos nos locais dos planos: validade anotada por casco ou uma data por local (lote). */
  validade?: "casco" | "lote";
  /** Avisar quantos dias antes de vencer (null = não avisar). */
  avisoVencimentoDias?: number | null;
};

export type ModalidadeEmprestimo = "pendente" | "comodato" | "aluguel";

export const NOME_MODALIDADE: Record<ModalidadeEmprestimo, string> = {
  pendente: "Não devolveu na troca",
  comodato: "Comodato",
  aluguel: "Aluguel",
};

export type EstadoCasco = "bom" | "amassado" | "sujo" | "vencido";
export const ESTADOS_CASCO: [EstadoCasco, string][] = [
  ["bom", "Bom"],
  ["amassado", "Amassado"],
  ["sujo", "Sujo"],
  ["vencido", "Vencido"],
];

const brl = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const comodatoLigado = (r: RegrasCasco | null | undefined) => !!r?.comodato?.ativo;
export const aluguelLigado = (r: RegrasCasco | null | undefined) => !!r?.aluguel?.ativo && !!r.aluguel.valorMensalCentavos;

/** Texto do termo que o cliente aceita ao pegar casco emprestado ou alugado (guardado com data e hora). */
export function termoCasco(r: RegrasCasco, modalidade: "comodato" | "aluguel", lojaNome: string, qtd: number): string {
  if (modalidade === "comodato") {
    const c = r.comodato!;
    const partes = [
      `Recebo de ${lojaNome}, em comodato (empréstimo gratuito), ${qtd} casco(s) de galão de 20 L, que continuam sendo da loja.`,
      c.prazoDias ? `Devolvo o(s) casco(s) em até ${c.prazoDias} dias após a entrega.` : "Devolvo o(s) casco(s) quando deixar de comprar água da loja ou quando a loja pedir.",
      c.caucaoCentavos ? `Pago caução de ${brl(c.caucaoCentavos)} por casco, devolvida quando o casco voltar em bom estado.` : null,
      "Se o casco não for devolvido no prazo, ou voltar quebrado, pago o preço do casco à loja" + (c.caucaoCentavos ? ", descontada a caução." : "."),
    ];
    return partes.filter(Boolean).join(" ");
  }
  const a = r.aluguel!;
  return [
    `Alugo de ${lojaNome} ${qtd} casco(s) de galão de 20 L, que continuam sendo da loja.`,
    `Pago ${brl(a.valorMensalCentavos ?? 0)} por casco a cada mês, enquanto o casco estiver comigo; o primeiro mês vai neste pedido.`,
    "Devolvo o(s) casco(s) quando encerrar o aluguel. Se o casco não for devolvido, ou voltar quebrado, pago o preço do casco à loja.",
  ].join(" ");
}

/** Soma meses a uma data "AAAA-MM-DD" (fim de mês ajustado: 31/01 + 1 mês = 28/02). */
export function somarMeses(data: string, meses: number): string {
  const [a, m, d] = data.split("-").map(Number);
  const alvo = new Date(Date.UTC(a, m - 1 + meses, 1));
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(d, ultimo));
  return alvo.toISOString().slice(0, 10);
}

/** Meses de aluguel já vencidos e não pagos até hoje (pagoAte = último dia coberto). */
export function mesesDeAluguelEmAberto(pagoAte: string | null, hoje: string): number {
  if (!pagoAte || pagoAte >= hoje) return 0;
  let n = 0;
  let ate = pagoAte;
  while (ate < hoje && n < 120) {
    ate = somarMeses(ate, 1);
    n++;
  }
  return n;
}
