import "server-only";
import { and, desc, eq, inArray, or } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { api, ErroPagamento, modoPagamento, tokenPlataforma, type PagamentoMP } from "./mercadopago";
import { aplicarDesconto, calcularSituacao, listarPlanosApp, type SituacaoPlano } from "./planos-app";
import { agoraLocal, somarDias } from "./tempo";
import { notificar } from "./notificar";
import { telefonesAdmin } from "./destino";
import { formatarReais } from "./validacao";
import { adicionaisPendentes, baixarAdicionais } from "./adicionais";

// Mensalidade do plano AJTech paga pela própria loja no app (Pix ou cartão no Mercado Pago),
// na conta da AJTech. Pagou: fica no ar por mais um mês, sem o admin precisar registrar.

/** Mesmo dia no mês seguinte (31/01 → 28/02). */
export function somarMes(data: string): string {
  const [a, m, d] = data.split("-").map(Number);
  const ultimoDia = new Date(Date.UTC(a, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(a, m, Math.min(d, ultimoDia))).toISOString().slice(0, 10);
}

/**
 * Até quando a loja fica paga se pagar mais um mês agora: conta a partir do que vencer por último
 * entre o pago, o período grátis e hoje (pagar adiantado não perde dias).
 */
export function novoVencimento(loja: { planoAppPagoAte: string | null; gratisAte: string | null }, hoje = agoraLocal().data): string {
  const datas = [hoje, loja.planoAppPagoAte, loja.gratisAte].filter((d): d is string => !!d);
  return somarMes(datas.sort().at(-1)!);
}

/** Valor a cobrar no mês (com o desconto do admin, mesmo durante o período grátis). */
export function valorDoMes(s: SituacaoPlano): number {
  if (!s.escolhido || s.escolhido.precoCentavos === 0) return 0;
  return s.desconto ? aplicarDesconto(s.escolhido.precoCentavos, s.desconto.percentual) : s.escolhido.precoCentavos;
}

export async function dadosDaLoja(lojaId: string) {
  const db = await getDb();
  const [loja] = await db.select().from(schema.lojas).where(eq(schema.lojas.id, lojaId)).limit(1);
  if (!loja) throw new ErroPagamento("Loja não encontrada.");
  const sit = calcularSituacao(loja, await listarPlanosApp());
  const adicionais = await adicionaisPendentes(lojaId);
  // O desconto da mensalidade não vale para os adicionais.
  return { loja, sit, adicionais, valor: valorDoMes(sit) + adicionais.centavos };
}

/** Cria a cobrança da mensalidade e devolve o link de pagamento (Mercado Pago ou a tela de teste). */
export async function cobrarMensalidade(lojaId: string, base: string): Promise<string> {
  const modo = modoPagamento();
  if (modo === "desligado") throw new ErroPagamento("O pagamento pelo app ainda não está ligado. Combine pelo WhatsApp.");
  const { loja, sit, valor, adicionais } = await dadosDaLoja(lojaId);
  if (!sit.escolhido || valor <= 0) throw new ErroPagamento("Escolha um plano pago antes de pagar.");
  const db = await getDb();
  const [m] = await db.insert(schema.mensalidades).values({ lojaId, planoAppId: sit.escolhido.id, valorCentavos: valor, adicionaisCentavos: adicionais.centavos, adicionaisIds: adicionais.ids }).returning();
  if (modo === "simulado") return `${base}/loja/plano/pagar/${m.id}`;

  const voltar = `${base}/loja/plano?pagamento=retorno`;
  const pref = await api<{ init_point: string }>(await tokenPlataforma(), "/checkout/preferences", {
    method: "POST",
    body: JSON.stringify({
      items: [{ id: m.id, title: `AJTech · Plano ${sit.escolhido.nome}${adicionais.ids.length ? ` + ${adicionais.ids.length} adicionais` : ""} · ${loja.nome}`, quantity: 1, unit_price: valor / 100, currency_id: "BRL" }],
      external_reference: `mensalidade:${m.id}`,
      notification_url: `${base}/api/mercadopago/mensalidade`,
      back_urls: { success: voltar, pending: voltar, failure: voltar },
      auto_return: "approved",
      payment_methods: { excluded_payment_types: [{ id: "ticket" }, { id: "atm" }], installments: 1 },
    }),
  });
  return pref.init_point;
}

/** Pagamento aprovado: marca a mensalidade e estende o plano da loja (só uma vez por mensalidade). */
export async function confirmarMensalidade(mensalidadeId: string, pagamentoId: string, meio: "pix" | "cartao"): Promise<boolean> {
  const db = await getDb();
  const [m] = await db.select().from(schema.mensalidades).where(eq(schema.mensalidades.id, mensalidadeId)).limit(1);
  if (!m) return false;
  const [loja] = await db.select().from(schema.lojas).where(eq(schema.lojas.id, m.lojaId)).limit(1);
  if (!loja) return false;
  const ate = novoVencimento(loja);
  // Tudo junto: ou a mensalidade, o vencimento e a baixa dos adicionais valem, ou nada vale (e o aviso repetido tenta de novo).
  const baixado = await db.transaction(async (tx) => {
    const marcou = await tx
      .update(schema.mensalidades)
      .set({ status: "pago", pagamentoId, meio, pagoAte: ate, pagoEm: new Date() })
      .where(and(eq(schema.mensalidades.id, m.id), or(eq(schema.mensalidades.status, "pendente"), eq(schema.mensalidades.status, "falhou"))))
      .returning({ id: schema.mensalidades.id });
    if (!marcou.length) return null; // já estava paga (aviso repetido)
    await tx.update(schema.lojas).set({ planoAppId: m.planoAppId, planoAppPagoAte: ate }).where(eq(schema.lojas.id, loja.id));
    return baixarAdicionais(tx, loja.id, m.planoAppId, m.adicionaisIds, m.id);
  });
  if (baixado === null) return false;
  // Duas cobranças abertas e pagas com os mesmos adicionais: o admin precisa saber para devolver.
  const repetido = m.adicionaisCentavos - baixado;

  const dataBr = `${ate.slice(8, 10)}/${ate.slice(5, 7)}/${ate.slice(0, 4)}`;
  await notificar(loja.donoId, { titulo: "Mensalidade paga", texto: `✅ Recebemos a mensalidade da AJTech (${formatarReais(m.valorCentavos)}). Sua loja está paga até ${dataBr}. Obrigado!`, link: "/loja/plano" }, loja.telefone);
  const admins = await db.select({ id: schema.usuarios.id }).from(schema.usuarios).where(eq(schema.usuarios.papel, "admin"));
  const aviso = { titulo: "Mensalidade recebida", texto: `💰 ${loja.nome} pagou a mensalidade pelo app (${formatarReais(m.valorCentavos)}, ${meio === "pix" ? "Pix" : "cartão"}). Paga até ${dataBr}.${repetido > 0 ? ` ⚠️ ${formatarReais(repetido)} de assinantes adicionais já tinham sido pagos em outra cobrança: devolva ou desconte.` : ""}`, link: "/admin/lojas" };
  if (admins.length) for (const a of admins) await notificar(a.id, aviso);
  else for (const t of telefonesAdmin()) await notificar(null, aviso, t);
  return true;
}

/** Consulta o pagamento na conta da AJTech e atualiza a mensalidade (nunca confia só no aviso). */
export async function processarPagamentoMensalidade(pagamentoId: string): Promise<{ mensalidadeId: string; pago: boolean } | null> {
  if (!/^\d{1,20}$/.test(pagamentoId) || modoPagamento() !== "real") return null;
  const pg = await api<PagamentoMP>(await tokenPlataforma(), `/v1/payments/${pagamentoId}`);
  const ref = /^mensalidade:([0-9a-f-]{36})$/.exec(pg.external_reference ?? "");
  if (!ref) return null;
  const db = await getDb();
  const [m] = await db.select().from(schema.mensalidades).where(eq(schema.mensalidades.id, ref[1])).limit(1);
  if (!m) return null;
  if (pg.status === "approved") {
    if (Math.round((pg.transaction_amount ?? 0) * 100) < m.valorCentavos) {
      console.error("[mensalidade] valor pago menor que a mensalidade", m.id, pg.transaction_amount);
      return { mensalidadeId: m.id, pago: false };
    }
    const meio = pg.payment_method_id === "pix" || pg.payment_type_id === "bank_transfer" ? "pix" : "cartao";
    await confirmarMensalidade(m.id, String(pg.id), meio);
    return { mensalidadeId: m.id, pago: true };
  }
  if ((pg.status === "rejected" || pg.status === "cancelled") && m.status === "pendente") {
    await db.update(schema.mensalidades).set({ status: "falhou" }).where(eq(schema.mensalidades.id, m.id));
  }
  return { mensalidadeId: m.id, pago: false };
}

/** Situação da última tentativa de pagamento da loja (para a tela "Meu plano"). */
export async function ultimaMensalidade(lojaId: string) {
  const db = await getDb();
  const [m] = await db.select().from(schema.mensalidades).where(eq(schema.mensalidades.lojaId, lojaId)).orderBy(desc(schema.mensalidades.criadoEm)).limit(1);
  return m ?? null;
}

/**
 * Lembrete de vencimento (cron diário): 3 dias antes e no dia em que o plano (ou o teste grátis) acaba.
 * Só para lojas aprovadas com plano pago escolhido.
 */
export async function avisarMensalidadesVencendo(hoje = agoraLocal().data): Promise<number> {
  const db = await getDb();
  const planos = await listarPlanosApp();
  const alvos = [somarDias(hoje, 3), hoje];
  const lojas = await db
    .select()
    .from(schema.lojas)
    .where(and(eq(schema.lojas.status, "aprovada"), or(inArray(schema.lojas.planoAppPagoAte, alvos), inArray(schema.lojas.gratisAte, alvos))));
  let n = 0;
  for (const l of lojas) {
    const sit = calcularSituacao(l, planos, hoje);
    const adicionais = await adicionaisPendentes(l.id);
    const valor = valorDoMes(sit) + adicionais.centavos;
    if (!sit.escolhido || valor <= 0) continue;
    // Vale o que vence por último (pago ou grátis); só avisa se for um dos dias-alvo.
    const vence = [l.planoAppPagoAte, l.gratisAte].filter((d): d is string => !!d).sort().at(-1)!;
    if (!alvos.includes(vence)) continue;
    const quando = vence === hoje ? "hoje" : "em 3 dias";
    await notificar(
      l.donoId,
      { titulo: "Mensalidade da AJTech", texto: `📅 Seu plano ${sit.escolhido.nome} vence ${quando}. Pague ${formatarReais(valor)}${adicionais.centavos ? ` (inclui ${formatarReais(adicionais.centavos)} de assinantes adicionais)` : ""} pelo app (Pix ou cartão) para a loja continuar no ar.`, link: "/loja/plano" },
      l.telefone,
    );
    n++;
  }
  return n;
}
