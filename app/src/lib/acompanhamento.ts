import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { descreverHorario } from "./agenda";
import { agoraLocal, dataBonita, horaBonita, somarDias } from "./tempo";
import { ROTULO_STATUS, type StatusPedido } from "./status";

/**
 * Acompanhamento do pedido (como nos apps de entrega): em que etapa está, quando chega
 * e quais pedidos do cliente estão em andamento agora. Usado na barra de status do app,
 * na tela do pedido e nas notificações.
 */

export const ETAPAS = {
  entrega: ["recebido", "confirmado", "saiu", "chegou", "entregue"],
  retirada: ["recebido", "confirmado", "pronto_retirada", "retirado"],
} as const satisfies Record<"entrega" | "retirada", StatusPedido[]>;

export const ROTULO_ETAPA: Record<string, string> = {
  recebido: "Recebido",
  confirmado: "Confirmado",
  saiu: "A caminho",
  chegou: "Na porta",
  entregue: "Entregue",
  pronto_retirada: "Pronto",
  retirado: "Retirado",
};

/** Etapa atual (1 a 5 na entrega, 1 a 4 na retirada). "Em separação" conta como confirmado; não entregue/cancelado = 0. */
export function etapaDo(status: StatusPedido, modo: "entrega" | "retirada"): number {
  const s = status === "separacao" ? "confirmado" : status;
  return (ETAPAS[modo] as readonly string[]).indexOf(s) + 1;
}

/** 🟢🟢🟢⚪ */
export const bolinhas = (etapa: number, total = 4) => "🟢".repeat(Math.max(0, etapa)) + "⚪".repeat(Math.max(0, total - etapa));

type PedidoHorario = {
  status: StatusPedido;
  modo: "entrega" | "retirada";
  data: string;
  tipoHorario: "imediato" | "exato" | "janela" | "periodo";
  horaInicio: string;
  horaFim: string;
};

/** Quando chega (ou quando retirar), em poucas palavras: "chega até 14h30", "amanhã, entre 9h e 10h". */
export function previsao(p: PedidoHorario, hoje = agoraLocal().data): string {
  if (p.status === "recebido") return "aguardando a loja confirmar";
  if (p.status === "pronto_retirada") return "pode retirar na loja";
  if (p.status === "entregue" || p.status === "retirado") return p.modo === "entrega" ? "entregue" : "retirado";
  const quando =
    p.data === hoje
      ? p.tipoHorario === "exato"
        ? `às ${horaBonita(p.horaInicio)}`
        : `até ${horaBonita(p.horaFim)}`
      : `${dataBonita(p.data, hoje).split(" · ")[0].toLowerCase()}, ${descreverHorario(p.tipoHorario, p.horaInicio, p.horaFim)}`;
  if (p.status === "chegou") return "o entregador chegou no seu endereço";
  if (p.status === "saiu") return `chega ${quando}`;
  return p.modo === "entrega" ? `entrega ${quando}` : `retirada ${quando}`;
}

export type Acompanhamento = {
  id: string;
  numero: number;
  lojaNome: string;
  modo: "entrega" | "retirada";
  status: StatusPedido;
  rotulo: string;
  etapa: number;
  etapas: string[];
  previsao: string;
};

const EM_ANDAMENTO: StatusPedido[] = ["recebido", "confirmado", "separacao", "saiu", "chegou", "pronto_retirada"];

/**
 * Pedidos do cliente em andamento agora: os de hoje (ou atrasados) e os que já saíram ou estão
 * prontos. Entregas do plano marcadas para outros dias não aparecem.
 */
export async function pedidosEmAndamento(clienteId: string): Promise<Acompanhamento[]> {
  const db = await getDb();
  const hoje = agoraLocal().data;
  const linhas = await db
    .select({ p: schema.pedidos, lojaNome: schema.lojas.nome })
    .from(schema.pedidos)
    .innerJoin(schema.lojas, eq(schema.lojas.id, schema.pedidos.lojaId))
    .where(and(eq(schema.pedidos.clienteId, clienteId), inArray(schema.pedidos.status, EM_ANDAMENTO)))
    .orderBy(asc(schema.pedidos.data), asc(schema.pedidos.horaInicio))
    .limit(20);
  return linhas
    .filter(({ p }) => p.data <= hoje || p.status === "saiu" || p.status === "chegou" || p.status === "pronto_retirada" || (p.origem !== "plano" && p.data <= somarDias(hoje, 1)))
    .map(({ p, lojaNome }) => ({
      id: p.id,
      numero: p.numero,
      lojaNome,
      modo: p.modo,
      status: p.status,
      rotulo: ROTULO_STATUS[p.status],
      etapa: etapaDo(p.status, p.modo),
      etapas: ETAPAS[p.modo].map((s) => ROTULO_ETAPA[s]),
      previsao: previsao(p),
    }));
}
