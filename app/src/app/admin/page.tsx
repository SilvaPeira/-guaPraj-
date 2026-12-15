import type { Metadata } from "next";
import Link from "next/link";
import { and, count, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { Hero, Indicador, Logo, Vazio } from "@/components/ui";
import { agoraLocal } from "@/lib/tempo";
import { calcularSituacao, listarPlanosApp } from "@/lib/planos-app";
import { formatarReais } from "@/lib/validacao";
import { mudarStatusLoja } from "./actions";
import { sair } from "../entrar/actions";
import { errosRecentes } from "@/lib/erros";
import { documentoDaLoja } from "@/lib/documento";

export const metadata: Metadata = { title: "Admin" };

export default async function Admin() {
  const db = await getDb();
  const hoje = agoraLocal().data;
  const inicioMes = `${hoje.slice(0, 7)}-01`;
  const [a, m] = hoje.split("-").map(Number);
  const proximoMes = new Date(Date.UTC(a, m, 1)).toISOString().slice(0, 10);

  const nErros = await errosRecentes(24);
  const [lojas, planosApp, [{ clientes }], [{ assinaturas }], [mes]] = await Promise.all([
    db.select().from(schema.lojas),
    listarPlanosApp(),
    db.select({ clientes: count() }).from(schema.usuarios).where(eq(schema.usuarios.papel, "cliente")),
    db.select({ assinaturas: count() }).from(schema.assinaturas).where(inArray(schema.assinaturas.status, ["ativa", "pausada"])),
    db
      .select({
        pedidos: sql<number>`count(*)::int`,
        movimentado: sql<number>`coalesce(sum(case when ${schema.pedidos.status} in ('entregue','retirado') then ${schema.pedidos.totalCentavos} end), 0)::int`,
      })
      .from(schema.pedidos)
      .where(and(gte(schema.pedidos.data, inicioMes), lt(schema.pedidos.data, proximoMes))),
  ]);

  const pendentes = lojas.filter((l) => l.status === "pendente");
  const aprovadas = lojas.filter((l) => l.status === "aprovada");
  // Receita mensal recorrente: lojas aprovadas com plano pago em dia.
  const situacoes = aprovadas.map((l) => ({ l, s: calcularSituacao(l, planosApp, hoje) }));
  // Com desconto do admin conta o valor com desconto; no período grátis não entra.
  const pagantes = situacoes.filter(({ s }) => s.vigente && s.vigente === s.escolhido && s.valorCentavos > 0);
  const mrr = pagantes.reduce((t, { s }) => t + s.valorCentavos, 0);
  const cortesias = situacoes.filter(({ s }) => s.escolhido && s.escolhido.precoCentavos > 0 && (s.gratisAte || s.desconto)).length;
  const aguardando = situacoes.filter(({ s }) => s.vencido);

  return (
    <>
      <Hero largo>
        {/* No computador o logo já está no menu lateral. */}
        <div className="flex items-center justify-between lg:hidden">
          <Logo />
          <form action={sair}>
            <button className="min-h-11 text-sm font-semibold text-hero-texto underline">Sair</button>
          </form>
        </div>
        <h1 className="mt-5 text-[26px] font-bold lg:mt-2 lg:text-[30px]">Painel do ÁguaPrajá</h1>
        <p className="text-sm text-hero-texto">
          <Link href="/sobre" className="underline">
            Ver o site do ÁguaPrajá
          </Link>
        </p>
      </Hero>
      <main className="conteudo largo -mt-10 lg:mt-0 lg:pt-6">
        {/* Celular e tablet: uma coluna (os "contents" somem). Computador: receita ao lado dos 6 números. */}
        <div className="contents lg:grid lg:grid-cols-3 lg:gap-3">
          <section className="cartao-elevado lg:flex lg:flex-col lg:justify-center lg:p-6">
            <span className="text-sm text-tinta-suave">Receita mensal (mensalidades em dia)</span>
            <b className="block font-titulo text-[30px] leading-tight lg:my-1 lg:text-[40px]">{formatarReais(mrr)}</b>
            <span className="text-sm text-tinta-suave">
              {pagantes.length} loja(s) pagante(s) de {aprovadas.length} ativa(s)
              {cortesias > 0 ? ` · ${cortesias} com desconto ou grátis` : ""}
            </span>
            <Link href="/admin/lojas" className="mt-4 hidden text-sm font-semibold text-floresta underline lg:block">
              Ver todas as lojas ›
            </Link>
          </section>
          {nErros > 0 && (
            <Link href="/admin/erros" className="cartao flex items-center justify-between gap-2 border-2 border-terra lg:order-first lg:col-span-3">
              <span>
                <b className="block">
                  {nErros} {nErros === 1 ? "erro" : "erros"} no servidor nas últimas 24 h
                </b>
                <span className="text-sm text-tinta-suave">Toque para ver o que aconteceu e onde.</span>
              </span>
              <span aria-hidden="true">›</span>
            </Link>
          )}
          <div className="grid grid-cols-3 gap-2 lg:col-span-2 lg:gap-3">
            <Indicador empilhado valor={String(pendentes.length)} rotulo="lojas em análise" icone="retirada" tom="terra" destaque={pendentes.length > 0} />
            <Indicador empilhado valor={String(clientes)} rotulo="clientes" icone="pessoas" tom="azul" />
            <Indicador empilhado valor={String(assinaturas)} rotulo="assinaturas" icone="calendario" tom="rio" />
            <Indicador empilhado valor={String(mes.pedidos)} rotulo="pedidos no mês" icone="pedido" tom="acai" />
            <Indicador empilhado valor={formatarReais(mes.movimentado)} rotulo="entregue no mês" icone="dinheiro" tom="sucesso" />
            <Indicador empilhado valor={String(aguardando.length)} rotulo="aguardando pagamento" icone="relogio" tom="terra" destaque={aguardando.length > 0} />
          </div>
        </div>

        {/* Computador: as duas listas lado a lado. */}
        <div className="contents lg:mt-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
          <section className="contents lg:flex lg:flex-col lg:gap-3">
            <h2 className="titulo-secao mt-2 lg:mt-0">Lojas para aprovar</h2>
            {pendentes.length === 0 ? (
              <Vazio>Nenhuma loja esperando aprovação.</Vazio>
            ) : (
              pendentes.map((l) => (
                <article key={l.id} className="cartao flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <b>{l.nome}</b>
                    {l.tipoDocumento === "cpf" && <span className="selo selo-terra ml-1.5">Sem CNPJ (CPF)</span>}
                    <p className="text-sm text-tinta-suave">
                      {l.bairro}, {l.cidade} · {documentoDaLoja(l)}
                    </p>
                  </div>
                  <form action={mudarStatusLoja} className="flex gap-2">
                    <input type="hidden" name="id" value={l.id} />
                    <button name="status" value="aprovada" className="botao-peq">
                      Aprovar
                    </button>
                    <Link href={`/admin/lojas?ver=${l.id}`} className="botao-peq-sec">
                      Detalhes
                    </Link>
                  </form>
                </article>
              ))
            )}
          </section>

          {aguardando.length > 0 ? (
            <section className="contents lg:flex lg:flex-col lg:gap-3">
              <h2 className="titulo-secao mt-2 lg:mt-0">Mensalidades para receber</h2>
              {aguardando.map(({ l, s }) => (
                <Link key={l.id} href={`/admin/lojas?ver=${l.id}`} className="cartao flex items-center justify-between gap-2">
                  <span>
                    <b className="block">{l.nome}</b>
                    <span className="text-sm text-tinta-suave">
                      {s.escolhido!.nome} · {formatarReais(s.valorCentavos)}/mês
                      {s.desconto ? ` (−${s.desconto.percentual}%)` : ""}
                    </span>
                  </span>
                  <span className="selo selo-terra">A receber</span>
                </Link>
              ))}
            </section>
          ) : (
            // Só no computador, para a coluna da direita não ficar vazia.
            <section className="hidden lg:flex lg:flex-col lg:gap-3">
              <h2 className="titulo-secao">Mensalidades para receber</h2>
              <Vazio>Nenhuma mensalidade atrasada.</Vazio>
            </section>
          )}
        </div>
      </main>
    </>
  );
}
