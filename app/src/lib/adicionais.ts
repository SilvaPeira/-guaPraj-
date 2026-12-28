import "server-only";
import { and, asc, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { notificar } from "./notificar";
import { inicioDoCicloDe } from "./pedidos";
import { aplicarDesconto, calcularSituacao, listarPlanosApp, textoPercentual, type PlanoApp } from "./planos-app";
import { agoraLocal, somarDias } from "./tempo";
import { formatarReais } from "./validacao";

// Assinantes além do limite do plano AJTech (só em plano com limite e percentual, hoje o Essencial).
// A loja liga a opção em "Meu plano" e continua recebendo assinantes; a AJTech cobra dela um percentual
// do plano de cada assinante adicional. O valor nasce uma vez por mês de cada cliente (quando o mês dele
// começa) e entra na próxima mensalidade da loja. O cliente final não paga nada a mais.

type Db = Awaited<ReturnType<typeof getDb>>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Loja = typeof schema.lojas.$inferSelect;

export const valorAdicional = (precoCentavos: number, percentual: number) => Math.round((precoCentavos * percentual) / 100);

/** Percentual que vale para a loja agora: o que ela aceitou (mudança do admin só entra depois da próxima mensalidade). */
const percentualDaLoja = (loja: Loja, plano: PlanoApp) => (plano.adicionalPercentual === null ? null : (loja.adicionalPercentual ?? plano.adicionalPercentual));

/** Assinantes acima do limite: os mais novos. Plano pausado ocupa vaga, mas não gera valor. */
async function acimaDoLimite(db: Db, lojaId: string, limite: number, hoje: string) {
  const linhas = await db
    .select({ a: schema.assinaturas, cliente: schema.usuarios.nome })
    .from(schema.assinaturas)
    .innerJoin(schema.usuarios, eq(schema.usuarios.id, schema.assinaturas.clienteId))
    .where(and(eq(schema.assinaturas.lojaId, lojaId), inArray(schema.assinaturas.status, ["ativa", "pausada"])))
    .orderBy(asc(schema.assinaturas.criadoEm), asc(schema.assinaturas.id));
  const excedentes = linhas.slice(limite);
  if (!excedentes.length) return { total: linhas.length, excedentes: [] };
  const planos = await db.select({ id: schema.planos.id, preco: schema.planos.precoCentavos }).from(schema.planos).where(eq(schema.planos.lojaId, lojaId));
  const preco = new Map(planos.map((p) => [p.id, p.preco]));
  return {
    total: linhas.length,
    excedentes: excedentes.map(({ a, cliente }) => {
      // A renovação do mês é preguiçosa: calcula aqui o mês de hoje e a troca de plano que já valeria.
      const ciclo = inicioDoCicloDe(a.cicloInicio, hoje);
      const planoId = ciclo !== a.cicloInicio && a.planoProximoId ? a.planoProximoId : a.planoId;
      return { id: a.id, status: a.status, cliente, ciclo, precoCentavos: preco.get(planoId) ?? 0 };
    }),
  };
}

/** Situação dos adicionais da loja, para "Meu plano" e avisos. Null = o plano dela não tem essa opção. */
export async function resumoAdicionais(lojaId: string) {
  const db = await getDb();
  const [loja] = await db.select().from(schema.lojas).where(eq(schema.lojas.id, lojaId)).limit(1);
  if (!loja) return null;
  const planos = await listarPlanosApp();
  const sit = calcularSituacao(loja, planos);
  const plano = sit.escolhido;
  if (!plano || plano.limiteAssinantes === null) return null;
  const percentual = percentualDaLoja(loja, plano);
  if (percentual === null) return null;
  const { total, excedentes } = await acimaDoLimite(db, lojaId, plano.limiteAssinantes, agoraLocal().data);
  const previsto = excedentes.filter((e) => e.status === "ativa").reduce((t, e) => t + valorAdicional(e.precoCentavos, percentual), 0);
  // Plano ilimitado mais barato, para avisar quando ele compensar.
  const ilimitado = planos.filter((p) => p.ativo && p.limiteAssinantes === null && p.precoCentavos > 0).sort((a, b) => a.precoCentavos - b.precoCentavos)[0] ?? null;
  const comDesconto = (c: number) => (sit.desconto ? aplicarDesconto(c, sit.desconto.percentual) : c);
  const compensa = !!loja.adicionalDesde && previsto > 0 && ilimitado && comDesconto(plano.precoCentavos) + previsto > comDesconto(ilimitado.precoCentavos) ? ilimitado : null;
  return { loja, plano, limite: plano.limiteAssinantes, percentual, ativo: loja.adicionalAtivo, total, adicionais: excedentes.length, previstoCentavos: previsto, compensa };
}

/**
 * Registra o valor dos adicionais cujo mês já começou (idempotente: um por cliente por mês).
 * Só conta mês iniciado depois do aceite da loja e fora do período grátis.
 */
export async function registrarAdicionais(lojaId: string): Promise<number> {
  const db = await getDb();
  const [loja] = await db.select().from(schema.lojas).where(eq(schema.lojas.id, lojaId)).limit(1);
  if (!loja?.adicionalDesde) return 0;
  const hoje = agoraLocal().data;
  const sit = calcularSituacao(loja, await listarPlanosApp(), hoje);
  const plano = sit.vigente;
  if (!plano || sit.gratisAte || plano.limiteAssinantes === null) return 0;
  const percentual = percentualDaLoja(loja, plano);
  if (percentual === null) return 0;
  const desde = loja.adicionalDesde;
  const { excedentes } = await acimaDoLimite(db, lojaId, plano.limiteAssinantes, hoje);
  const novos = excedentes
    .filter((e) => e.status === "ativa" && e.ciclo <= hoje && e.ciclo >= desde && !(loja.gratisAte && e.ciclo <= loja.gratisAte))
    .map((e) => ({ lojaId, assinaturaId: e.id, cicloInicio: e.ciclo, precoPlanoCentavos: e.precoCentavos, percentual, valorCentavos: valorAdicional(e.precoCentavos, percentual) }))
    .filter((e) => e.valorCentavos > 0);
  if (!novos.length) return 0;
  return (await db.insert(schema.adicionaisAssinantes).values(novos).onConflictDoNothing().returning({ id: schema.adicionaisAssinantes.id })).length;
}

/** Adicionais que ainda entram na próxima mensalidade. */
export async function adicionaisPendentes(lojaId: string): Promise<{ ids: string[]; centavos: number }> {
  const db = await getDb();
  const linhas = await db
    .select({ id: schema.adicionaisAssinantes.id, valor: schema.adicionaisAssinantes.valorCentavos })
    .from(schema.adicionaisAssinantes)
    .where(and(eq(schema.adicionaisAssinantes.lojaId, lojaId), isNull(schema.adicionaisAssinantes.pagoEm)));
  return { ids: linhas.map((l) => l.id), centavos: linhas.reduce((t, l) => t + l.valor, 0) };
}

/** Últimos valores registrados, para a loja conferir. */
export async function historicoAdicionais(lojaId: string, limite = 50) {
  const db = await getDb();
  return db
    .select({
      id: schema.adicionaisAssinantes.id,
      cliente: schema.usuarios.nome,
      cicloInicio: schema.adicionaisAssinantes.cicloInicio,
      percentual: schema.adicionaisAssinantes.percentual,
      precoPlanoCentavos: schema.adicionaisAssinantes.precoPlanoCentavos,
      valorCentavos: schema.adicionaisAssinantes.valorCentavos,
      pagoEm: schema.adicionaisAssinantes.pagoEm,
    })
    .from(schema.adicionaisAssinantes)
    .innerJoin(schema.assinaturas, eq(schema.assinaturas.id, schema.adicionaisAssinantes.assinaturaId))
    .innerJoin(schema.usuarios, eq(schema.usuarios.id, schema.assinaturas.clienteId))
    .where(eq(schema.adicionaisAssinantes.lojaId, lojaId))
    .orderBy(desc(schema.adicionaisAssinantes.cicloInicio), desc(schema.adicionaisAssinantes.criadoEm))
    .limit(limite);
}

/**
 * Mensalidade recebida: dá baixa nos adicionais que estavam nela e passa a valer o percentual atual do plano.
 * Devolve quanto foi baixado agora (menos que o cobrado = algum já tinha sido pago em outra cobrança).
 */
export async function baixarAdicionais(tx: Db | Tx, lojaId: string, planoAppId: string | null, ids: string[], mensalidadeId: string | null): Promise<number> {
  const baixados = ids.length
    ? await tx
        .update(schema.adicionaisAssinantes)
        .set({ pagoEm: new Date(), mensalidadeId })
        .where(and(eq(schema.adicionaisAssinantes.lojaId, lojaId), inArray(schema.adicionaisAssinantes.id, ids), isNull(schema.adicionaisAssinantes.pagoEm)))
        .returning({ valor: schema.adicionaisAssinantes.valorCentavos })
    : [];
  if (planoAppId) {
    const [p] = await tx.select({ pct: schema.planosApp.adicionalPercentual }).from(schema.planosApp).where(eq(schema.planosApp.id, planoAppId)).limit(1);
    if (p && p.pct !== null) {
      await tx.update(schema.lojas).set({ adicionalPercentual: p.pct }).where(and(eq(schema.lojas.id, lojaId), isNotNull(schema.lojas.adicionalDesde)));
    }
  }
  return baixados.reduce((t, b) => t + b.valor, 0);
}

/** A loja liga a opção, aceitando o percentual que viu na tela. False = o percentual mudou ou o plano não oferece. */
export async function ligarAdicionais(lojaId: string, percentualVisto: number): Promise<boolean> {
  const db = await getDb();
  const [loja] = await db.select().from(schema.lojas).where(eq(schema.lojas.id, lojaId)).limit(1);
  const plano = loja && (await listarPlanosApp()).find((p) => p.id === loja.planoAppId);
  if (!plano || plano.limiteAssinantes === null || plano.adicionalPercentual === null || plano.adicionalPercentual !== percentualVisto) return false;
  await registrarAdicionais(lojaId); // o que já começou fica no percentual antigo
  await db
    .update(schema.lojas)
    .set({ adicionalAtivo: true, adicionalAceiteEm: new Date(), adicionalPercentual: plano.adicionalPercentual, adicionalDesde: loja.adicionalDesde ?? agoraLocal().data })
    .where(eq(schema.lojas.id, lojaId));
  return true;
}

/** Desliga: não entram novos acima do limite; os que já entraram seguem, com a cobrança, até caberem nele. */
export async function desligarAdicionais(lojaId: string) {
  const db = await getDb();
  await db.update(schema.lojas).set({ adicionalAtivo: false }).where(eq(schema.lojas.id, lojaId));
}

/** Chamar antes de mudar o plano da loja: guarda o que já é devido e zera o aceite (no plano novo, ela liga de novo). */
export async function encerrarAdicionaisAoTrocar(lojaId: string, novoPlanoId: string | null) {
  const db = await getDb();
  const [loja] = await db.select({ planoAppId: schema.lojas.planoAppId }).from(schema.lojas).where(eq(schema.lojas.id, lojaId)).limit(1);
  if (!loja || loja.planoAppId === novoPlanoId) return;
  await registrarAdicionais(lojaId);
  await db
    .update(schema.lojas)
    .set({ adicionalAtivo: false, adicionalAceiteEm: null, adicionalPercentual: null, adicionalDesde: null, adicionalAvisoEm: null })
    .where(eq(schema.lojas.id, lojaId));
}

/** Avisa que o plano ilimitado sai mais barato (no máximo uma vez a cada 30 dias). */
async function avisarSeCompensa(r: NonNullable<Awaited<ReturnType<typeof resumoAdicionais>>>) {
  if (!r.compensa) return;
  const hoje = agoraLocal().data;
  if (r.loja.adicionalAvisoEm && somarDias(r.loja.adicionalAvisoEm, 30) > hoje) return;
  const db = await getDb();
  await db.update(schema.lojas).set({ adicionalAvisoEm: hoje }).where(eq(schema.lojas.id, r.loja.id));
  await notificar(
    r.loja.donoId,
    {
      titulo: `O plano ${r.compensa.nome} compensa`,
      texto: `💡 Com ${r.adicionais} assinantes adicionais (${formatarReais(r.previstoCentavos)} por mês), o plano ${r.compensa.nome}, sem limite de assinantes, sai mais barato que o ${r.plano.nome}. Veja em Meu plano.`,
      link: "/loja/plano",
    },
    r.loja.telefone,
  );
}

/** Depois de cada assinante novo: avisa a loja com 90% do limite, no limite e no primeiro adicional. */
export async function avisarLimiteAssinantes(lojaId: string) {
  const r = await resumoAdicionais(lojaId);
  if (!r) return;
  const pct = textoPercentual(r.percentual);
  let aviso: { titulo: string; texto: string } | null = null;
  if (r.total === r.limite) {
    aviso = {
      titulo: "Limite de assinantes atingido",
      texto: r.ativo
        ? `📈 Você chegou a ${r.limite} assinantes, o limite do plano ${r.plano.nome}. Os próximos continuam entrando, por ${pct} do plano de cada um.`
        : `📈 Você chegou a ${r.limite} assinantes, o limite do plano ${r.plano.nome}. Para continuar recebendo, ligue "Receber assinantes além do limite" em Meu plano.`,
    };
  } else if (r.total === r.limite + 1 && r.ativo) {
    aviso = { titulo: "Primeiro assinante adicional", texto: `📈 Você passou de ${r.limite} assinantes. A cobrança de ${pct} do plano de cada adicional entra na sua próxima mensalidade.` };
  } else if (r.total < r.limite && r.total === Math.ceil(r.limite * 0.9)) {
    aviso = { titulo: "Perto do limite de assinantes", texto: `📈 Você já tem ${r.total} de ${r.limite} assinantes do plano ${r.plano.nome}. Veja em Meu plano como continuar recebendo depois do limite.` };
  }
  if (aviso) await notificar(r.loja.donoId, { ...aviso, link: "/loja/plano" }, r.loja.telefone);
  await avisarSeCompensa(r);
}

/** Admin mudou o percentual do plano: avisa as lojas que usam a opção. */
export async function avisarMudancaPercentual(planoId: string, novo: number | null) {
  const db = await getDb();
  const lojas = await db.select().from(schema.lojas).where(and(eq(schema.lojas.planoAppId, planoId), isNotNull(schema.lojas.adicionalDesde)));
  for (const l of lojas) {
    if (l.adicionalPercentual === novo) continue;
    const texto =
      novo === null
        ? "📢 A opção de receber assinantes além do limite foi encerrada. Quem já assina continua, sem nova cobrança por adicional."
        : `📢 A cobrança por assinante adicional passa a ser de ${textoPercentual(novo)} do plano do cliente. O novo valor só vale depois da sua próxima mensalidade.`;
    await notificar(l.donoId, { titulo: "Assinantes adicionais", texto, link: "/loja/plano" }, l.telefone);
  }
}

/** Cron diário: registra os adicionais das lojas que usam a opção e avisa quando o plano ilimitado compensa. */
export async function registrarAdicionaisDoDia(): Promise<number> {
  const db = await getDb();
  const lojas = await db.select({ id: schema.lojas.id }).from(schema.lojas).where(and(eq(schema.lojas.status, "aprovada"), isNotNull(schema.lojas.adicionalDesde)));
  let n = 0;
  for (const l of lojas) {
    try {
      n += await registrarAdicionais(l.id);
      const r = await resumoAdicionais(l.id);
      if (r) await avisarSeCompensa(r);
    } catch (e) {
      console.error("[adicionais] loja", l.id, e); // uma loja com erro não para as outras
    }
  }
  return n;
}
