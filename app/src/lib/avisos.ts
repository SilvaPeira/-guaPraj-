import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { descreverHorario } from "./agenda";
import { notificar, type Aviso } from "./notificar";
import { bolinhas, ETAPAS, etapaDo, previsao } from "./acompanhamento";
import { ROTULO_STATUS } from "./status";
import { linkWhatsApp } from "./telefone";
import { textoMeio } from "./pedidos";
import { dataBonita } from "./tempo";
import type { StatusPedido } from "./status";

// Avisos para o cliente e para a loja (seção 3 do plano): ficam no app (/avisos), vão como
// notificação para os aparelhos que aceitaram e, com provedor configurado, também por WhatsApp.

export type Evento = Extract<StatusPedido, "confirmado" | "saiu" | "chegou" | "entregue" | "retirado" | "pronto_retirada" | "nao_entregue" | "cancelado"> | "reagendado";

async function dadosDoPedido(pedidoId: string) {
  const db = await getDb();
  const [r] = await db
    .select({
      p: schema.pedidos,
      loja: { nome: schema.lojas.nome, slug: schema.lojas.slug, telefone: schema.lojas.telefone, donoId: schema.lojas.donoId },
      cliente: { id: schema.usuarios.id, nome: schema.usuarios.nome, telefone: schema.usuarios.telefone },
    })
    .from(schema.pedidos)
    .innerJoin(schema.lojas, eq(schema.lojas.id, schema.pedidos.lojaId))
    .innerJoin(schema.usuarios, eq(schema.usuarios.id, schema.pedidos.clienteId))
    .where(eq(schema.pedidos.id, pedidoId))
    .limit(1);
  return r ?? null;
}

export function textoAviso(evento: Evento, d: NonNullable<Awaited<ReturnType<typeof dadosDoPedido>>>): string | null {
  const { p, loja } = d;
  const quando = `${dataBonita(p.data).toLowerCase()}, ${descreverHorario(p.tipoHorario, p.horaInicio, p.horaFim)}`;
  switch (evento) {
    case "confirmado":
      return `✅ ${loja.nome}: seu pedido #${p.numero} está confirmado para ${quando}.`;
    case "saiu":
      return `🚚 ${loja.nome}: seu pedido #${p.numero} saiu para entrega!${p.cascosTroca ? ` Deixe ${p.cascosTroca} casco(s) vazio(s) separado(s).` : ""}${p.temAlcool ? " Tenha um documento com foto em mãos." : ""}`;
    case "chegou":
      return `🏠 ${loja.nome}: seu pedido #${p.numero} chegou! O entregador está no seu endereço.${p.cascosTroca ? " Tenha o casco vazio em mãos." : ""}${p.temAlcool ? " Tenha um documento com foto." : ""}`;
    case "pronto_retirada":
      return `📦 ${loja.nome}: seu pedido #${p.numero} está pronto para retirada. Código: ${p.codigoRetirada ?? "-"}.`;
    case "entregue":
    case "retirado":
      return `💧 Pedido #${p.numero} da ${loja.nome} ${evento === "entregue" ? "entregue" : "retirado"}. Como foi? Avalie em 1 toque.`;
    case "nao_entregue":
      return `⚠️ ${loja.nome}: não conseguimos concluir o pedido #${p.numero} (${p.motivo ?? "sem motivo"}). A loja vai combinar uma nova data com você.`;
    case "reagendado":
      return `📅 ${loja.nome}: seu pedido #${p.numero} foi remarcado para ${quando}.`;
    case "cancelado":
      return `❌ ${loja.nome}: o pedido #${p.numero} foi cancelado (${p.motivo ?? "sem motivo"}).`;
    default:
      return null;
  }
}

/**
 * Notificação do celular como nos apps de entrega: uma só por pedido (cada etapa substitui a anterior),
 * com a etapa no título, 🟢🟢🟢⚪ e quando chega, a imagem da barra de progresso e botões.
 */
function notificacaoDoPedido(d: NonNullable<Awaited<ReturnType<typeof dadosDoPedido>>>): Aviso["push"] {
  const { p, loja } = d;
  const etapa = etapaDo(p.status, p.modo);
  // Cancelado / não entregue: o texto normal basta (só substitui a notificação do pedido).
  if (!etapa) return { tag: `pedido-${p.id}` };
  const base = (process.env.APP_URL ?? "").replace(/\/$/, "");
  const acoes: NonNullable<Aviso["push"]>["acoes"] = [{ acao: "ver", titulo: "Ver pedido", link: `/pedidos/${p.id}` }];
  if (loja.telefone) acoes.push({ acao: "loja", titulo: "Falar com a loja", link: linkWhatsApp(loja.telefone) });
  return {
    titulo: `Pedido #${p.numero} · ${ROTULO_STATUS[p.status]}`,
    texto: `${etapa ? `${bolinhas(etapa, ETAPAS[p.modo].length)}  ` : ""}${loja.nome} · ${previsao(p)}`,
    tag: `pedido-${p.id}`,
    imagem: etapa && base ? `${base}/api/acompanhamento/imagem?modo=${p.modo}&etapa=${etapa}` : undefined,
    acoes,
  };
}

/** Avisa o cliente sobre uma mudança no pedido. Nunca derruba a operação se o envio falhar. */
export async function avisarCliente(pedidoId: string, evento: Evento): Promise<void> {
  try {
    const d = await dadosDoPedido(pedidoId);
    if (!d) return;
    const texto = textoAviso(evento, d);
    if (texto) await notificar(d.cliente.id, { titulo: d.loja.nome, texto, link: `/pedidos/${d.p.id}`, push: notificacaoDoPedido(d) }, d.cliente.telefone);
  } catch (e) {
    console.error("[avisos] falha ao avisar cliente", pedidoId, e);
  }
}

export async function avisarVarios(pedidoIds: string[], evento: Evento) {
  await Promise.allSettled(pedidoIds.map((id) => avisarCliente(id, evento)));
}

/** Lembretes da véspera: cliente (entrega de amanhã) e loja (pedidos para confirmar). */
export async function enviarLembretesDaVespera(amanha: string): Promise<{ clientes: number; lojas: number; entregadores: number }> {
  const db = await getDb();
  const pedidos = await db
    .select({
      p: schema.pedidos,
      loja: { nome: schema.lojas.nome, telefone: schema.lojas.telefone, donoId: schema.lojas.donoId },
      cliente: { id: schema.usuarios.id, telefone: schema.usuarios.telefone },
    })
    .from(schema.pedidos)
    .innerJoin(schema.lojas, eq(schema.lojas.id, schema.pedidos.lojaId))
    .innerJoin(schema.usuarios, eq(schema.usuarios.id, schema.pedidos.clienteId))
    .where(and(eq(schema.pedidos.data, amanha), inArray(schema.pedidos.status, ["recebido", "confirmado"])));

  let clientes = 0;
  for (const { p, loja, cliente } of pedidos) {
    const quando = descreverHorario(p.tipoHorario, p.horaInicio, p.horaFim);
    const extra = p.origem === "plano" ? " Precisa pular? Toque para ver seu plano." : "";
    await notificar(
      cliente.id,
      { titulo: `Lembrete · ${loja.nome}`, texto: `💧 Amanhã, ${quando}, chega seu pedido #${p.numero}.${extra}`, link: p.origem === "plano" ? "/assinatura" : `/pedidos/${p.id}` },
      cliente.telefone,
    );
    clientes++;
  }

  // Loja: quantos pedidos de amanhã ainda estão sem confirmação.
  const porLoja = new Map<string, { nome: string; telefone: string; donoId: string; n: number }>();
  for (const { p, loja } of pedidos) {
    if (p.status !== "recebido") continue;
    const atual = porLoja.get(p.lojaId) ?? { ...loja, n: 0 };
    atual.n++;
    porLoja.set(p.lojaId, atual);
  }
  let lojas = 0;
  for (const l of porLoja.values()) {
    await notificar(l.donoId, { titulo: "Pedidos de amanhã", texto: `📋 Você tem ${l.n} pedido(s) para amanhã esperando confirmação.`, link: `/loja?data=${amanha}` }, l.telefone);
    lojas++;
  }

  // Entregador: quantas entregas confirmadas são dele amanhã.
  const porEntregador = new Map<string, { loja: string; n: number }>();
  for (const { p, loja } of pedidos) {
    if (p.status !== "confirmado" || p.modo !== "entrega" || !p.entregadorId) continue;
    const atual = porEntregador.get(p.entregadorId) ?? { loja: loja.nome, n: 0 };
    atual.n++;
    porEntregador.set(p.entregadorId, atual);
  }
  if (porEntregador.size) {
    const tels = await db.select({ id: schema.usuarios.id, telefone: schema.usuarios.telefone }).from(schema.usuarios).where(inArray(schema.usuarios.id, [...porEntregador.keys()]));
    for (const [id, e] of porEntregador) {
      await notificar(id, { titulo: "Entregas de amanhã", texto: `🛵 ${e.loja}: amanhã você tem ${e.n} entrega(s).`, link: "/entregas" }, tels.find((t) => t.id === id)?.telefone);
    }
  }
  return { clientes, lojas, entregadores: porEntregador.size };
}

/** Loja recebe um WhatsApp a cada pedido novo (avulso ou compra adicional). */
export async function avisarLojaNovoPedido(pedidoId: string): Promise<void> {
  try {
    const d = await dadosDoPedido(pedidoId);
    if (!d) return;
    const quando = `${dataBonita(d.p.data).toLowerCase()}, ${descreverHorario(d.p.tipoHorario, d.p.horaInicio, d.p.horaFim)}`;
    await notificar(
      d.loja.donoId,
      {
        titulo: `Novo pedido #${d.p.numero}`,
        texto: `🔔 ${d.cliente.nome ?? "Cliente"} pediu para ${quando}.${d.p.formaPagamento !== "online" && textoMeio(d.p) ? ` Pagamento: ${textoMeio(d.p)}.` : ""} ${d.p.status === "recebido" ? "Confirme na agenda." : "Já confirmado automaticamente."}`,
        link: `/loja?data=${d.p.data}`,
      },
      d.loja.telefone,
    );
  } catch (e) {
    console.error("[avisos] falha ao avisar loja", pedidoId, e);
  }
}

/** Cliente avaliou: avisa a loja (no app sempre; no WhatsApp só nota baixa, para agir rápido). */
export async function avisarLojaAvaliacao(pedidoId: string): Promise<void> {
  try {
    const d = await dadosDoPedido(pedidoId);
    if (!d || !d.p.nota) return;
    const baixa = d.p.nota <= 3;
    await notificar(
      d.loja.donoId,
      {
        titulo: `${baixa ? "Avaliação baixa" : "Nova avaliação"} · pedido #${d.p.numero}`,
        texto: `${"★".repeat(d.p.nota)}${"☆".repeat(5 - d.p.nota)} ${d.cliente.nome ?? "Cliente"} avaliou o pedido #${d.p.numero}${d.p.comentario ? `: “${d.p.comentario}”` : "."}${baixa ? " Responda e fale com o cliente." : ""}`,
        link: "/loja/avaliacoes",
      },
      baixa ? d.loja.telefone : null,
    );
  } catch (e) {
    console.error("[avisos] falha ao avisar avaliação", pedidoId, e);
  }
}

/** Loja respondeu a avaliação: avisa o cliente. */
export async function avisarRespostaAvaliacao(pedidoId: string): Promise<void> {
  try {
    const d = await dadosDoPedido(pedidoId);
    if (!d || !d.p.respostaLoja) return;
    await notificar(d.cliente.id, {
      titulo: `${d.loja.nome} respondeu sua avaliação`,
      texto: `💬 ${d.loja.nome}: “${d.p.respostaLoja}”`,
      link: `/pedidos/${d.p.id}`,
    });
  } catch (e) {
    console.error("[avisos] falha ao avisar resposta", pedidoId, e);
  }
}

/** Pagamento online aprovado: avisa a loja (e confirma para o cliente). */
export async function avisarLojaPagamento(pedidoId: string): Promise<void> {
  try {
    const d = await dadosDoPedido(pedidoId);
    if (!d) return;
    const valor = (d.p.totalCentavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    const meio = d.p.pagamentoMeio === "pix" ? "Pix" : "cartão";
    await notificar(
      d.loja.donoId,
      { titulo: `Pedido #${d.p.numero} pago`, texto: `💳 Pago pelo app (${meio}, ${valor}). Não precisa cobrar na entrega.`, link: `/loja?data=${d.p.data}` },
      d.loja.telefone,
    );
    await notificar(d.cliente.id, { titulo: d.loja.nome, texto: `💳 Recebemos o pagamento do pedido #${d.p.numero} (${valor}). Obrigado!`, link: `/pedidos/${d.p.id}` }, d.cliente.telefone);
  } catch (e) {
    console.error("[avisos] falha ao avisar pagamento", pedidoId, e);
  }
}
