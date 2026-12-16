import "server-only";
import { and, desc, eq, gte, inArray, isNotNull, isNull, lte, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { ErroPedido } from "./pedidos";

/** Cliente avalia um pedido entregue/retirado (uma vez só). */
export async function avaliarPedido(clienteId: string, pedidoId: string, nota: number, comentario: string | null) {
  if (!Number.isInteger(nota) || nota < 1 || nota > 5) throw new ErroPedido("Escolha de 1 a 5 estrelas.");
  const db = await getDb();
  const r = await db
    .update(schema.pedidos)
    .set({ nota, comentario: comentario?.trim().slice(0, 300) || null, avaliadoEm: new Date() })
    .where(
      and(
        eq(schema.pedidos.id, pedidoId),
        eq(schema.pedidos.clienteId, clienteId),
        inArray(schema.pedidos.status, ["entregue", "retirado"]),
        isNull(schema.pedidos.nota),
      ),
    )
    .returning({ id: schema.pedidos.id });
  if (!r.length) throw new ErroPedido("Este pedido não pode ser avaliado.");
}

/** Média e quantidade de avaliações de uma ou várias lojas. */
export async function mediasDasLojas(lojaIds: string[]): Promise<Map<string, { media: number; total: number }>> {
  const mapa = new Map<string, { media: number; total: number }>();
  if (!lojaIds.length) return mapa;
  const db = await getDb();
  const linhas = await db
    .select({ lojaId: schema.pedidos.lojaId, media: sql<number>`avg(${schema.pedidos.nota})::float`, total: sql<number>`count(${schema.pedidos.nota})::int` })
    .from(schema.pedidos)
    .where(and(inArray(schema.pedidos.lojaId, lojaIds), isNotNull(schema.pedidos.nota)))
    .groupBy(schema.pedidos.lojaId);
  for (const l of linhas) mapa.set(l.lojaId, { media: l.media, total: l.total });
  return mapa;
}

export async function avaliacoesRecentes(lojaId: string, limite = 10) {
  const db = await getDb();
  return db
    .select({ nota: schema.pedidos.nota, comentario: schema.pedidos.comentario, data: schema.pedidos.data, numero: schema.pedidos.numero, cliente: schema.usuarios.nome })
    .from(schema.pedidos)
    .innerJoin(schema.usuarios, eq(schema.usuarios.id, schema.pedidos.clienteId))
    .where(and(eq(schema.pedidos.lojaId, lojaId), isNotNull(schema.pedidos.nota)))
    .orderBy(desc(schema.pedidos.data))
    .limit(limite);
}

export type FiltroAvaliacoes = { nota?: number; semResposta?: boolean; de?: string; ate?: string };

/** Avaliações da loja, mais novas primeiro, com filtros (nota, sem resposta, período do pedido). */
export async function listarAvaliacoes(lojaId: string, f: FiltroAvaliacoes = {}, limite = 200) {
  const db = await getDb();
  return db
    .select({
      pedidoId: schema.pedidos.id,
      numero: schema.pedidos.numero,
      data: schema.pedidos.data,
      nota: schema.pedidos.nota,
      comentario: schema.pedidos.comentario,
      avaliadoEm: schema.pedidos.avaliadoEm,
      respostaLoja: schema.pedidos.respostaLoja,
      respondidoEm: schema.pedidos.respondidoEm,
      cliente: schema.usuarios.nome,
      telefone: schema.usuarios.telefone,
    })
    .from(schema.pedidos)
    .innerJoin(schema.usuarios, eq(schema.usuarios.id, schema.pedidos.clienteId))
    .where(
      and(
        eq(schema.pedidos.lojaId, lojaId),
        isNotNull(schema.pedidos.nota),
        f.nota ? eq(schema.pedidos.nota, f.nota) : undefined,
        f.semResposta ? isNull(schema.pedidos.respostaLoja) : undefined,
        f.de ? gte(schema.pedidos.data, f.de) : undefined,
        f.ate ? lte(schema.pedidos.data, f.ate) : undefined,
      ),
    )
    .orderBy(desc(sql`coalesce(${schema.pedidos.avaliadoEm}, ${schema.pedidos.data}::timestamptz)`))
    .limit(limite);
}

/** Quantas avaliações de cada nota (1 a 5) e quantas sem resposta. */
export async function distribuicaoNotas(lojaId: string) {
  const db = await getDb();
  const linhas = await db
    .select({ nota: schema.pedidos.nota, n: sql<number>`count(*)::int`, semResposta: sql<number>`count(*) filter (where ${schema.pedidos.respostaLoja} is null)::int` })
    .from(schema.pedidos)
    .where(and(eq(schema.pedidos.lojaId, lojaId), isNotNull(schema.pedidos.nota)))
    .groupBy(schema.pedidos.nota);
  const porNota = [0, 0, 0, 0, 0, 0];
  let semResposta = 0;
  for (const l of linhas) {
    if (l.nota) porNota[l.nota] = l.n;
    semResposta += l.semResposta;
  }
  const total = porNota.reduce((a, b) => a + b, 0);
  const media = total ? porNota.reduce((s, n, i) => s + n * i, 0) / total : 0;
  return { porNota, total, media, semResposta };
}

/** Loja responde (ou corrige a resposta de) uma avaliação. */
export async function responderAvaliacao(lojaId: string, pedidoId: string, texto: string) {
  const resposta = texto.trim().slice(0, 300);
  if (!resposta) throw new ErroPedido("Escreva a resposta.");
  const db = await getDb();
  const r = await db
    .update(schema.pedidos)
    .set({ respostaLoja: resposta, respondidoEm: new Date() })
    .where(and(eq(schema.pedidos.id, pedidoId), eq(schema.pedidos.lojaId, lojaId), isNotNull(schema.pedidos.nota)))
    .returning({ id: schema.pedidos.id });
  if (!r.length) throw new ErroPedido("Avaliação não encontrada.");
}

/** "★ 4,8 (12)" */
export function textoNota(m?: { media: number; total: number }): string | null {
  if (!m || m.total === 0) return null;
  return `★ ${m.media.toLocaleString("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 1 })} (${m.total})`;
}
