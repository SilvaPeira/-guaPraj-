"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { schema } from "@/db";
import { exigirLoja } from "@/lib/loja";
import { reaisParaCentavos } from "@/lib/validacao";
import { ErroPedido } from "@/lib/pedidos";
import type { EstadoCasco, RegrasCasco } from "@/lib/cascos";
import {
  cobrarCascosEmprestados,
  criarLocal,
  definirTotalCascos,
  devolverCascos,
  encerrarLocal,
  lancarCascos,
  receberAluguel,
  receberAluguelLocal,
  removerCascoDoLocal,
  salvarCascoDoLocal,
  salvarLocal,
  salvarRegrasCasco,
} from "@/lib/cascos-loja";

export type EstadoForm = { erro?: string; ok?: string };

const ESTADOS: EstadoCasco[] = ["bom", "amassado", "sujo", "vencido"];
const estado = (v: FormDataEntryValue | null): EstadoCasco => (ESTADOS.find((e) => e === v) ?? "bom");
const data = (v: FormDataEntryValue | null) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v ?? "")) ? String(v) : null);
const texto = (v: FormDataEntryValue | null, max = 120) => String(v ?? "").trim().slice(0, max);
/** Inteiro opcional: vazio = null; fora da faixa = undefined (erro). */
function inteiroOpc(v: FormDataEntryValue | null, min: number, max: number): number | null | undefined {
  const s = String(v ?? "").trim();
  if (s === "") return null;
  const n = Number(s);
  return Number.isInteger(n) && n >= min && n <= max ? n : undefined;
}

async function executar(fn: () => Promise<unknown>, ok: string): Promise<EstadoForm> {
  try {
    await fn();
  } catch (e) {
    if (e instanceof ErroPedido) return { erro: e.message };
    throw e;
  }
  revalidatePath("/loja/cascos");
  return { ok };
}

// ── Regras (cada loja liga e define as suas) ──

export async function salvarRegras(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const { loja } = await exigirLoja();
  const comodato = form.get("comodato") === "on";
  const aluguel = form.get("aluguel") === "on";
  const limiteC = inteiroOpc(form.get("comodatoLimite"), 1, 99);
  const prazo = inteiroOpc(form.get("comodatoPrazo"), 1, 365);
  const limiteA = inteiroOpc(form.get("aluguelLimite"), 1, 99);
  const caucaoTxt = texto(form.get("comodatoCaucao"));
  const caucao = caucaoTxt ? reaisParaCentavos(caucaoTxt) : null;
  const valorTxt = texto(form.get("aluguelValor"));
  const valor = valorTxt ? reaisParaCentavos(valorTxt) : null;
  const aviso = inteiroOpc(form.get("avisoVencimento"), 1, 365);
  if (limiteC === undefined || limiteA === undefined) return { erro: "Limite por cliente entre 1 e 99 cascos (ou deixe vazio)." };
  if (prazo === undefined) return { erro: "Prazo do comodato entre 1 e 365 dias (ou deixe vazio)." };
  if (aviso === undefined) return { erro: "Aviso de vencimento entre 1 e 365 dias (ou deixe vazio)." };
  if (caucaoTxt && caucao === null) return { erro: "Valor da caução inválido." };
  if (valorTxt && valor === null) return { erro: "Valor do aluguel inválido." };
  if (aluguel && !valor) return { erro: "Informe o valor do aluguel por casco por mês." };
  const regras: RegrasCasco = {
    comodato: { ativo: comodato, limitePorCliente: limiteC, prazoDias: prazo, caucaoCentavos: caucao || null },
    aluguel: { ativo: aluguel, valorMensalCentavos: valor || null, limitePorCliente: limiteA },
    validade: form.get("validade") === "casco" ? "casco" : "lote",
    avisoVencimentoDias: aviso,
  };
  await salvarRegrasCasco(loja.id, regras);
  revalidatePath("/loja/cascos");
  return { ok: "Regras salvas." };
}

// ── Estoque e lançamentos ──

export async function salvarTotal(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const { loja } = await exigirLoja();
  const total = inteiroOpc(form.get("total"), 0, 99999);
  if (total === undefined) return { erro: "Informe um número de cascos válido." };
  await definirTotalCascos(loja.id, total);
  revalidatePath("/loja/cascos");
  return { ok: "Total salvo." };
}

export async function lancar(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const { loja, usuario } = await exigirLoja();
  const tipo = String(form.get("tipo"));
  const qtd = inteiroOpc(form.get("qtd"), 1, 9999);
  if (!qtd) return { erro: "Informe quantos cascos." };
  if (tipo !== "compra" && tipo !== "baixa" && tipo !== "emprestimo") return { erro: "Escolha o tipo de lançamento." };
  const clienteId = String(form.get("clienteId") ?? "");
  if (tipo === "emprestimo" && !clienteId) return { erro: "Escolha o cliente." };
  return executar(
    () =>
      lancarCascos(loja.id, usuario.id, {
        tipo,
        qtd,
        nota: texto(form.get("nota")),
        clienteId,
        modalidade: form.get("modalidade") === "comodato" ? "comodato" : form.get("modalidade") === "aluguel" ? "aluguel" : "pendente",
        pagouAgora: form.get("pagouAgora") === "on",
      }),
    "Lançado.",
  );
}

// ── Empréstimos ──

export async function devolver(form: FormData) {
  const { loja, usuario } = await exigirLoja();
  const qtd = Number(form.get("qtd"));
  if (!Number.isInteger(qtd) || qtd < 1) return;
  await executar(() => devolverCascos(loja.id, usuario.id, String(form.get("id")), qtd), "");
}

export async function cobrar(form: FormData) {
  const { loja, usuario, db } = await exigirLoja();
  const [casco] = await db
    .select({ preco: schema.produtos.precoCentavos })
    .from(schema.produtos)
    .where(and(eq(schema.produtos.lojaId, loja.id), eq(schema.produtos.categoria, "casco"), isNull(schema.produtos.excluidoEm)))
    .limit(1);
  await executar(() => cobrarCascosEmprestados(loja.id, usuario.id, String(form.get("id")), casco?.preco ?? null), "");
}

export async function receberMes(form: FormData) {
  const { loja, usuario } = await exigirLoja();
  await executar(() => receberAluguel(loja.id, usuario.id, String(form.get("id"))), "");
}

// ── Locais dos planos (empresas) ──

export async function novoLocal(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const { loja, usuario } = await exigirLoja();
  const onde = texto(form.get("onde"));
  const qtd = inteiroOpc(form.get("qtd"), 1, 999);
  if (!form.get("clienteId")) return { erro: "Escolha o cliente." };
  if (!onde) return { erro: "Diga onde ficam os cascos (ex.: Recepção, bebedouro do 2º andar)." };
  if (!qtd) return { erro: "Informe quantos cascos ficam no local." };
  return executar(
    () =>
      criarLocal(loja.id, usuario.id, {
        clienteId: String(form.get("clienteId") ?? ""),
        cobranca: form.get("cobranca") === "aluguel" ? "aluguel" : "gratis",
        pagouAgora: form.get("pagouAgora") === "on",
        onde,
        qtd,
        noBebedouro: form.get("noBebedouro") === "on",
        validadeLote: data(form.get("validadeLote")),
      }),
    "Local cadastrado.",
  );
}

export async function editarLocal(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const { loja, usuario } = await exigirLoja();
  const onde = texto(form.get("onde"));
  const qtd = inteiroOpc(form.get("qtd"), 1, 999);
  if (!onde || !qtd) return { erro: "Preencha onde ficam e quantos cascos." };
  return executar(
    () =>
      salvarLocal(loja.id, usuario.id, String(form.get("id")), {
        onde,
        qtd,
        noBebedouro: form.get("noBebedouro") === "on",
        validadeLote: form.has("validadeLote") ? data(form.get("validadeLote")) : undefined,
        estadoLote: form.has("estadoLote") ? estado(form.get("estadoLote")) : undefined,
      }),
    "Local salvo.",
  );
}

export async function receberMesLocal(form: FormData) {
  const { loja, usuario } = await exigirLoja();
  await executar(() => receberAluguelLocal(loja.id, usuario.id, String(form.get("id"))), "");
}

export async function recolherLocal(form: FormData) {
  const { loja, usuario } = await exigirLoja();
  await executar(() => encerrarLocal(loja.id, usuario.id, String(form.get("id"))), "");
}

export async function salvarCasco(form: FormData) {
  const { loja } = await exigirLoja();
  const id = String(form.get("cascoId") ?? "") || undefined;
  await executar(
    () => salvarCascoDoLocal(loja.id, String(form.get("localId")), { id, codigo: texto(form.get("codigo"), 30) || null, validade: data(form.get("validade")), estado: estado(form.get("estado")) }),
    "",
  );
}

export async function removerCasco(form: FormData) {
  const { loja } = await exigirLoja();
  await executar(() => removerCascoDoLocal(loja.id, String(form.get("localId")), String(form.get("cascoId"))), "");
}
