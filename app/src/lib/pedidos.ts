import "server-only";
import { randomInt } from "node:crypto";
import { and, eq, gte, inArray, lt, lte, ne, notInArray, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { capacidadeDaJanela, entregaNaData, proximasEntregas, sobrepoe, validarHorario, type TipoHorario } from "./agenda";
import { estornarCancelados } from "./mercadopago";
import { ehExtra, situacaoDaLoja } from "./planos-app";
export { textoAceite } from "./agenda";
import { podeVender } from "./catalogo";
import { cascosDoItem, dadosEmbalagem, descricaoEmbalagem, diferencaPorCasco, ehTrocaDeBotijao, nomeSemRetornavel } from "./embalagem";
import { distanciaKm } from "./geo";
import { aluguelLigado, comodatoLigado, termoCasco } from "./cascos";
import { emprestadosAoCliente } from "./cascos-loja";
import { agoraLocal, deMinutos, somarDias } from "./tempo";

type Db = Awaited<ReturnType<typeof getDb>>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export type Loja = typeof schema.lojas.$inferSelect;
export type Assinatura = typeof schema.assinaturas.$inferSelect;

export class ErroPedido extends Error {}

const ATIVOS = ["recebido", "confirmado", "separacao", "saiu", "chegou", "pronto_retirada"] as const;

// ───────────────────────── Capacidade ─────────────────────────

/** Há vaga para mais uma entrega nessa janela? */
export async function temVaga(db: Db | Tx, loja: Loja, data: string, inicio: string, fim: string): Promise<boolean> {
  const doDia = await db
    .select({ inicio: schema.pedidos.horaInicio, fim: schema.pedidos.horaFim })
    .from(schema.pedidos)
    .where(and(eq(schema.pedidos.lojaId, loja.id), eq(schema.pedidos.data, data), inArray(schema.pedidos.status, [...ATIVOS]), eq(schema.pedidos.modo, "entrega")));
  const ocupados = doDia.filter((p) => sobrepoe(p, { inicio, fim })).length;
  return ocupados < capacidadeDaJanela(loja.regrasHorario, inicio, fim);
}

// ───────────────────────── Pedido avulso / extra ─────────────────────────

export type NovoPedido = {
  clienteId: string;
  lojaId: string;
  enderecoId: string;
  ponto: { lat: number; lng: number };
  modo: "entrega" | "retirada";
  tipoHorario: TipoHorario;
  data: string;
  inicio: string;
  fim: string;
  galoes: number;
  cascosComprados: number;
  /** Cascos emprestados pela loja (comodato) ou alugados, no lugar da troca; termo aceito pelo cliente. */
  emprestimo?: { modalidade: "comodato" | "aluguel"; qtd: number; aceitouTermo: boolean } | null;
  itens: {
    produtoId: string;
    qtd: number;
    /** Bebida retornável: cliente entrega o casco vazio. */
    trocaCasco?: boolean;
    /** Comprou o fardo/caixa (qtd = número de embalagens). */
    embalagem?: boolean;
  }[];
  formaPagamento: "online" | "na_entrega";
  /** Como vai pagar: no app (pix/cartao) ou na entrega (dinheiro/pix/cartao). */
  meio?: MeioPagamento | null;
  /** Dinheiro: troco para quanto. */
  trocoParaCentavos?: number | null;
  declarou18: boolean;
  /** Compra adicional de assinante: galão sai pelo preço do plano. */
  assinaturaId?: string | null;
};

export type MeioPagamento = "dinheiro" | "pix" | "cartao";
export const NOME_MEIO: Record<MeioPagamento, string> = { dinheiro: "Dinheiro", pix: "Pix", cartao: "Cartão" };

/** "Dinheiro, troco para R$ 50,00" / "Pix" / "Cartão (maquininha)" — o que o cliente escolheu. */
export function textoMeio(p: { meioEscolhido: string | null; trocoParaCentavos: number | null; formaPagamento: string }): string | null {
  const m = p.meioEscolhido as MeioPagamento | null;
  if (!m || !(m in NOME_MEIO)) return null;
  if (m === "dinheiro") return p.trocoParaCentavos ? `Dinheiro, troco para ${(p.trocoParaCentavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}` : "Dinheiro, sem troco";
  if (m === "cartao" && p.formaPagamento !== "online") return "Cartão (maquininha)";
  return NOME_MEIO[m];
}

/** Confere a escolha de pagamento. Devolve a mensagem de erro, ou null. */
export function erroPagamento(forma: "online" | "na_entrega", meio: MeioPagamento | null | undefined, troco: number | null | undefined, total: number): string | null {
  if (total <= 0) return null; // nada a pagar (ex.: só saldo do plano)
  if (!meio) return "Escolha como vai pagar: dinheiro, Pix ou cartão.";
  if (forma === "online" && meio === "dinheiro") return "Pelo app, o pagamento é por Pix ou cartão.";
  if (troco != null && meio !== "dinheiro") return "Troco é só para pagamento em dinheiro.";
  if (troco != null && troco < total) return `O troco precisa ser para um valor maior que o total (${(total / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}).`;
  return null;
}

export async function criarPedido(n: NovoPedido): Promise<{ id: string; numero: number }> {
  const db = await getDb();
  const sit = await situacaoDaLoja(n.lojaId); // fora da transação (PGlite tem 1 conexão)
  const { produtosExtras } = sit.recursos;
  if (!sit.noAr && !n.assinaturaId) throw new ErroPedido("Esta distribuidora não está recebendo pedidos no momento.");
  return db.transaction(async (tx) => {
    const [loja] = await tx.select().from(schema.lojas).where(and(eq(schema.lojas.id, n.lojaId), eq(schema.lojas.status, "aprovada"), eq(schema.lojas.oculta, false))).limit(1);
    if (!loja) throw new ErroPedido("Esta distribuidora não está disponível.");
    if (n.modo === "entrega") {
      if (!loja.fazEntrega) throw new ErroPedido("Esta loja não faz entrega.");
      if (distanciaKm(n.ponto, loja) > loja.raioKm) throw new ErroPedido("Seu endereço está fora da área de entrega desta loja.");
    } else if (!loja.fazRetirada) throw new ErroPedido("Esta loja não faz retirada.");

    // Horário
    let { inicio, fim } = n;
    if (n.tipoHorario === "imediato") {
      const agora = agoraLocal();
      inicio = agora.hora;
      fim = deMinutos(Math.min(agora.minutos + loja.regrasHorario.prazoImediatoMin, 23 * 60 + 59));
    }
    const erroH = validarHorario(loja.regrasHorario, n.tipoHorario, n.data, inicio, fim);
    if (erroH) throw new ErroPedido(erroH);
    if (n.modo === "entrega" && !(await temVaga(tx, loja, n.data, inicio, fim))) {
      throw new ErroPedido("Esse horário lotou. Escolha outro horário ou outra janela.");
    }

    // Produtos
    const produtos = await tx.select().from(schema.produtos).where(eq(schema.produtos.lojaId, loja.id));
    const galao = produtos.find((p) => p.categoria === "agua_galao" && !p.excluidoEm);
    const casco = produtos.find((p) => p.categoria === "casco");
    const linhas: { produto: (typeof produtos)[number]; qtd: number; preco: number; nome?: string; trocaCasco?: boolean; /** Preço normal, cobrado por casco que faltar. */ precoCheio?: number; /** Unidades de estoque por item (fardo/caixa > 1). */ unidades?: number }[] = [];

    let precoGalao = galao?.precoCentavos ?? 0;
    let doSaldo = 0;
    if (n.assinaturaId) {
      const [a] = await tx
        .select({ planoPreco: schema.planos.precoCentavos, planoGaloes: schema.planos.galoesMes, saldo: schema.assinaturas.saldoAcumulado })
        .from(schema.assinaturas)
        .innerJoin(schema.planos, eq(schema.planos.id, schema.assinaturas.planoId))
        .where(and(eq(schema.assinaturas.id, n.assinaturaId), eq(schema.assinaturas.clienteId, n.clienteId), eq(schema.assinaturas.lojaId, loja.id)))
        .limit(1);
      if (!a) throw new ErroPedido("Assinatura não encontrada.");
      precoGalao = Math.round(a.planoPreco / a.planoGaloes);
      doSaldo = Math.min(a.saldo, n.galoes);
    }
    if (n.galoes > 0) {
      if (!galao || !podeVender(galao)) throw new ErroPedido("A loja está sem galão no momento.");
      if (doSaldo > 0) linhas.push({ produto: galao, qtd: doSaldo, preco: 0, nome: "Galão do seu saldo" });
      if (n.galoes - doSaldo > 0) linhas.push({ produto: galao, qtd: n.galoes - doSaldo, preco: precoGalao });
    }
    for (const it of n.itens) {
      if (it.qtd <= 0) continue;
      const p = produtos.find((x) => x.id === it.produtoId);
      if (!p || !podeVender(p) || p.categoria === "agua_galao" || p.categoria === "casco" || (!produtosExtras && ehExtra(p.categoria))) throw new ErroPedido("Um dos produtos não está mais disponível.");
      if (p.alcoolico && !loja.vendeAlcool) throw new ErroPedido("Esta loja não vende bebida alcoólica.");
      if (p.categoria === "gas" && !loja.vendeGas) throw new ErroPedido("Esta loja não vende gás.");
      const base = p.marca ? `${p.nome} · ${p.marca}` : p.nome;
      if (it.embalagem) {
        // Fardo/caixa: preço da embalagem inteira. Retornável (se a loja configurou): o cliente
        // entrega um casco vazio por unidade e paga o preço do fardo retornável.
        const e = dadosEmbalagem(p);
        if (!e) throw new ErroPedido(`${p.nome} não é mais vendido em fardo ou caixa.`);
        const retEmb = !!it.trocaCasco && e.precoLiquidoCentavos !== null;
        const desc = descricaoEmbalagem(e.tipo, e.unidades);
        linhas.push({
          produto: p,
          qtd: it.qtd,
          preco: retEmb ? e.precoLiquidoCentavos! : e.precoCentavos,
          nome: `${base} (${desc}${retEmb ? ", retornável" : ""})`,
          unidades: e.unidades,
          trocaCasco: retEmb,
          precoCheio: retEmb ? e.precoCentavos : undefined,
        });
        continue;
      }
      const ret = !!it.trocaCasco && p.precoLiquidoCentavos !== null;
      linhas.push({
        produto: p,
        qtd: it.qtd,
        preco: ret ? p.precoLiquidoCentavos! : p.precoCentavos,
        trocaCasco: ret,
        nome: ret ? `${base} (${p.categoria === "gas" ? "troca do botijão" : "retornável"})` : undefined,
      });
    }
    const cascosComprados = Math.max(0, Math.min(n.cascosComprados, n.galoes));
    if (cascosComprados > 0) {
      if (!casco) throw new ErroPedido("A loja não vende casco pelo app.");
      linhas.push({ produto: casco, qtd: cascosComprados, preco: casco.precoCentavos });
    }
    // Comodato ou aluguel do casco: confere as regras da loja e o termo; caução ou 1º mês entram no pedido.
    const extras: { nome: string; qtd: number; preco: number }[] = [];
    let emprestimoCasco: (typeof schema.pedidos.$inferInsert)["emprestimoCasco"] = null;
    const qtdEmp = n.emprestimo ? Math.max(0, Math.min(n.emprestimo.qtd, n.galoes - cascosComprados)) : 0;
    if (n.emprestimo && qtdEmp > 0) {
      const r = loja.regrasCasco;
      const mod = n.emprestimo.modalidade;
      if (mod === "comodato" ? !comodatoLigado(r) : !aluguelLigado(r)) throw new ErroPedido("A loja não oferece essa opção de casco.");
      if (!n.emprestimo.aceitouTermo) throw new ErroPedido("Para pegar o casco da loja, leia e aceite o termo.");
      const limite = mod === "comodato" ? r.comodato!.limitePorCliente : r.aluguel!.limitePorCliente;
      if (limite !== null && limite !== undefined) {
        const ja = await emprestadosAoCliente(tx, loja.id, n.clienteId, mod);
        if (ja + qtdEmp > limite) {
          throw new ErroPedido(`A loja empresta até ${limite} casco(s) por cliente${ja ? ` e você já tem ${ja}` : ""}.`);
        }
      }
      const caucao = mod === "comodato" ? (r.comodato!.caucaoCentavos ?? 0) : 0;
      const mensal = mod === "aluguel" ? r.aluguel!.valorMensalCentavos! : null;
      if (caucao > 0) extras.push({ nome: "Caução do casco (comodato, devolvida na devolução)", qtd: qtdEmp, preco: caucao });
      if (mensal) extras.push({ nome: "Aluguel do casco (1º mês)", qtd: qtdEmp, preco: mensal });
      emprestimoCasco = {
        modalidade: mod,
        qtd: qtdEmp,
        caucaoCentavos: caucao,
        valorMensalCentavos: mensal,
        prazoDias: mod === "comodato" ? r.comodato!.prazoDias : null,
        termo: termoCasco(r, mod, loja.nome, qtdEmp),
        termoEm: new Date().toISOString(),
      };
    }
    if (!linhas.length) throw new ErroPedido("Seu pedido está vazio.");
    const temAlcool = linhas.some((l) => l.produto.alcoolico);
    if (temAlcool && !n.declarou18) throw new ErroPedido("Para bebida alcoólica, confirme que você tem 18 anos ou mais.");

    // Estoque (só itens que a loja controla): baixa atômica.
    for (const l of linhas) {
      if (l.produto.estoque === null) continue;
      const baixa = l.qtd * (l.unidades ?? 1);
      const r = await tx
        .update(schema.produtos)
        .set({ estoque: sql`${schema.produtos.estoque} - ${baixa}` })
        .where(and(eq(schema.produtos.id, l.produto.id), gte(schema.produtos.estoque, baixa)))
        .returning({ id: schema.produtos.id, estoque: schema.produtos.estoque });
      if (!r.length) throw new ErroPedido(`Não há estoque suficiente de ${l.produto.nome} (restam ${l.produto.estoque} unidade(s)).`);
      l.produto = { ...l.produto, estoque: r[0].estoque };
    }

    const subtotal = linhas.reduce((s, l) => s + l.preco * l.qtd, 0) + extras.reduce((s, x) => s + x.preco * x.qtd, 0);
    const taxaEntrega = n.modo === "entrega" ? loja.taxaEntregaCentavos : 0;
    const taxaHorario = n.modo === "entrega" && (n.tipoHorario === "imediato" || n.tipoHorario === "exato") ? loja.regrasHorario.taxaExtraCentavos : 0;
    const totalPedido = subtotal + taxaEntrega + taxaHorario;
    // Pedido pela tela sempre manda o meio (null = não escolheu). Sem o campo = chamada interna antiga.
    const erroPg = n.meio === undefined ? null : erroPagamento(n.formaPagamento, n.meio, n.trocoParaCentavos, totalPedido);
    if (erroPg) throw new ErroPedido(erroPg);

    const [pedido] = await tx
      .insert(schema.pedidos)
      .values({
        clienteId: n.clienteId,
        lojaId: loja.id,
        assinaturaId: n.assinaturaId ?? null,
        origem: n.assinaturaId ? "extra" : "avulso",
        enderecoId: n.modo === "entrega" ? n.enderecoId : null,
        modo: n.modo,
        tipoHorario: n.tipoHorario,
        data: n.data,
        horaInicio: inicio,
        horaFim: fim,
        subtotalCentavos: subtotal,
        taxaEntregaCentavos: taxaEntrega,
        taxaHorarioCentavos: taxaHorario,
        totalCentavos: totalPedido,
        formaPagamento: n.formaPagamento,
        meioEscolhido: totalPedido > 0 ? (n.meio ?? null) : null,
        trocoParaCentavos: totalPedido > 0 && n.meio === "dinheiro" ? (n.trocoParaCentavos ?? null) : null,
        cascosTroca: n.galoes - cascosComprados - qtdEmp,
        cascosComprados,
        emprestimoCasco,
        temAlcool,
        codigoRetirada: n.modo === "retirada" ? String(randomInt(1000, 10000)) : null,
      })
      .returning({ id: schema.pedidos.id, numero: schema.pedidos.numero });
    await tx.insert(schema.itensPedido).values(
      linhas.map((l) => ({
        pedidoId: pedido.id,
        produtoId: l.produto.id,
        nome: l.nome ?? (l.produto.marca ? `${l.produto.nome} · ${l.produto.marca}` : l.produto.nome),
        qtd: l.qtd,
        precoUnitCentavos: l.preco,
        alcoolico: l.produto.alcoolico,
        retornavel: l.produto.retornavel,
        trocaCasco: !!l.trocaCasco,
        precoCheioCentavos: l.trocaCasco ? (l.precoCheio ?? l.produto.precoCentavos) : null,
        unidadesPorItem: l.unidades ?? 1,
      })),
    );
    if (extras.length) {
      await tx.insert(schema.itensPedido).values(extras.map((x) => ({ pedidoId: pedido.id, produtoId: null, nome: x.nome, qtd: x.qtd, precoUnitCentavos: x.preco })));
    }
    await tx.insert(schema.eventosPedido).values({ pedidoId: pedido.id, status: "recebido", porUsuarioId: n.clienteId });
    if (doSaldo > 0) {
      await tx
        .update(schema.assinaturas)
        .set({ saldoAcumulado: sql`${schema.assinaturas.saldoAcumulado} - ${doSaldo}` })
        .where(eq(schema.assinaturas.id, n.assinaturaId!));
    }
    if (temAlcool) await tx.update(schema.usuarios).set({ declarou18: true }).where(eq(schema.usuarios.id, n.clienteId));
    return pedido;
  });
}

/** Cliente cancela um pedido que a loja ainda não confirmou; devolve o estoque. */
export async function cancelarPedidoCliente(clienteId: string, pedidoId: string, motivo = "Cancelado pelo cliente"): Promise<void> {
  const db = await getDb();
  await db.transaction(async (tx) => {
    const [p] = await tx
      .select()
      .from(schema.pedidos)
      .where(and(eq(schema.pedidos.id, pedidoId), eq(schema.pedidos.clienteId, clienteId)))
      .limit(1);
    if (!p) throw new ErroPedido("Pedido não encontrado.");
    if (p.status !== "recebido") throw new ErroPedido("A loja já confirmou este pedido. Fale com ela pelo WhatsApp.");
    await devolverEstoque(tx, p.id);
    if (p.origem === "extra" && p.assinaturaId) {
      const doSaldo = (await tx.select().from(schema.itensPedido).where(eq(schema.itensPedido.pedidoId, p.id)))
        .filter((i) => i.retornavel && i.precoUnitCentavos === 0)
        .reduce((t, i) => t + i.qtd, 0);
      if (doSaldo) {
        await tx
          .update(schema.assinaturas)
          .set({ saldoAcumulado: sql`${schema.assinaturas.saldoAcumulado} + ${doSaldo}` })
          .where(eq(schema.assinaturas.id, p.assinaturaId));
      }
    }
    await tx.update(schema.pedidos).set({ status: "cancelado", motivo }).where(eq(schema.pedidos.id, p.id));
    await tx.insert(schema.eventosPedido).values({ pedidoId: p.id, status: "cancelado", porUsuarioId: clienteId, nota: motivo });
  });
  await estornarCancelados([pedidoId]);
}

export async function devolverEstoque(tx: Tx, pedidoId: string) {
  const itens = await tx.select().from(schema.itensPedido).where(eq(schema.itensPedido.pedidoId, pedidoId));
  for (const it of itens) {
    if (!it.produtoId) continue;
    await tx
      .update(schema.produtos)
      .set({ estoque: sql`${schema.produtos.estoque} + ${it.qtd * it.unidadesPorItem}` })
      .where(and(eq(schema.produtos.id, it.produtoId), sql`${schema.produtos.estoque} is not null`));
  }
}

// ───────────────────────── Assinatura ─────────────────────────

export const HORIZONTE_DIAS = 21;

/** Último dia do ciclo mensal que começa em `inicio` (ex.: 10/11 → 09/12). */
export function fimDoCiclo(inicio: string): string {
  const [a, m, d] = inicio.split("-").map(Number);
  const prox = new Date(Date.UTC(a, m, d)); // mesmo dia no mês seguinte
  return somarDias(prox.toISOString().slice(0, 10), -1);
}


/** Início do ciclo mensal que contém `data` (ciclos começam em `cicloInicio` e avançam de mês em mês). */
export function inicioDoCicloDe(cicloInicio: string, data: string): string {
  let ini = cicloInicio;
  if (data < ini) return ini;
  for (let i = 0; i < 60; i++) {
    const prox = somarDias(fimDoCiclo(ini), 1);
    if (prox > data) return ini;
    ini = prox;
  }
  return ini;
}

/**
 * Renova o ciclo quando o mês acaba (e aplica a troca de plano agendada).
 * Chamada antes de gerar entregas — por isso a renovação é “preguiçosa”.
 */
/** Galões do plano usados num período: entregas que não foram canceladas nem ficaram "não entregue". */
async function galoesUsados(db: Db | Tx, assinaturaId: string, de: string, ate: string): Promise<number> {
  if (ate < de) return 0;
  const linhas = await db
    .select({ qtd: schema.itensPedido.qtd })
    .from(schema.pedidos)
    .innerJoin(schema.itensPedido, eq(schema.itensPedido.pedidoId, schema.pedidos.id))
    .where(
      and(
        eq(schema.pedidos.assinaturaId, assinaturaId),
        eq(schema.pedidos.origem, "plano"),
        gte(schema.pedidos.data, de),
        lte(schema.pedidos.data, ate),
        notInArray(schema.pedidos.status, ["cancelado", "nao_entregue"]),
        eq(schema.itensPedido.retornavel, true),
      ),
    );
  return linhas.reduce((t, l) => t + l.qtd, 0);
}

/**
 * Fecha os ciclos vencidos: o que sobrou do plano + saldo vira saldo do mês seguinte
 * (até o limite da loja) e a troca de plano agendada passa a valer.
 * Chamada antes de gerar entregas — por isso a renovação é "preguiçosa".
 * novoInicio: ao reativar um plano pausado, o mês recomeça na próxima entrega.
 */
async function renovarCiclo(db: Db | Tx, a: Assinatura, novoInicio?: string): Promise<Assinatura> {
  const hoje = agoraLocal().data;
  let { cicloInicio, planoId, planoProximoId, saldoAcumulado } = a;
  let mudou = false;
  const [loja] = await db.select({ regras: schema.lojas.regrasHorario }).from(schema.lojas).where(eq(schema.lojas.id, a.lojaId)).limit(1);
  const limite = loja?.regras.limiteAcumulo ?? 4;
  while (hoje > fimDoCiclo(cicloInicio)) {
    const fim = fimDoCiclo(cicloInicio);
    const [plano] = await db.select({ g: schema.planos.galoesMes }).from(schema.planos).where(eq(schema.planos.id, planoId)).limit(1);
    const usados = await galoesUsados(db, a.id, cicloInicio, fim);
    saldoAcumulado = Math.min(limite, Math.max(0, (plano?.g ?? 0) + saldoAcumulado - usados));
    cicloInicio = somarDias(fim, 1);
    if (planoProximoId) {
      planoId = planoProximoId;
      planoProximoId = null;
    }
    mudou = true;
  }
  if (novoInicio && novoInicio > cicloInicio) {
    cicloInicio = novoInicio;
    mudou = true;
  }
  if (!mudou) return a;
  const [novo] = await db
    .update(schema.assinaturas)
    .set({ cicloInicio, planoId, planoProximoId, saldoAcumulado })
    .where(eq(schema.assinaturas.id, a.id))
    .returning();
  return novo;
}

/** Reativa um plano pausado: se o mês pago já acabou, o novo mês começa na próxima entrega. */
export async function reativarCiclo(db: Db | Tx, a: Assinatura): Promise<Assinatura> {
  const hoje = agoraLocal().data;
  const [prox] = proximasEntregas(a.agenda, somarDias(hoje, 1), 1);
  return renovarCiclo(db, a, hoje > fimDoCiclo(a.cicloInicio) ? prox : undefined);
}

/**
 * Cria/garante os pedidos das entregas do plano nos próximos dias (idempotente).
 * A primeira entrega de cada ciclo mensal leva a cobrança da mensalidade
 * (e os cascos comprados, se houver), paga na entrega até o pagamento pelo app chegar.
 */
export async function gerarEntregas(db: Db | Tx, assinaturaId: string, ate?: string): Promise<void> {
  const [bruta] = await db.select().from(schema.assinaturas).where(eq(schema.assinaturas.id, assinaturaId)).limit(1);
  if (!bruta || bruta.status === "pausada") return;
  if (bruta.status === "cancelada" && !bruta.validaAte) return;
  let a = await renovarCiclo(db, bruta);

  const [loja] = await db.select().from(schema.lojas).where(eq(schema.lojas.id, a.lojaId)).limit(1);
  const planosIds = [a.planoId, ...(a.planoProximoId ? [a.planoProximoId] : [])];
  const planosRows = await db.select().from(schema.planos).where(inArray(schema.planos.id, planosIds));
  const plano = planosRows.find((p) => p.id === a.planoId)!;
  const proximo = planosRows.find((p) => p.id === a.planoProximoId) ?? null;
  const [galao] = await db.select().from(schema.produtos).where(eq(schema.produtos.id, plano.produtoId)).limit(1);
  const [casco] = await db
    .select()
    .from(schema.produtos)
    .where(and(eq(schema.produtos.lojaId, a.lojaId), eq(schema.produtos.categoria, "casco")))
    .limit(1);

  const hoje = agoraLocal().data;
  let limite = ate ?? somarDias(hoje, HORIZONTE_DIAS);
  if (a.validaAte && a.validaAte < limite) limite = a.validaAte;
  const fimCicloAtual = fimDoCiclo(a.cicloInicio);
  const taxa = a.modo === "entrega" ? loja.taxaEntregaCentavos : 0;
  // Loja que confirma sozinha: a entrega do plano já nasce confirmada e, com um entregador só, já é dele.
  const auto = loja.confirmaAutomatico;
  let entregadorId: string | null = null;
  if (auto && a.modo === "entrega") {
    const equipe = await db.select({ u: schema.entregadores.usuarioId }).from(schema.entregadores).where(eq(schema.entregadores.lojaId, loja.id)).limit(2);
    if (equipe.length === 1) entregadorId = equipe[0].u;
  }

  for (let d = a.agenda.primeiraData > hoje ? a.agenda.primeiraData : hoje; d <= limite; d = somarDias(d, 1)) {
    if (!entregaNaData(a.agenda, d) || a.pulos.includes(d)) continue;

    // Primeira entrega (não cancelada) do ciclo deste dia? Então leva a mensalidade.
    const iniCiclo = inicioDoCicloDe(a.cicloInicio, d);
    const anteriores = await db
      .select({ id: schema.pedidos.id })
      .from(schema.pedidos)
      .where(
        and(
          eq(schema.pedidos.assinaturaId, a.id),
          eq(schema.pedidos.origem, "plano"),
          gte(schema.pedidos.data, iniCiclo),
          lt(schema.pedidos.data, d),
          ne(schema.pedidos.status, "cancelado"),
        ),
      )
      .limit(1);
    const cobraMensalidade = anteriores.length === 0;
    const planoDoCiclo = d > fimCicloAtual && proximo ? proximo : plano;
    const precoPlano = planoDoCiclo.precoCentavos;
    // Galões além do plano (+ saldo, no ciclo atual) são cobrados pelo preço do plano.
    const franquia = planoDoCiclo.galoesMes + (iniCiclo === a.cicloInicio ? a.saldoAcumulado : 0);
    const jaProgramados = await galoesUsados(db, a.id, iniCiclo, somarDias(d, -1));
    const alem = Math.max(0, jaProgramados + a.agenda.qtdPorEntrega - franquia) - Math.max(0, jaProgramados - franquia);
    const precoUnitPlano = Math.round(planoDoCiclo.precoCentavos / planoDoCiclo.galoesMes);
    const cascos = a.cascosAComprar > 0 && casco ? Math.min(a.cascosAComprar, a.agenda.qtdPorEntrega) : 0;
    const valorCascos = cascos * (casco?.precoCentavos ?? 0);
    const subtotal = (cobraMensalidade ? precoPlano : 0) + valorCascos + alem * precoUnitPlano;

    const inseridos = await db
      .insert(schema.pedidos)
      .values({
        clienteId: a.clienteId,
        lojaId: a.lojaId,
        assinaturaId: a.id,
        origem: "plano",
        enderecoId: a.enderecoId,
        modo: a.modo,
        tipoHorario: a.agenda.tipoHorario,
        data: d,
        horaInicio: a.agenda.inicio,
        horaFim: a.agenda.fim,
        subtotalCentavos: subtotal,
        taxaEntregaCentavos: taxa,
        totalCentavos: subtotal + taxa,
        formaPagamento: subtotal + taxa > 0 ? "na_entrega" : "plano",
        cascosTroca: a.agenda.qtdPorEntrega - cascos,
        cascosComprados: cascos,
        codigoRetirada: a.modo === "retirada" ? String(randomInt(1000, 10000)) : null,
        status: auto ? "confirmado" : "recebido",
        entregadorId,
      })
      .onConflictDoNothing()
      .returning({ id: schema.pedidos.id });
    if (!inseridos.length) continue;
    const pedidoId = inseridos[0].id;

    const itens: (typeof schema.itensPedido.$inferInsert)[] = [
      {
        pedidoId,
        produtoId: galao?.id ?? null,
        nome: galao?.marca ? `${galao.nome} · ${galao.marca}` : (galao?.nome ?? "Galão 20 L"),
        qtd: a.agenda.qtdPorEntrega,
        precoUnitCentavos: 0,
        retornavel: true,
      },
    ];
    if (cobraMensalidade) {
      itens.push({ pedidoId, produtoId: null, nome: `Mensalidade do plano (${planoDoCiclo.galoesMes} galões)`, qtd: 1, precoUnitCentavos: precoPlano });
    }
    if (alem > 0) {
      itens.push({ pedidoId, produtoId: null, nome: "Galão além do plano (preço do plano)", qtd: alem, precoUnitCentavos: precoUnitPlano });
    }
    if (cascos && casco) {
      itens.push({ pedidoId, produtoId: casco.id, nome: casco.nome, qtd: cascos, precoUnitCentavos: casco.precoCentavos });
    }
    await db.insert(schema.itensPedido).values(itens);
    const notaPlano = cobraMensalidade ? "Entrega do plano · inclui a mensalidade" : "Entrega do plano";
    await db.insert(schema.eventosPedido).values({ pedidoId, status: auto ? "confirmado" : "recebido", nota: auto ? `${notaPlano} · confirmada automaticamente` : notaPlano });
    if (cascos) {
      [a] = await db
        .update(schema.assinaturas)
        .set({ cascosAComprar: a.cascosAComprar - cascos })
        .where(eq(schema.assinaturas.id, a.id))
        .returning();
    }
  }
}

/**
 * Remove as entregas futuras ainda não saídas (para regerar com a nova agenda).
 * Cascos comprados nelas voltam para a assinatura, para irem na próxima entrega.
 */
export async function removerEntregasFuturas(tx: Tx, assinaturaId: string, aPartirDe: string, ate?: string) {
  const futuros = await tx
    .select({ id: schema.pedidos.id, cascos: schema.pedidos.cascosComprados })
    .from(schema.pedidos)
    .where(
      and(
        eq(schema.pedidos.assinaturaId, assinaturaId),
        eq(schema.pedidos.origem, "plano"),
        gte(schema.pedidos.data, aPartirDe),
        ate ? lte(schema.pedidos.data, ate) : undefined,
        inArray(schema.pedidos.status, ["recebido", "confirmado"]),
      ),
    );
  if (!futuros.length) return;
  const cascos = futuros.reduce((s, f) => s + f.cascos, 0);
  await tx.delete(schema.pedidos).where(inArray(schema.pedidos.id, futuros.map((f) => f.id)));
  if (cascos) {
    await tx
      .update(schema.assinaturas)
      .set({ cascosAComprar: sql`${schema.assinaturas.cascosAComprar} + ${cascos}` })
      .where(eq(schema.assinaturas.id, assinaturaId));
  }
}

/** Galões do plano programados (não cancelados) no ciclo atual. */
export async function galoesNoCiclo(db: Db | Tx, a: Assinatura): Promise<{ programados: number; entregues: number; fim: string }> {
  const fim = fimDoCiclo(a.cicloInicio);
  const linhas = await db
    .select({ qtd: schema.itensPedido.qtd, status: schema.pedidos.status })
    .from(schema.pedidos)
    .innerJoin(schema.itensPedido, eq(schema.itensPedido.pedidoId, schema.pedidos.id))
    .where(
      and(
        eq(schema.pedidos.assinaturaId, a.id),
        eq(schema.pedidos.origem, "plano"),
        gte(schema.pedidos.data, a.cicloInicio),
        lte(schema.pedidos.data, fim),
        notInArray(schema.pedidos.status, ["cancelado", "nao_entregue"]),
        eq(schema.itensPedido.retornavel, true),
      ),
    );
  return {
    programados: linhas.reduce((s, l) => s + l.qtd, 0),
    entregues: linhas.filter((l) => l.status === "entregue" || l.status === "retirado").reduce((s, l) => s + l.qtd, 0),
    fim,
  };
}

/**
 * Na entrega/retirada: para cada bebida retornável, quantos cascos vazios vieram.
 * O que faltar é cobrado pelo preço normal (diferença entre normal e líquido).
 */
export async function cobrarCascosDeBebida(tx: Tx, pedidoId: string, recebidos?: Record<string, number>): Promise<{ valor: number; nota: string | null }> {
  if (!recebidos) return { valor: 0, nota: null };
  const itens = await tx
    .select()
    .from(schema.itensPedido)
    .where(and(eq(schema.itensPedido.pedidoId, pedidoId), eq(schema.itensPedido.trocaCasco, true)));
  let valor = 0;
  const partes: string[] = [];
  for (const it of itens) {
    const veio = recebidos[it.id];
    if (veio === undefined || it.precoCheioCentavos === null) continue;
    // No fardo/caixa retornável, um casco por unidade; cada um que faltar paga a diferença por casco.
    const faltaram = Math.max(0, cascosDoItem(it) - Math.max(0, Math.floor(veio)));
    await tx.update(schema.itensPedido).set({ cascosFaltaram: faltaram }).where(eq(schema.itensPedido.id, it.id));
    if (faltaram > 0) {
      valor += faltaram * diferencaPorCasco(it);
      partes.push(`${faltaram} ${ehTrocaDeBotijao(it.nome) ? "botijão(ões) vazio(s)" : "casco(s)"} de ${nomeSemRetornavel(it.nome)} não entregue(s)`);
    }
  }
  return { valor, nota: partes.length ? partes.join("; ") : null };
}
