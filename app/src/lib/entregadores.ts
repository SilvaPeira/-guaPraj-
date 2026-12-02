import "server-only";
import { and, eq, inArray, isNull, notInArray } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { notificar } from "./notificar";
import { agoraLocal, dataBonita } from "./tempo";
import { STATUS_FINAIS } from "./status";
import { mudarStatus } from "./operacao";
import { avisarCliente } from "./avisos";

type DbLike = Awaited<ReturnType<typeof getDb>>;
type Entrega = { numero: number; data: string; horaInicio: string; horaFim: string; enderecoId: string | null };
export type Entregador = { usuarioId: string; nome: string | null; telefone: string };

/** O entregador da loja, quando ela tem exatamente um (senão null). */
export async function entregadorUnico(db: DbLike, lojaId: string): Promise<Entregador | null> {
  const equipe = await db
    .select({ usuarioId: schema.entregadores.usuarioId, nome: schema.usuarios.nome, telefone: schema.usuarios.telefone })
    .from(schema.entregadores)
    .innerJoin(schema.usuarios, eq(schema.usuarios.id, schema.entregadores.usuarioId))
    .where(eq(schema.entregadores.lojaId, lojaId))
    .limit(2);
  return equipe.length === 1 ? equipe[0] : null;
}

/** Aviso no celular do entregador: "🛵 N entrega(s) para você…". */
export async function avisarEntregador(lojaNome: string, e: Entregador, entregas: Entrega[]): Promise<void> {
  if (!entregas.length) return;
  const db = await getDb();
  const ids = entregas.map((m) => m.enderecoId).filter((x): x is string => !!x);
  const ends = ids.length ? await db.select({ id: schema.enderecos.id, bairro: schema.enderecos.bairro }).from(schema.enderecos).where(inArray(schema.enderecos.id, ids)) : [];
  const hoje = agoraLocal().data;
  const lista = entregas
    .slice(0, 5)
    .map((m) => `#${m.numero} ${ends.find((x) => x.id === m.enderecoId)?.bairro ?? ""} (${dataBonita(m.data, hoje).toLowerCase()}, ${m.horaInicio}–${m.horaFim})`)
    .join("; ");
  await notificar(
    e.usuarioId,
    { titulo: "Nova entrega para você", texto: `🛵 ${lojaNome}: ${entregas.length} entrega(s) para você. ${lista}${entregas.length > 5 ? "…" : ""}`, link: "/entregas" },
    e.telefone,
  );
}

/**
 * Loja com um entregador só: as entregas confirmadas sem entregador vão direto para ele (com aviso).
 * Com dois ou mais, a loja escolhe na agenda (ou eles pegam as sem dono).
 */
export async function atribuirAoUnico(lojaId: string, pedidoIds: string[]): Promise<void> {
  if (!pedidoIds.length) return;
  try {
    const db = await getDb();
    const unico = await entregadorUnico(db, lojaId);
    if (!unico) return;
    const passaram = await db
      .update(schema.pedidos)
      .set({ entregadorId: unico.usuarioId })
      .where(
        and(
          inArray(schema.pedidos.id, pedidoIds),
          eq(schema.pedidos.lojaId, lojaId),
          eq(schema.pedidos.modo, "entrega"),
          isNull(schema.pedidos.entregadorId),
          notInArray(schema.pedidos.status, ["recebido", ...STATUS_FINAIS]),
        ),
      )
      .returning({ numero: schema.pedidos.numero, data: schema.pedidos.data, horaInicio: schema.pedidos.horaInicio, horaFim: schema.pedidos.horaFim, enderecoId: schema.pedidos.enderecoId });
    if (!passaram.length) return;
    const [loja] = await db.select({ nome: schema.lojas.nome }).from(schema.lojas).where(eq(schema.lojas.id, lojaId)).limit(1);
    await avisarEntregador(loja?.nome ?? "Loja", unico, passaram);
  } catch (e) {
    console.error("[entregadores] falha ao atribuir", lojaId, e);
  }
}

/** Pedido novo numa loja que confirma sozinha: confirma, avisa o cliente e passa para o entregador único. */
export async function confirmarSeAutomatico(pedidoId: string): Promise<void> {
  try {
    const db = await getDb();
    const [p] = await db
      .select({ id: schema.pedidos.id, status: schema.pedidos.status, lojaId: schema.pedidos.lojaId, auto: schema.lojas.confirmaAutomatico, donoId: schema.lojas.donoId })
      .from(schema.pedidos)
      .innerJoin(schema.lojas, eq(schema.lojas.id, schema.pedidos.lojaId))
      .where(eq(schema.pedidos.id, pedidoId))
      .limit(1);
    if (!p || !p.auto || p.status !== "recebido") return;
    const mudaram = await mudarStatus(p.lojaId, p.donoId, [p.id], "confirmado");
    if (!mudaram.length) return;
    await avisarCliente(p.id, "confirmado");
    await atribuirAoUnico(p.lojaId, mudaram);
  } catch (e) {
    console.error("[entregadores] falha ao confirmar automaticamente", pedidoId, e);
  }
}
