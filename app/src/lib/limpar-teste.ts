import "server-only";
import { count, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";

// Limpeza de lojas de teste (Admin → Distribuidoras): zera o que elas somam no painel.

/** Só loja de teste pode ser limpa: marcada como oculta pelo admin ou com "teste" no nome. */
export const ehLojaDeTeste = (l: { oculta: boolean; nome: string }) => l.oculta || /\bteste\b/i.test(l.nome);

export type ResumoTeste = { mensalidades: number; pedidos: number; assinaturas: number };

/** O que cada loja tem para limpar (para o admin ver antes de confirmar). */
export async function resumosTeste(): Promise<Map<string, ResumoTeste>> {
  const db = await getDb();
  const [m, p, a] = await Promise.all([
    db.select({ id: schema.mensalidades.lojaId, n: count() }).from(schema.mensalidades).groupBy(schema.mensalidades.lojaId),
    db.select({ id: schema.pedidos.lojaId, n: count() }).from(schema.pedidos).groupBy(schema.pedidos.lojaId),
    db.select({ id: schema.assinaturas.lojaId, n: count() }).from(schema.assinaturas).groupBy(schema.assinaturas.lojaId),
  ]);
  const mapa = new Map<string, ResumoTeste>();
  const somar = (linhas: { id: string; n: number }[], campo: keyof ResumoTeste) => {
    for (const { id, n } of linhas) mapa.set(id, { ...(mapa.get(id) ?? { mensalidades: 0, pedidos: 0, assinaturas: 0 }), [campo]: n });
  };
  somar(m, "mensalidades");
  somar(p, "pedidos");
  somar(a, "assinaturas");
  return mapa;
}

/**
 * Apaga as mensalidades e os adicionais da loja de teste e tira o plano AJTech, o desconto e o período grátis.
 * Com `comPedidos`, apaga também os pedidos, as assinaturas dos clientes e o movimento de cascos.
 * Ficam: a loja, o catálogo, os planos de galões, os entregadores e as contas. Devolve false se a loja não é de teste.
 */
export async function limparLojaDeTeste(lojaId: string, comPedidos: boolean): Promise<boolean> {
  const db = await getDb();
  return db.transaction(async (tx) => {
    const [loja] = await tx.select({ nome: schema.lojas.nome, oculta: schema.lojas.oculta }).from(schema.lojas).where(eq(schema.lojas.id, lojaId)).limit(1);
    if (!loja || !ehLojaDeTeste(loja)) return false;
    await tx.delete(schema.adicionaisAssinantes).where(eq(schema.adicionaisAssinantes.lojaId, lojaId));
    await tx.delete(schema.mensalidades).where(eq(schema.mensalidades.lojaId, lojaId));
    await tx
      .update(schema.lojas)
      .set({
        planoAppId: null,
        planoAppPagoAte: null,
        descontoMensalidade: null,
        descontoAte: null,
        gratisAte: null,
        adicionalAtivo: false,
        adicionalAceiteEm: null,
        adicionalPercentual: null,
        adicionalDesde: null,
        adicionalAvisoEm: null,
      })
      .where(eq(schema.lojas.id, lojaId));
    if (comPedidos) {
      // Ordem das ligações no banco: cascos → pedidos (itens e histórico vão junto) → assinaturas.
      await tx.delete(schema.locaisCasco).where(eq(schema.locaisCasco.lojaId, lojaId));
      await tx.delete(schema.emprestimosCasco).where(eq(schema.emprestimosCasco.lojaId, lojaId));
      await tx.delete(schema.movimentosCasco).where(eq(schema.movimentosCasco.lojaId, lojaId));
      // Avisos que abririam um pedido apagado.
      await tx.execute(sql`delete from ${schema.avisos} where ${schema.avisos.link} in (select '/pedidos/' || ${schema.pedidos.id} from ${schema.pedidos} where ${schema.pedidos.lojaId} = ${lojaId})`);
      await tx.delete(schema.pedidos).where(eq(schema.pedidos.lojaId, lojaId));
      await tx.delete(schema.assinaturas).where(eq(schema.assinaturas.lojaId, lojaId));
    }
    return true;
  });
}
