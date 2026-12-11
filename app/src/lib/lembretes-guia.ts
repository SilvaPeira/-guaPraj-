import "server-only";
import { and, eq, ne } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { notificar } from "@/lib/notificar";
import { marcarGuia, passosDaLoja } from "@/lib/primeiros-passos";
import { somarDias } from "@/lib/tempo";

/** Passos que a loja consegue fazer sozinha (aprovação, 1º pedido e 1ª assinatura não dependem só dela). */
const LEMBRAR: Record<string, string> = {
  produtos: "confira o preço do galão e cadastre o que mais você vende (gás, gelo, bebidas)",
  ajustes: "confira até onde você entrega, a taxa e os horários, e salve",
  pagamento: "cadastre sua chave Pix para o cliente pagar na entrega",
  plano: "crie seu plano de assinatura (ex.: 4 galões por mês) e garanta a venda todo mês",
  marca: "coloque a logo e as cores da sua loja",
  divulgar: "mande o convite pronto para seus clientes pedirem pelo app",
};
/** Espera entre um lembrete e outro e o máximo de lembretes por loja. */
export const DIAS_ENTRE_LEMBRETES = 3;
export const MAX_LEMBRETES = 4;

/**
 * Roda 1x por dia (cron): a loja parada num passo do guia "Primeiros passos" recebe um lembrete
 * no WhatsApp (e no app) com o link direto para a tela. No máximo a cada 3 dias e 4 vezes no total.
 * Lojas ocultas (teste) e suspensas ficam de fora; loja criada há menos de 2 dias também.
 */
export async function lembrarPassosParados(hoje: string): Promise<{ lembradas: number }> {
  const db = await getDb();
  const lojas = await db
    .select()
    .from(schema.lojas)
    .where(and(eq(schema.lojas.oculta, false), ne(schema.lojas.status, "suspensa")));
  let lembradas = 0;
  for (const loja of lojas) {
    const guia = loja.guia ?? {};
    if ((guia.lembretes ?? 0) >= MAX_LEMBRETES) continue;
    if (guia.lembreteEm && guia.lembreteEm > somarDias(hoje, -DIAS_ENTRE_LEMBRETES)) continue;
    const criada = loja.criadoEm.toISOString().slice(0, 10);
    if (criada > somarDias(hoje, -2)) continue;
    const passo = (await passosDaLoja(db, loja)).find((p) => !p.feito && LEMBRAR[p.id]);
    if (!passo) continue;
    await notificar(
      loja.donoId,
      {
        titulo: "Primeiros passos",
        texto: `Oi! Falta pouco para a ${loja.nome} vender pelo ÁguaPrajá. Próximo passo: ${LEMBRAR[passo.id]}. Leva 2 minutos:`,
        link: passo.href,
      },
      loja.telefone,
    );
    await marcarGuia(db, loja, { lembreteEm: hoje, lembretes: (guia.lembretes ?? 0) + 1 });
    lembradas++;
  }
  return { lembradas };
}
