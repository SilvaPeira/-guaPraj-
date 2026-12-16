import "server-only";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { Tx } from "./pedidos";
import { ErroPedido } from "./pedidos";
import { agoraLocal, somarDias } from "./tempo";
import { aluguelLigado, comodatoLigado, NOME_MODALIDADE, somarMeses, type EstadoCasco, type ModalidadeEmprestimo, type RegrasCasco } from "./cascos";

const brlTxt = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/**
 * Gestão dos cascos de galão da loja: quantos tem, onde estão (na loja, com clientes,
 * nos locais dos planos), empréstimos (não devolveu na troca, comodato, aluguel) e histórico.
 * As garrafas de bebida ficam fora (troca na hora e cobrança do que faltar).
 */

type Db = Awaited<ReturnType<typeof getDb>>;
type DbOuTx = Db | Tx;

async function movimento(
  db: DbOuTx,
  m: { lojaId: string; clienteId?: string | null; pedidoId?: string | null; delta: number; tipo: string; nota: string; porUsuarioId?: string | null },
) {
  await db.insert(schema.movimentosCasco).values({
    lojaId: m.lojaId,
    clienteId: m.clienteId ?? null,
    pedidoId: m.pedidoId ?? null,
    delta: m.delta,
    tipo: m.tipo,
    nota: m.nota.slice(0, 200),
    porUsuarioId: m.porUsuarioId ?? null,
  });
}

// ── Leitura ─────────────────────────────────────────────────────────

export async function emprestimosAbertos(db: Db, lojaId: string) {
  return db
    .select({ e: schema.emprestimosCasco, nome: schema.usuarios.nome, telefone: schema.usuarios.telefone })
    .from(schema.emprestimosCasco)
    .innerJoin(schema.usuarios, eq(schema.usuarios.id, schema.emprestimosCasco.clienteId))
    .where(and(eq(schema.emprestimosCasco.lojaId, lojaId), isNull(schema.emprestimosCasco.fechadoEm)))
    .orderBy(schema.emprestimosCasco.prazo, schema.emprestimosCasco.inicio);
}

export async function locaisDaLoja(db: Db, lojaId: string) {
  const locais = await db
    .select({ l: schema.locaisCasco, nome: schema.usuarios.nome, telefone: schema.usuarios.telefone, statusPlano: schema.assinaturas.status })
    .from(schema.locaisCasco)
    .innerJoin(schema.usuarios, eq(schema.usuarios.id, schema.locaisCasco.clienteId))
    .leftJoin(schema.assinaturas, eq(schema.assinaturas.id, schema.locaisCasco.assinaturaId))
    .where(and(eq(schema.locaisCasco.lojaId, lojaId), isNull(schema.locaisCasco.encerradoEm)))
    .orderBy(schema.usuarios.nome);
  const ids = locais.map((x) => x.l.id);
  const cascos = ids.length
    ? await db.select().from(schema.cascosLocal).where(inArray(schema.cascosLocal.localId, ids)).orderBy(schema.cascosLocal.validade)
    : [];
  return locais.map((x) => ({ ...x, cascos: cascos.filter((c) => c.localId === x.l.id) }));
}

/** Quantos cascos com clientes, nos locais e (com o total informado) na loja. */
export async function resumoCascos(db: Db, loja: { id: string; cascosTotal: number | null }) {
  const [c] = await db
    .select({ n: sql<number>`coalesce(sum(${schema.emprestimosCasco.qtd}), 0)::int` })
    .from(schema.emprestimosCasco)
    .where(and(eq(schema.emprestimosCasco.lojaId, loja.id), isNull(schema.emprestimosCasco.fechadoEm)));
  const [l] = await db
    .select({ n: sql<number>`coalesce(sum(${schema.locaisCasco.qtd}), 0)::int` })
    .from(schema.locaisCasco)
    .where(and(eq(schema.locaisCasco.lojaId, loja.id), isNull(schema.locaisCasco.encerradoEm)));
  const comClientes = c?.n ?? 0;
  const emLocais = l?.n ?? 0;
  return { total: loja.cascosTotal, comClientes, emLocais, naLoja: loja.cascosTotal === null ? null : loja.cascosTotal - comClientes - emLocais };
}

export async function historicoCascos(db: Db, lojaId: string, limite = 30) {
  return db
    .select({ m: schema.movimentosCasco, nome: schema.usuarios.nome })
    .from(schema.movimentosCasco)
    .leftJoin(schema.usuarios, eq(schema.usuarios.id, schema.movimentosCasco.clienteId))
    .where(eq(schema.movimentosCasco.lojaId, lojaId))
    .orderBy(desc(schema.movimentosCasco.criadoEm))
    .limit(limite);
}

/** Clientes que já pediram na loja (para escolher a quem emprestar). */
export async function clientesDaLoja(db: Db, lojaId: string) {
  return db
    .selectDistinct({ id: schema.usuarios.id, nome: schema.usuarios.nome, telefone: schema.usuarios.telefone })
    .from(schema.pedidos)
    .innerJoin(schema.usuarios, eq(schema.usuarios.id, schema.pedidos.clienteId))
    .where(and(eq(schema.pedidos.lojaId, lojaId), isNull(schema.usuarios.excluidoEm)))
    .orderBy(schema.usuarios.nome);
}

/** Assinaturas ativas da loja (para ligar um local de cascos a um plano). */
export async function planosAtivosDaLoja(db: Db, lojaId: string) {
  return db
    .select({ id: schema.assinaturas.id, clienteId: schema.assinaturas.clienteId, nome: schema.usuarios.nome, galoesMes: schema.planos.galoesMes })
    .from(schema.assinaturas)
    .innerJoin(schema.usuarios, eq(schema.usuarios.id, schema.assinaturas.clienteId))
    .innerJoin(schema.planos, eq(schema.planos.id, schema.assinaturas.planoId))
    .where(and(eq(schema.assinaturas.lojaId, lojaId), eq(schema.assinaturas.status, "ativa")))
    .orderBy(schema.usuarios.nome);
}

/** Cascos da loja com o cliente (tela Conta do cliente). */
export async function cascosDoCliente(db: Db, clienteId: string) {
  return db
    .select({ e: schema.emprestimosCasco, loja: schema.lojas.nome })
    .from(schema.emprestimosCasco)
    .innerJoin(schema.lojas, eq(schema.lojas.id, schema.emprestimosCasco.lojaId))
    .where(and(eq(schema.emprestimosCasco.clienteId, clienteId), isNull(schema.emprestimosCasco.fechadoEm)))
    .orderBy(schema.emprestimosCasco.prazo);
}

/** Quantos cascos dessa modalidade o cliente já tem abertos na loja. */
export async function emprestadosAoCliente(db: DbOuTx, lojaId: string, clienteId: string, modalidade: ModalidadeEmprestimo) {
  const [r] = await db
    .select({ n: sql<number>`coalesce(sum(${schema.emprestimosCasco.qtd}), 0)::int` })
    .from(schema.emprestimosCasco)
    .where(
      and(
        eq(schema.emprestimosCasco.lojaId, lojaId),
        eq(schema.emprestimosCasco.clienteId, clienteId),
        eq(schema.emprestimosCasco.modalidade, modalidade),
        isNull(schema.emprestimosCasco.fechadoEm),
      ),
    );
  return r?.n ?? 0;
}

// ── Entrega do pedido ───────────────────────────────────────────────

/**
 * Pedido entregue (ou retirado): o comodato/aluguel do pedido vira empréstimo, e os cascos
 * de troca que não voltaram viram "não devolveu na troca".
 */
export async function cascosNaEntrega(
  tx: Tx,
  p: { id: string; lojaId: string; clienteId: string; data: string; emprestimoCasco: (typeof schema.pedidos.$inferSelect)["emprestimoCasco"] },
  faltaramNaTroca: number,
  porUsuarioId: string,
) {
  const hoje = agoraLocal().data;
  const e = p.emprestimoCasco;
  if (e && e.qtd > 0) {
    await tx.insert(schema.emprestimosCasco).values({
      lojaId: p.lojaId,
      clienteId: p.clienteId,
      pedidoId: p.id,
      modalidade: e.modalidade,
      qtd: e.qtd,
      caucaoCentavos: e.caucaoCentavos,
      valorMensalCentavos: e.valorMensalCentavos,
      inicio: hoje,
      prazo: e.modalidade === "comodato" && e.prazoDias ? somarDias(hoje, e.prazoDias) : null,
      // Aluguel: o primeiro mês foi pago no pedido.
      pagoAte: e.modalidade === "aluguel" ? somarDias(somarMeses(hoje, 1), -1) : null,
      termo: e.termo,
      termoEm: new Date(e.termoEm),
    });
    await movimento(tx, {
      lojaId: p.lojaId,
      clienteId: p.clienteId,
      pedidoId: p.id,
      delta: e.qtd,
      tipo: "emprestimo",
      nota: e.modalidade === "comodato" ? "Comodato na entrega" : "Aluguel na entrega",
      porUsuarioId,
    });
  }
  if (faltaramNaTroca > 0) {
    await tx.insert(schema.emprestimosCasco).values({ lojaId: p.lojaId, clienteId: p.clienteId, pedidoId: p.id, modalidade: "pendente", qtd: faltaramNaTroca, inicio: hoje });
    await movimento(tx, { lojaId: p.lojaId, clienteId: p.clienteId, pedidoId: p.id, delta: faltaramNaTroca, tipo: "emprestimo", nota: "Não devolveu na entrega", porUsuarioId });
  }
}

// ── Ações da loja ───────────────────────────────────────────────────

async function emprestimoDaLoja(db: DbOuTx, lojaId: string, id: string) {
  const [e] = await db
    .select()
    .from(schema.emprestimosCasco)
    .where(and(eq(schema.emprestimosCasco.id, id), eq(schema.emprestimosCasco.lojaId, lojaId), isNull(schema.emprestimosCasco.fechadoEm)))
    .limit(1);
  if (!e) throw new ErroPedido("Esse empréstimo não existe mais.");
  return e;
}

/** Cliente devolveu cascos (todos = fecha o empréstimo). */
export async function devolverCascos(lojaId: string, porUsuarioId: string, emprestimoId: string, qtd: number) {
  const db = await getDb();
  await db.transaction(async (tx) => {
    const e = await emprestimoDaLoja(tx, lojaId, emprestimoId);
    const n = Math.max(1, Math.min(qtd, e.qtd));
    const resta = e.qtd - n;
    await tx
      .update(schema.emprestimosCasco)
      .set({ qtd: resta, fechadoEm: resta === 0 ? new Date() : null })
      .where(eq(schema.emprestimosCasco.id, e.id));
    const caucao = e.caucaoCentavos * n;
    await movimento(tx, {
      lojaId,
      clienteId: e.clienteId,
      delta: -n,
      tipo: "devolucao",
      nota: `Devolveu ${n} casco(s)${caucao ? ` · devolver caução de R$ ${(caucao / 100).toFixed(2).replace(".", ",")}` : ""}`,
      porUsuarioId,
    });
  });
}

/** Casco não voltou (prazo vencido, quebrou, perdeu): cobra do cliente e dá baixa no total da loja. */
export async function cobrarCascosEmprestados(lojaId: string, porUsuarioId: string, emprestimoId: string, precoCascoCentavos: number | null) {
  const db = await getDb();
  await db.transaction(async (tx) => {
    const e = await emprestimoDaLoja(tx, lojaId, emprestimoId);
    await tx.update(schema.emprestimosCasco).set({ qtd: 0, fechadoEm: new Date() }).where(eq(schema.emprestimosCasco.id, e.id));
    const valor = precoCascoCentavos !== null ? Math.max(0, precoCascoCentavos - e.caucaoCentavos) * e.qtd : null;
    await movimento(tx, {
      lojaId,
      clienteId: e.clienteId,
      delta: -e.qtd,
      tipo: "baixa",
      nota: `Cobrado: ${e.qtd} casco(s) não devolvido(s)${valor !== null ? ` · R$ ${(valor / 100).toFixed(2).replace(".", ",")}` : ""}`,
      porUsuarioId,
    });
    await tx
      .update(schema.lojas)
      .set({ cascosTotal: sql`case when ${schema.lojas.cascosTotal} is null then null else greatest(0, ${schema.lojas.cascosTotal} - ${e.qtd}) end` })
      .where(eq(schema.lojas.id, lojaId));
  });
}

/** Recebeu mais um mês do aluguel. */
export async function receberAluguel(lojaId: string, porUsuarioId: string, emprestimoId: string) {
  const db = await getDb();
  const e = await emprestimoDaLoja(db, lojaId, emprestimoId);
  if (e.modalidade !== "aluguel") throw new ErroPedido("Esse empréstimo não é aluguel.");
  const base = e.pagoAte ?? somarDias(e.inicio, -1);
  await db.update(schema.emprestimosCasco).set({ pagoAte: somarMeses(base, 1) }).where(eq(schema.emprestimosCasco.id, e.id));
  await movimento(db, { lojaId, clienteId: e.clienteId, delta: 0, tipo: "aluguel", nota: "Recebeu 1 mês de aluguel", porUsuarioId });
}

/** Lançamentos manuais: comprou cascos, deu baixa, emprestou a um cliente fora de um pedido. */
export async function lancarCascos(
  lojaId: string,
  porUsuarioId: string,
  l: { tipo: "compra" | "baixa" | "emprestimo"; qtd: number; nota: string; clienteId?: string; modalidade?: ModalidadeEmprestimo; pagouAgora?: boolean },
) {
  const db = await getDb();
  const n = Math.max(1, Math.min(9999, Math.floor(l.qtd)));
  if (l.tipo === "compra" || l.tipo === "baixa") {
    const delta = l.tipo === "compra" ? n : -n;
    await db
      .update(schema.lojas)
      .set({ cascosTotal: sql`greatest(0, coalesce(${schema.lojas.cascosTotal}, 0) + ${delta})` })
      .where(eq(schema.lojas.id, lojaId));
    await movimento(db, { lojaId, delta: 0, tipo: l.tipo, nota: `${l.tipo === "compra" ? "Entraram" : "Baixa de"} ${n} casco(s)${l.nota ? ` · ${l.nota}` : ""}`, porUsuarioId });
    return;
  }
  if (!l.clienteId) throw new ErroPedido("Escolha o cliente.");
  const hoje = agoraLocal().data;
  const mod = l.modalidade ?? "pendente";
  // Comodato e aluguel seguem as regras da loja (ligado, limite, prazo, caução, valor).
  const [loja] = await db.select({ regras: schema.lojas.regrasCasco }).from(schema.lojas).where(eq(schema.lojas.id, lojaId)).limit(1);
  const r = loja?.regras ?? {};
  if (mod === "comodato" && !comodatoLigado(r)) throw new ErroPedido("Ligue o comodato em Regras antes de emprestar.");
  if (mod === "aluguel" && !aluguelLigado(r)) throw new ErroPedido("Ligue o aluguel em Regras (com o valor) antes de alugar.");
  if (mod !== "pendente") {
    const limite = mod === "comodato" ? r.comodato!.limitePorCliente : r.aluguel!.limitePorCliente;
    const ja = await emprestadosAoCliente(db, lojaId, l.clienteId, mod);
    if (limite !== null && limite !== undefined && ja + n > limite) {
      throw new ErroPedido(`O limite é de ${limite} casco(s) por cliente${ja ? ` e ele já tem ${ja}` : ""}.`);
    }
  }
  const caucao = mod === "comodato" && l.pagouAgora ? (r.comodato!.caucaoCentavos ?? 0) : 0;
  const mensal = mod === "aluguel" ? r.aluguel!.valorMensalCentavos : null;
  await db.insert(schema.emprestimosCasco).values({
    lojaId,
    clienteId: l.clienteId,
    modalidade: mod,
    qtd: n,
    inicio: hoje,
    caucaoCentavos: caucao,
    valorMensalCentavos: mensal,
    prazo: mod === "comodato" && r.comodato!.prazoDias ? somarDias(hoje, r.comodato!.prazoDias) : null,
    // Aluguel: pago o 1º mês agora = coberto por 1 mês; senão já fica 1 mês em aberto.
    pagoAte: mod === "aluguel" ? (l.pagouAgora ? somarDias(somarMeses(hoje, 1), -1) : somarDias(hoje, -1)) : null,
  });
  const cobrou = caucao ? ` · caução ${brlTxt(caucao * n)} recebida` : mod === "aluguel" ? ` · aluguel ${brlTxt((mensal ?? 0) * n)}/mês${l.pagouAgora ? ", 1º mês recebido" : ""}` : "";
  await movimento(db, { lojaId, clienteId: l.clienteId, delta: n, tipo: "emprestimo", nota: `${NOME_MODALIDADE[mod]}: ${n} casco(s) na loja${cobrou}${l.nota ? ` · ${l.nota}` : ""}`, porUsuarioId });
}

/** Loja informa quantos cascos tem ao todo (vazio = não controlar). */
export async function definirTotalCascos(lojaId: string, total: number | null) {
  const db = await getDb();
  await db.update(schema.lojas).set({ cascosTotal: total }).where(eq(schema.lojas.id, lojaId));
}

export async function salvarRegrasCasco(lojaId: string, regras: RegrasCasco) {
  const db = await getDb();
  await db.update(schema.lojas).set({ regrasCasco: regras }).where(eq(schema.lojas.id, lojaId));
}

// ── Locais dos planos ───────────────────────────────────────────────

async function localDaLoja(db: DbOuTx, lojaId: string, id: string) {
  const [l] = await db
    .select()
    .from(schema.locaisCasco)
    .where(and(eq(schema.locaisCasco.id, id), eq(schema.locaisCasco.lojaId, lojaId), isNull(schema.locaisCasco.encerradoEm)))
    .limit(1);
  if (!l) throw new ErroPedido("Esse local não existe mais.");
  return l;
}

export async function criarLocal(
  lojaId: string,
  porUsuarioId: string,
  d: { clienteId: string; onde: string; qtd: number; noBebedouro: boolean; validadeLote: string | null; cobranca: "gratis" | "aluguel"; pagouAgora?: boolean },
) {
  const db = await getDb();
  // Cliente da loja (já pediu ou assina um plano).
  const [cli] = await db
    .select({ id: schema.pedidos.clienteId })
    .from(schema.pedidos)
    .where(and(eq(schema.pedidos.lojaId, lojaId), eq(schema.pedidos.clienteId, d.clienteId)))
    .limit(1);
  if (!cli) throw new ErroPedido("Escolha um cliente da loja.");
  // Com plano mensal ativo, o local fica ligado ao plano (sem aluguel; trocas anotadas nas entregas do plano).
  const [a] = await db
    .select({ id: schema.assinaturas.id })
    .from(schema.assinaturas)
    .where(and(eq(schema.assinaturas.clienteId, d.clienteId), eq(schema.assinaturas.lojaId, lojaId), eq(schema.assinaturas.status, "ativa")))
    .limit(1);
  // Aluguel no local: só com o aluguel ligado nas Regras, pelo valor de lá.
  let mensal: number | null = null;
  if (d.cobranca === "aluguel") {
    const [lj] = await db.select({ regras: schema.lojas.regrasCasco }).from(schema.lojas).where(eq(schema.lojas.id, lojaId)).limit(1);
    if (!aluguelLigado(lj?.regras)) throw new ErroPedido("Ligue o aluguel em Regras (com o valor) para cobrar aluguel no local.");
    mensal = lj!.regras.aluguel!.valorMensalCentavos;
  }
  const hoje = agoraLocal().data;
  const [l] = await db
    .insert(schema.locaisCasco)
    .values({
      lojaId,
      clienteId: d.clienteId,
      assinaturaId: a?.id ?? null,
      onde: d.onde,
      qtd: d.qtd,
      noBebedouro: d.noBebedouro,
      validadeLote: d.validadeLote,
      cobranca: d.cobranca,
      valorMensalCentavos: mensal,
      pagoAte: mensal ? (d.pagouAgora ? somarDias(somarMeses(hoje, 1), -1) : somarDias(hoje, -1)) : null,
    })
    .returning({ id: schema.locaisCasco.id });
  await movimento(db, { lojaId, clienteId: d.clienteId, delta: d.qtd, tipo: "local", nota: `${d.qtd} casco(s) no local: ${d.onde}`, porUsuarioId });
  return l.id;
}

export async function salvarLocal(
  lojaId: string,
  porUsuarioId: string,
  id: string,
  d: { onde: string; qtd: number; noBebedouro: boolean; validadeLote?: string | null; estadoLote?: EstadoCasco },
) {
  const db = await getDb();
  const l = await localDaLoja(db, lojaId, id);
  await db
    .update(schema.locaisCasco)
    .set({
      onde: d.onde,
      qtd: d.qtd,
      noBebedouro: d.noBebedouro,
      ...(d.validadeLote !== undefined ? { validadeLote: d.validadeLote } : {}),
      ...(d.estadoLote ? { estadoLote: d.estadoLote } : {}),
    })
    .where(eq(schema.locaisCasco.id, id));
  if (d.qtd !== l.qtd) {
    await movimento(db, { lojaId, clienteId: l.clienteId, delta: d.qtd - l.qtd, tipo: "local", nota: `Local ${d.onde}: ${l.qtd} → ${d.qtd} casco(s)`, porUsuarioId });
  }
}

/** Recebeu mais um mês do aluguel dos cascos do local. */
export async function receberAluguelLocal(lojaId: string, porUsuarioId: string, id: string) {
  const db = await getDb();
  const l = await localDaLoja(db, lojaId, id);
  if (l.cobranca !== "aluguel") throw new ErroPedido("Esse local não tem aluguel.");
  await db.update(schema.locaisCasco).set({ pagoAte: somarMeses(l.pagoAte ?? somarDias(agoraLocal().data, -1), 1) }).where(eq(schema.locaisCasco.id, id));
  await movimento(db, { lojaId, clienteId: l.clienteId, delta: 0, tipo: "aluguel", nota: `Recebeu 1 mês de aluguel do local: ${l.onde}`, porUsuarioId });
}

/** Cascos do local voltaram para a loja (plano encerrado ou loja recolheu). */
export async function encerrarLocal(lojaId: string, porUsuarioId: string, id: string) {
  const db = await getDb();
  const l = await localDaLoja(db, lojaId, id);
  await db.update(schema.locaisCasco).set({ encerradoEm: new Date() }).where(eq(schema.locaisCasco.id, id));
  await movimento(db, { lojaId, clienteId: l.clienteId, delta: -l.qtd, tipo: "devolucao", nota: `Recolheu ${l.qtd} casco(s) do local: ${l.onde}`, porUsuarioId });
}

/** Casco a casco (validade por casco): adicionar, mudar estado/validade, tirar. */
export async function salvarCascoDoLocal(lojaId: string, localId: string, c: { id?: string; codigo: string | null; validade: string | null; estado: EstadoCasco }) {
  const db = await getDb();
  await localDaLoja(db, lojaId, localId);
  if (c.id) {
    await db
      .update(schema.cascosLocal)
      .set({ codigo: c.codigo, validade: c.validade, estado: c.estado })
      .where(and(eq(schema.cascosLocal.id, c.id), eq(schema.cascosLocal.localId, localId)));
  } else {
    await db.insert(schema.cascosLocal).values({ localId, codigo: c.codigo, validade: c.validade, estado: c.estado });
  }
}

export async function removerCascoDoLocal(lojaId: string, localId: string, cascoId: string) {
  const db = await getDb();
  await localDaLoja(db, lojaId, localId);
  await db.delete(schema.cascosLocal).where(and(eq(schema.cascosLocal.id, cascoId), eq(schema.cascosLocal.localId, localId)));
}

/** Entrega do plano concluída: anota a troca no local (e o estado, se o entregador informou). */
export async function trocaNoLocal(tx: Tx, assinaturaId: string, porUsuarioId: string, estado?: EstadoCasco) {
  await tx
    .update(schema.locaisCasco)
    .set({ ultimaTrocaEm: new Date(), ultimaTrocaPorId: porUsuarioId, ...(estado ? { estadoLote: estado } : {}) })
    .where(and(eq(schema.locaisCasco.assinaturaId, assinaturaId), isNull(schema.locaisCasco.encerradoEm)));
}

/** Plano cancelado: os cascos do local entram em "a recolher". */
export async function recolherLocaisDoPlano(tx: Tx, assinaturaId: string, ultimaEntrega: string) {
  await tx
    .update(schema.locaisCasco)
    .set({ recolherAte: somarDias(ultimaEntrega, 7) })
    .where(and(eq(schema.locaisCasco.assinaturaId, assinaturaId), isNull(schema.locaisCasco.encerradoEm), isNull(schema.locaisCasco.recolherAte)));
}

/** Local do plano (para mostrar na entrega). */
export async function locaisDasAssinaturas(db: Db, assinaturaIds: string[]) {
  if (!assinaturaIds.length) return [];
  return db
    .select()
    .from(schema.locaisCasco)
    .where(and(inArray(schema.locaisCasco.assinaturaId, assinaturaIds), isNull(schema.locaisCasco.encerradoEm)));
}
