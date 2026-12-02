"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray, isNull, notInArray } from "drizzle-orm";
import { schema } from "@/db";
import { ErroPedido } from "@/lib/pedidos";
import { exigirOperador, mudarStatus, reagendar, registrarCasco } from "@/lib/operacao";
import { normalizarTelefone } from "@/lib/telefone";
import { avisarCliente, avisarVarios, type Evento } from "@/lib/avisos";
import { notificar } from "@/lib/notificar";
import { dataBonita, agoraLocal } from "@/lib/tempo";
import { STATUS_FINAIS } from "@/lib/status";
import type { StatusPedido } from "@/lib/status";
import { entregadoresDaLoja, recursosDaLoja } from "@/lib/planos-app";

export type EstadoOperacao = { erro?: string; ok?: string };

const STATUS: StatusPedido[] = ["confirmado", "separacao", "saiu", "entregue", "pronto_retirada", "retirado", "nao_entregue", "cancelado"];
// O entregador só mexe no que acontece na rua.
const DO_ENTREGADOR: StatusPedido[] = ["saiu", "entregue", "nao_entregue"];

function atualizarTelas() {
  revalidatePath("/loja");
  revalidatePath("/entregas");
}

export async function mudarStatusAcao(_: EstadoOperacao, form: FormData): Promise<EstadoOperacao> {
  const { usuario, loja, ehDono, db } = await exigirOperador();
  const novo = String(form.get("novo") ?? "") as StatusPedido;
  if (!STATUS.includes(novo)) return { erro: "Ação inválida." };
  if (!ehDono && !DO_ENTREGADOR.includes(novo)) return { erro: "Só a loja pode fazer isso." };
  const ids = form.getAll("pedidoId").map(String).filter((x) => /^[0-9a-f-]{36}$/.test(x));
  if (!ids.length) return { erro: "Selecione pelo menos um pedido." };
  const recolhidos = form.get("cascosRecolhidos");
  const cascosBebida: Record<string, number> = {};
  for (const [k, v] of form.entries()) {
    if (k.startsWith("cascoBebida:") && /^[0-9a-f-]{36}$/.test(k.slice(12))) cascosBebida[k.slice(12)] = Math.max(0, Number(v) || 0);
  }
  if (!ehDono) {
    // O entregador mexe só nas entregas dele ou nas que ainda não têm entregador.
    const deOutro = await db
      .select({ id: schema.pedidos.id })
      .from(schema.pedidos)
      .where(and(inArray(schema.pedidos.id, ids), eq(schema.pedidos.lojaId, loja.id), notInArray(schema.pedidos.entregadorId, [usuario.id])));
    if (deOutro.length) return { erro: "Essa entrega é de outro entregador." };
  }
  try {
    const mudaram = await mudarStatus(loja.id, usuario.id, ids, novo, {
      cascosRecolhidos: recolhidos === null ? undefined : Number(recolhidos),
      cascosBebida: Object.keys(cascosBebida).length ? cascosBebida : undefined,
      documentoConferido: form.get("documentoConferido") === "on",
      pagamentoRecebido: form.get("pagamentoRecebido") !== "nao",
      motivo: String(form.get("motivo") ?? "").trim().slice(0, 120) || undefined,
      codigoRetirada: form.get("codigoRetirada") === null ? undefined : String(form.get("codigoRetirada")).trim(),
    });
    if (!ehDono && mudaram.length) {
      // Quem saiu com a entrega sem dono fica sendo o entregador dela.
        await db
        .update(schema.pedidos)
        .set({ entregadorId: usuario.id })
        .where(and(inArray(schema.pedidos.id, mudaram), eq(schema.pedidos.lojaId, loja.id), isNull(schema.pedidos.entregadorId)));
    }
    atualizarTelas();
    if (novo !== "separacao" && novo !== "recebido") await avisarVarios(mudaram, novo as Evento);
    return { ok: ids.length > 1 ? `${mudaram.length} de ${ids.length} pedidos atualizados.` : "Atualizado." };
  } catch (e) {
    if (e instanceof ErroPedido) return { erro: e.message };
    throw e;
  }
}

export async function reagendarAcao(_: EstadoOperacao, form: FormData): Promise<EstadoOperacao> {
  const { usuario, loja } = await exigirOperador();
  try {
    await reagendar(loja.id, usuario.id, String(form.get("pedidoId")), String(form.get("data")));
    atualizarTelas();
    await avisarCliente(String(form.get("pedidoId")), "reagendado");
    return { ok: "Reagendado." };
  } catch (e) {
    if (e instanceof ErroPedido) return { erro: e.message };
    throw e;
  }
}

export async function cascoAcao(form: FormData) {
  const { loja, ehDono } = await exigirOperador();
  if (!ehDono) return;
  const delta = Number(form.get("delta"));
  if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 50) return;
  await registrarCasco(loja.id, String(form.get("clienteId")), delta, delta < 0 ? "Devolvido na loja" : "Ajuste da loja");
  revalidatePath("/loja/cascos");
}

// ───────── Quem faz cada entrega ─────────

/**
 * Loja: atribui (ou tira) o entregador das entregas selecionadas e avisa o entregador.
 * Entregador: "pega" para si uma entrega que ainda não tem entregador.
 */
export async function atribuirEntregadorAcao(_: EstadoOperacao, form: FormData): Promise<EstadoOperacao> {
  const { usuario, loja, db, ehDono } = await exigirOperador();
  const ids = form.getAll("pedidoId").map(String).filter((x) => /^[0-9a-f-]{36}$/.test(x));
  if (!ids.length) return { erro: "Selecione pelo menos uma entrega." };
  const escolhido = String(form.get("entregadorId") ?? "");
  const entregadorId = escolhido === "" ? null : escolhido;

  let equipe: { usuarioId: string; nome: string | null; telefone: string } | undefined;
  if (ehDono) {
    if (entregadorId) {
      [equipe] = await db
        .select({ usuarioId: schema.entregadores.usuarioId, nome: schema.usuarios.nome, telefone: schema.usuarios.telefone })
        .from(schema.entregadores)
        .innerJoin(schema.usuarios, eq(schema.usuarios.id, schema.entregadores.usuarioId))
        .where(and(eq(schema.entregadores.lojaId, loja.id), eq(schema.entregadores.usuarioId, entregadorId)))
        .limit(1);
      if (!equipe) return { erro: "Esse entregador não é da sua equipe." };
    }
  } else if (entregadorId !== usuario.id) {
    return { erro: "Você só pode pegar entregas para você." };
  }

  const abertas = and(
    inArray(schema.pedidos.id, ids),
    eq(schema.pedidos.lojaId, loja.id),
    eq(schema.pedidos.modo, "entrega"),
    notInArray(schema.pedidos.status, [...STATUS_FINAIS]),
  );
  const mudaram = await db
    .update(schema.pedidos)
    .set({ entregadorId })
    // O entregador só pega o que ainda está sem ninguém (dois pegando ao mesmo tempo: fica com o primeiro).
    .where(ehDono ? abertas : and(abertas, isNull(schema.pedidos.entregadorId)))
    .returning({ numero: schema.pedidos.numero, data: schema.pedidos.data, horaInicio: schema.pedidos.horaInicio, horaFim: schema.pedidos.horaFim, enderecoId: schema.pedidos.enderecoId });
  atualizarTelas();
  if (!mudaram.length) return { erro: ehDono ? "Nenhuma entrega em aberto entre as selecionadas." : "Outro entregador já pegou essa entrega." };

  if (equipe) {
    const ends = await db
      .select({ id: schema.enderecos.id, bairro: schema.enderecos.bairro })
      .from(schema.enderecos)
      .where(inArray(schema.enderecos.id, mudaram.map((m) => m.enderecoId).filter((x): x is string => !!x)));
    const hoje = agoraLocal().data;
    const lista = mudaram
      .slice(0, 5)
      .map((m) => `#${m.numero} ${ends.find((e) => e.id === m.enderecoId)?.bairro ?? ""} (${dataBonita(m.data, hoje).toLowerCase()}, ${m.horaInicio}–${m.horaFim})`)
      .join("; ");
    await notificar(
      equipe.usuarioId,
      { titulo: "Nova entrega para você", texto: `🛵 ${loja.nome}: ${mudaram.length} entrega(s) para você. ${lista}${mudaram.length > 5 ? "…" : ""}`, link: "/entregas" },
      equipe.telefone,
    );
  }
  const quem = ehDono ? (equipe ? (equipe.nome ?? "o entregador") : null) : "você";
  return { ok: quem ? `${mudaram.length} entrega(s) com ${quem}.` : `${mudaram.length} entrega(s) sem entregador.` };
}

// ───────── Equipe (entregadores) ─────────

export async function adicionarEntregador(_: EstadoOperacao, form: FormData): Promise<EstadoOperacao> {
  const { loja, db, ehDono } = await exigirOperador();
  if (!ehDono) return { erro: "Só a loja pode cadastrar entregadores." };
  const telefone = normalizarTelefone(String(form.get("telefone") ?? ""));
  const nome = String(form.get("nome") ?? "").trim().slice(0, 60);
  if (!telefone) return { erro: "Celular inválido." };
  if (nome.length < 2) return { erro: "Informe o nome do entregador." };
  const { limiteEntregadores } = await recursosDaLoja(loja.id);
  if (limiteEntregadores !== null && (await entregadoresDaLoja(loja.id)) >= limiteEntregadores) {
    return { erro: `Seu plano do ÁguaPrajá permite ${limiteEntregadores} entregador(es). Mude de plano em Ajustes → Meu plano para cadastrar mais.` };
  }
  let [u] = await db.select().from(schema.usuarios).where(eq(schema.usuarios.telefone, telefone)).limit(1);
  if (u && u.papel !== "entregador") {
    return { erro: "Esse celular já tem cadastro como cliente ou loja. Use outro número para o entregador." };
  }
  if (!u) [u] = await db.insert(schema.usuarios).values({ telefone, nome, papel: "entregador" }).returning();
  await db.insert(schema.entregadores).values({ lojaId: loja.id, usuarioId: u.id }).onConflictDoNothing();
  revalidatePath("/loja/equipe");
  return { ok: `${nome} cadastrado. Ele entra no app com esse celular e vê as entregas do dia.` };
}

export async function removerEntregador(form: FormData) {
  const { loja, db, ehDono } = await exigirOperador();
  if (!ehDono) return;
  await db
    .delete(schema.entregadores)
    .where(and(eq(schema.entregadores.lojaId, loja.id), eq(schema.entregadores.id, String(form.get("id")))));
  revalidatePath("/loja/equipe");
}
