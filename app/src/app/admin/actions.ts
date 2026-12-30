"use server";

import { revalidatePath } from "next/cache";
import { somarMes } from "@/lib/mensalidade";
import { count, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { exigirUsuario } from "@/lib/sessao";
import { normalizarTelefone } from "@/lib/telefone";
import { criarTokenSenha } from "@/lib/otp";
import { urlBase } from "@/lib/url";
import { urlLegivel } from "@/lib/dominio";
import { listarPlanosApp, PLANOS_APP_SUGERIDOS, planoDoTeste, TESTE_GRATIS_DIAS } from "@/lib/planos-app";
import { agoraLocal, somarDias } from "@/lib/tempo";
import { limparLojaDeTeste } from "@/lib/limpar-teste";
import { avisarMudancaPercentual, baixarAdicionais, encerrarAdicionaisAoTrocar } from "@/lib/adicionais";

export async function mudarStatusLoja(form: FormData) {
  await exigirUsuario(["admin"]);
  const id = String(form.get("id") ?? "");
  const status = String(form.get("status") ?? "");
  if (!["aprovada", "suspensa", "pendente"].includes(status) || !/^[0-9a-f-]{36}$/.test(id)) return;
  const obs = String(form.get("observacao") ?? "").trim().slice(0, 300) || null;
  const db = await getDb();
  const [antes] = await db
    .select({ planoAppId: schema.lojas.planoAppId, pagoAte: schema.lojas.planoAppPagoAte, gratisAte: schema.lojas.gratisAte })
    .from(schema.lojas)
    .where(eq(schema.lojas.id, id))
    .limit(1);
  if (!antes) return;
  // Não tem plano grátis: na primeira aprovação, a loja ganha o teste grátis
  // (TESTE_GRATIS_DIAS, com o plano mais completo). Quem já pagou ou já testou não ganha de novo.
  let teste: { planoAppId: string; gratisAte: string } | null = null;
  if (status === "aprovada" && !antes.pagoAte && !antes.gratisAte) {
    const plano = planoDoTeste(await listarPlanosApp());
    if (plano) teste = { planoAppId: antes.planoAppId ?? plano.id, gratisAte: somarDias(agoraLocal().data, TESTE_GRATIS_DIAS - 1) };
  }
  await db
    .update(schema.lojas)
    .set({ status: status as "aprovada" | "suspensa" | "pendente", observacaoAdmin: obs, ...(teste ?? {}) })
    .where(eq(schema.lojas.id, id));
  revalidatePath("/admin");
  revalidatePath("/admin/lojas");
}

export type EstadoLinkSenha = { erro?: string; link?: string; telefone?: string };

/** Gera um link de uso único (24 h) para a pessoa criar uma senha nova. */
export async function gerarLinkSenha(_: EstadoLinkSenha, form: FormData): Promise<EstadoLinkSenha> {
  await exigirUsuario(["admin"]);
  const telefone = normalizarTelefone(String(form.get("telefone") ?? ""));
  if (!telefone) return { erro: "Celular inválido." };
  const db = await getDb();
  const [u] = await db.select({ id: schema.usuarios.id }).from(schema.usuarios).where(eq(schema.usuarios.telefone, telefone)).limit(1);
  if (!u) return { erro: "Não há conta com este celular." };
  const token = await criarTokenSenha(telefone);
  return { telefone, link: urlLegivel(`${await urlBase()}/entrar/nova-senha?tel=${telefone}&t=${token}`) };
}

// ───────────── Planos do app ─────────────

export type EstadoPlanoApp = { erro?: string; ok?: string };

const reaisParaCentavos = (v: FormDataEntryValue | null) => {
  const n = Number(String(v ?? "").replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
};
const limite = (v: FormDataEntryValue | null) => {
  const t = String(v ?? "").trim();
  if (!t) return null; // vazio = ilimitado
  const n = Number(t);
  return Number.isInteger(n) && n >= 0 ? n : undefined;
};

export async function salvarPlanoApp(_: EstadoPlanoApp, form: FormData): Promise<EstadoPlanoApp> {
  await exigirUsuario(["admin"]);
  const id = String(form.get("id") ?? "");
  const nome = String(form.get("nome") ?? "").trim().slice(0, 40);
  const preco = reaisParaCentavos(form.get("preco"));
  const limiteAssinantes = limite(form.get("limiteAssinantes"));
  const limiteEntregadores = limite(form.get("limiteEntregadores"));
  if (nome.length < 2) return { erro: "Dê um nome ao plano." };
  if (preco === null) return { erro: "Preço inválido." };
  if (limiteAssinantes === undefined || limiteEntregadores === undefined) return { erro: "Limites devem ser números inteiros (ou vazio para ilimitado)." };
  // Assinante adicional: só faz sentido em plano com limite.
  const textoPct = String(form.get("adicionalPercentual") ?? "").trim().replace("%", "").replace(",", ".");
  const pct = textoPct === "" ? null : Number(textoPct);
  if (pct !== null && !(pct > 0 && pct <= 100 && Math.abs(pct * 100 - Math.round(pct * 100)) < 1e-6)) return { erro: "Assinante adicional: de 0,01 a 100% (ou vazio para não oferecer)." };
  const adicionalPercentual = limiteAssinantes === null ? null : pct;
  const valores = {
    nome,
    precoCentavos: preco,
    descricao: String(form.get("descricao") ?? "").trim().slice(0, 200) || null,
    limiteAssinantes,
    adicionalPercentual,
    limiteEntregadores,
    pagamentoOnline: form.get("pagamentoOnline") === "on",
    produtosExtras: form.get("produtosExtras") === "on",
    appProprio: form.get("appProprio") === "on",
    ordem: Number(form.get("ordem")) || 0,
  };
  const db = await getDb();
  if (/^[0-9a-f-]{36}$/.test(id)) {
    const [antes] = await db.select({ pct: schema.planosApp.adicionalPercentual }).from(schema.planosApp).where(eq(schema.planosApp.id, id)).limit(1);
    await db.update(schema.planosApp).set(valores).where(eq(schema.planosApp.id, id));
    if (antes && antes.pct !== adicionalPercentual) await avisarMudancaPercentual(id, adicionalPercentual);
  } else {
    await db.insert(schema.planosApp).values(valores);
  }
  revalidatePath("/admin/planos");
  return { ok: "Plano salvo." };
}

export async function acaoPlanoApp(form: FormData) {
  await exigirUsuario(["admin"]);
  const id = String(form.get("id") ?? "");
  const acao = String(form.get("acao") ?? "");
  const db = await getDb();
  if (acao === "sugeridos") {
    const [r] = await db.select({ n: count() }).from(schema.planosApp);
    if (!r?.n) await db.insert(schema.planosApp).values(PLANOS_APP_SUGERIDOS);
  } else if (/^[0-9a-f-]{36}$/.test(id) && acao === "alternar") {
    const [p] = await db.select().from(schema.planosApp).where(eq(schema.planosApp.id, id)).limit(1);
    if (p) await db.update(schema.planosApp).set({ ativo: !p.ativo }).where(eq(schema.planosApp.id, id));
  } else if (/^[0-9a-f-]{36}$/.test(id) && acao === "excluir") {
    // Plano em uso (ou com mensalidade já paga) não some: só dá para desativar.
    const [r] = await db.select({ n: count() }).from(schema.lojas).where(eq(schema.lojas.planoAppId, id));
    const [m] = await db.select({ n: count() }).from(schema.mensalidades).where(eq(schema.mensalidades.planoAppId, id));
    if (!r?.n && !m?.n) await db.delete(schema.planosApp).where(eq(schema.planosApp.id, id));
  }
  revalidatePath("/admin/planos");
}

// ───────────── Plano de cada loja ─────────────

export type EstadoPlanoLoja = { erro?: string; ok?: string };

export async function definirPlanoLoja(_: EstadoPlanoLoja, form: FormData): Promise<EstadoPlanoLoja> {
  await exigirUsuario(["admin"]);
  const lojaId = String(form.get("lojaId") ?? "");
  const planoId = String(form.get("planoId") ?? "");
  const pagoAte = String(form.get("pagoAte") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(lojaId)) return { erro: "Loja inválida." };
  if (pagoAte && !/^\d{4}-\d{2}-\d{2}$/.test(pagoAte)) return { erro: "Data inválida." };
  const db = await getDb();
  await encerrarAdicionaisAoTrocar(lojaId, /^[0-9a-f-]{36}$/.test(planoId) ? planoId : null);
  await db
    .update(schema.lojas)
    .set({ planoAppId: /^[0-9a-f-]{36}$/.test(planoId) ? planoId : null, planoAppPagoAte: pagoAte || null })
    .where(eq(schema.lojas.id, lojaId));
  revalidatePath("/admin/lojas");
  revalidatePath("/admin");
  return { ok: "Plano da loja salvo." };
}

/** Pagamento recebido: estende o plano por 1 mês (a partir do vencimento ou de hoje). */
export type EstadoMensalidade = { erro?: string; ok?: string };

/** "Recebi a mensalidade": a loja fica paga por mais 1 mês (a partir do vencimento, ou de hoje se já venceu). */
export async function registrarMensalidade(_: EstadoMensalidade, form: FormData): Promise<EstadoMensalidade> {
  await exigirUsuario(["admin"]);
  const lojaId = String(form.get("lojaId") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(lojaId)) return { erro: "Loja inválida." };
  const db = await getDb();
  const [l] = await db.select({ pagoAte: schema.lojas.planoAppPagoAte, planoAppId: schema.lojas.planoAppId }).from(schema.lojas).where(eq(schema.lojas.id, lojaId)).limit(1);
  if (!l) return { erro: "Loja não encontrada." };
  // Só os adicionais que estavam no valor mostrado no botão.
  const adicionais = String(form.get("adicionais") ?? "").split(",").filter((x) => /^[0-9a-f-]{36}$/.test(x));
  const hoje = agoraLocal().data;
  const base = l.pagoAte && l.pagoAte >= hoje ? l.pagoAte : hoje;
  const novo = somarMes(base);
  await db.transaction(async (tx) => {
    await tx.update(schema.lojas).set({ planoAppPagoAte: novo }).where(eq(schema.lojas.id, lojaId));
    await baixarAdicionais(tx, lojaId, l.planoAppId, adicionais, null);
  });
  revalidatePath("/admin/lojas");
  revalidatePath("/admin");
  return { ok: `Mensalidade registrada. Pago até ${novo.slice(8, 10)}/${novo.slice(5, 7)}/${novo.slice(0, 4)}.` };
}


export type EstadoBeneficio = { erro?: string; ok?: string };

/** Desconto na mensalidade (%, com prazo opcional) e/ou período grátis para uma loja. */
export async function definirBeneficio(_: EstadoBeneficio, form: FormData): Promise<EstadoBeneficio> {
  await exigirUsuario(["admin"]);
  const lojaId = String(form.get("lojaId") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(lojaId)) return { erro: "Loja inválida." };
  const data = (campo: string) => {
    const v = String(form.get(campo) ?? "").trim();
    return v === "" ? null : /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined;
  };
  const textoPct = String(form.get("desconto") ?? "").trim().replace(",", ".");
  const pct = textoPct === "" ? 0 : Number(textoPct);
  if (!Number.isFinite(pct) || pct < 0 || pct > 100 || !Number.isInteger(pct)) return { erro: "Desconto de 0 a 100% (número inteiro)." };
  const descontoAte = data("descontoAte");
  const gratisAte = data("gratisAte");
  if (descontoAte === undefined || gratisAte === undefined) return { erro: "Data inválida." };
  const hoje = agoraLocal().data;
  if (pct > 0 && descontoAte && descontoAte < hoje) return { erro: "O fim do desconto já passou." };
  if (gratisAte && gratisAte < hoje) return { erro: "A data do grátis já passou." };
  const db = await getDb();
  await db
    .update(schema.lojas)
    .set({ descontoMensalidade: pct > 0 ? pct : null, descontoAte: pct > 0 ? descontoAte : null, gratisAte })
    .where(eq(schema.lojas.id, lojaId));
  revalidatePath("/admin/lojas");
  revalidatePath("/admin");
  revalidatePath("/loja/plano");
  const partes = [pct > 0 ? `desconto de ${pct}%${descontoAte ? ` até ${descontoAte.split("-").reverse().join("/")}` : ""}` : null, gratisAte ? `grátis até ${gratisAte.split("-").reverse().join("/")}` : null].filter(Boolean);
  return { ok: partes.length ? `Salvo: ${partes.join(" e ")}.` : "Benefícios removidos." };
}

/** Um toque: coloca a loja no plano e libera por 30 dias (ou mantém a data, se já vai além). */
export async function ativarPlanoLoja(form: FormData) {
  await exigirUsuario(["admin"]);
  const lojaId = String(form.get("lojaId") ?? "");
  const planoId = String(form.get("planoId") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(lojaId) || !/^[0-9a-f-]{36}$/.test(planoId)) return;
  const db = await getDb();
  const [l] = await db.select({ pagoAte: schema.lojas.planoAppPagoAte }).from(schema.lojas).where(eq(schema.lojas.id, lojaId)).limit(1);
  if (!l) return;
  await encerrarAdicionaisAoTrocar(lojaId, planoId);
  const [a, m, d] = agoraLocal().data.split("-").map(Number);
  const em30 = new Date(Date.UTC(a, m - 1, d + 30)).toISOString().slice(0, 10);
  const pagoAte = l.pagoAte && l.pagoAte > em30 ? l.pagoAte : em30;
  await db.update(schema.lojas).set({ planoAppId: planoId, planoAppPagoAte: pagoAte }).where(eq(schema.lojas.id, lojaId));
  revalidatePath("/admin/lojas");
  revalidatePath("/admin");
  revalidatePath("/loja/plano");
  revalidatePath("/loja/marca");
}

/** Esconde (ou mostra de novo) uma loja de teste: clientes e outras lojas deixam de vê-la; o admin continua vendo. */
export async function ocultarLoja(form: FormData) {
  await exigirUsuario(["admin"]);
  const id = String(form.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) return;
  const oculta = form.get("oculta") === "1";
  const db = await getDb();
  await db.update(schema.lojas).set({ oculta }).where(eq(schema.lojas.id, id));
  revalidatePath("/admin/lojas");
  revalidatePath("/", "layout");
}

export type EstadoLimpeza = { erro?: string; ok?: string };

/** Zera o faturamento e o plano de uma loja de teste (e, se marcado, os pedidos e as assinaturas dela). */
export async function limparTeste(_: EstadoLimpeza, form: FormData): Promise<EstadoLimpeza> {
  await exigirUsuario(["admin"]);
  const lojaId = String(form.get("lojaId") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(lojaId)) return { erro: "Loja inválida." };
  if (form.get("confirmo") !== "on") return { erro: "Marque que entendeu que não dá para desfazer." };
  const comPedidos = form.get("comPedidos") === "on";
  if (!(await limparLojaDeTeste(lojaId, comPedidos))) return { erro: "Só dá para limpar loja de teste: oculte a loja dos clientes primeiro." };
  revalidatePath("/", "layout");
  return { ok: comPedidos ? "Faturamento, plano, pedidos e assinaturas apagados." : "Faturamento e plano apagados." };
}
