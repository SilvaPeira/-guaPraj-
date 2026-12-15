import type { Metadata } from "next";
import Link from "next/link";
import { exigirLoja } from "@/lib/loja";
import { agendaDoDia, garantirEntregasDaLoja, pendentesAtrasados } from "@/lib/operacao";
import { paraCartao } from "@/lib/cartao-pedido";
import { agoraLocal, dataBonita, somarDias } from "@/lib/tempo";
import { formatarReais } from "@/lib/validacao";
import { Hero, IconeCirculo, Indicador, Logo } from "@/components/ui";
import AgendaLoja from "@/components/AgendaLoja";
import { sair } from "../entrar/actions";
import Sininho from "@/components/Sininho";
import AtivarAvisos from "@/components/AtivarAvisos";
import BotaoInstalar from "@/components/BotaoInstalar";
import { equipeDaLoja } from "@/lib/operacao";
import { chavePublicaPush, naoLidos } from "@/lib/notificar";
import { calcularSituacao, listarPlanosApp } from "@/lib/planos-app";
import { passosDaLoja, resultadoDoMes } from "@/lib/primeiros-passos";
import PrimeirosPassos from "@/components/PrimeirosPassos";

export const metadata: Metadata = { title: "Agenda" };

export default async function PainelLoja({ searchParams }: PageProps<"/loja">) {
  const { loja, db } = await exigirLoja();
  const sp = await searchParams;
  const situacao = calcularSituacao(loja, await listarPlanosApp());
  const hoje = agoraLocal().data;
  const data = typeof sp.data === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.data) ? sp.data : hoje;
  const dias = Array.from({ length: 7 }, (_, i) => somarDias(hoje, i));

  if (loja.status === "aprovada") await garantirEntregasDaLoja(db, loja.id, data);
  const pedidos = loja.status === "aprovada" ? (await agendaDoDia(db, loja.id, data)).map(paraCartao) : [];
  const atrasados = loja.status === "aprovada" ? await pendentesAtrasados(db, loja.id) : [];
  const equipe = loja.status === "aprovada" ? await equipeDaLoja(db, loja.id) : [];
  const passos = loja.guia?.oculto ? null : await passosDaLoja(db, loja);
  const doMes = loja.status === "aprovada" ? await resultadoDoMes(db, loja.id, hoje.slice(0, 7)) : null;
  const ativos = pedidos.filter((p) => !["cancelado", "nao_entregue"].includes(p.status));
  const resumo = {
    entregas: ativos.filter((p) => p.modo === "entrega").length,
    retiradas: ativos.filter((p) => p.modo === "retirada").length,
    galoes: ativos.reduce((s, p) => s + p.galoes, 0),
    receber: ativos.filter((p) => p.statusPagamento !== "pago").reduce((s, p) => s + p.totalCentavos, 0),
    aConfirmar: pedidos.filter((p) => p.status === "recebido").length,
  };

  return (
    <>
      <Hero>
        <div className="flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-1">
            <Link href="/loja/ajuda" className="flex size-11 items-center justify-center rounded-full text-lg font-bold text-white hover:bg-white/10" aria-label="Aprenda a usar" title="Aprenda a usar">
              ?
            </Link>
            <Sininho novos={await naoLidos(loja.donoId)} />
            <form action={sair} className="lg:hidden">
              <button className="min-h-11 text-sm font-semibold text-hero-texto underline">Sair</button>
            </form>
          </div>
        </div>
        <p className="mt-5 text-sm text-hero-texto">
          {loja.cidade} · {loja.bairro}
        </p>
        <h1 className="text-[26px] font-bold">{loja.nome}</h1>
      </Hero>
      <main className="conteudo -mt-10">
        {loja.status === "pendente" && (
          <div className="cartao-elevado pilha">
            <span className="selo selo-terra self-start">Em análise</span>
            <b className="font-titulo text-lg">Recebemos seu cadastro!</b>
            <p className="text-sm text-tinta-suave">
              Vamos conferir os dados e o selo fiscal da água e te chamar no WhatsApp. Enquanto isso, monte seu catálogo, seus planos e a cara do seu
              app.
            </p>
          </div>
        )}
        {loja.status === "suspensa" && (
          <div className="cartao-elevado pilha">
            <span className="selo selo-terra self-start">Suspensa</span>
            <p className="text-sm text-tinta-suave">{loja.observacaoAdmin ?? "Fale com o suporte do ÁguaPrajá."}</p>
          </div>
        )}

        {loja.status === "aprovada" && !situacao.noAr && (
          <Link href="/loja/plano" className="aviso-erro block text-sm">
            <b>Sua loja está fora do ar para os clientes.</b>{" "}
            {situacao.escolhido ? `O ${situacao.escolhido.nome} venceu` : "Você ainda não tem plano"}: novos clientes não veem a loja e não fazem pedidos. Os planos e entregas que já existem continuam.{" "}
            <u>Escolher e pagar o plano</u>
          </Link>
        )}
        {loja.status === "aprovada" && situacao.noAr && situacao.gratisAte && (
          <Link href="/loja/plano" className="aviso-info block text-sm">
            <b>Teste grátis até {situacao.gratisAte.slice(8, 10)}/{situacao.gratisAte.slice(5, 7)}</b>, com tudo do plano {situacao.vigente?.nome}. Depois, escolha o seu plano para continuar no ar.{" "}
            <u>Ver planos</u>
          </Link>
        )}
        {passos && <PrimeirosPassos passos={passos} />}

        {loja.status === "aprovada" && (
          <>
            <AtivarAvisos chavePublica={chavePublicaPush()} para="loja" soConvite />
            <nav className="cartao-elevado -mx-0 flex gap-2 overflow-x-auto p-2" aria-label="Dia da agenda">
              {dias.map((d) => (
                <Link
                  key={d}
                  href={d === hoje ? "/loja" : `/loja?data=${d}`}
                  aria-current={d === data ? "page" : undefined}
                  className={`flex min-h-11 flex-none items-center rounded-[var(--raio-chip,9999px)] border px-3.5 text-sm font-semibold ${d === data ? "border-verde bg-verde text-white" : "border-borda2 bg-white"}`}
                >
                  {dataBonita(d, hoje).replace(" · ", " ")}
                </Link>
              ))}
            </nav>

            {atrasados.length > 0 && (
              <div className="aviso-erro pilha text-sm">
                <b>{atrasados.length} pedido(s) de dias anteriores sem desfecho.</b>
                <div className="flex flex-wrap gap-2">
                  {[...new Set(atrasados.map((a) => a.data))].map((d) => (
                    <Link key={d} href={`/loja?data=${d}`} className="underline">
                      Ver {d.slice(8, 10)}/{d.slice(5, 7)}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
              <Indicador valor={String(resumo.entregas)} rotulo="entregas" icone="entrega" tom="azul" />
              <Indicador valor={String(resumo.retiradas)} rotulo="retiradas" icone="retirada" tom="acai" />
              <Indicador valor={String(resumo.galoes)} rotulo="galões" icone="galao" tom="rio" />
              <Indicador valor={formatarReais(resumo.receber)} rotulo="a receber" icone="dinheiro" tom="sucesso" />
            </div>
            {resumo.aConfirmar > 0 && <p className="aviso-info text-sm">{resumo.aConfirmar} pedido(s) esperando sua confirmação. Confirme para o cliente ficar tranquilo.</p>}

            <AgendaLoja pedidos={pedidos} ehDono amanha={somarDias(hoje, 1)} equipe={equipe} />
          </>
        )}

        {/* Usar como app no celular ou no computador (some quando já está instalado). */}
        <BotaoInstalar nome="ÁguaPrajá" />

        {doMes && (
          <Link href="/loja/divulgar" className="cartao flex items-center justify-between gap-2 text-sm hover:border-verde">
            <span>
              <b>Este mês pelo app:</b> {doMes.pedidos} pedido(s) de {doMes.clientes} cliente(s) · {doMes.assinantes} assinante(s)
            </span>
            <span aria-hidden="true">›</span>
          </Link>
        )}
        {/* No computador esses atalhos ficam na barra lateral (Gestão). */}
        <div className="grid grid-cols-2 gap-2 lg:hidden">
          <Atalho href="/loja/divulgar" titulo="Divulgar" texto="Traga clientes para o app" icone="megafone" tom="acai" />
          <Atalho href="/loja/financeiro" titulo="Financeiro" texto="Recebido, pendências, avaliações" icone="grafico" tom="sucesso" />
          <Atalho href="/loja/cascos" titulo="Cascos" texto="Estoque, empréstimos e locais" icone="casco" tom="rio" />
          <Atalho href="/loja/equipe" titulo="Entregadores" texto="Quem faz as entregas" icone="pessoas" tom="azul" />
        </div>
      </main>
    </>
  );
}

function Atalho({ href, titulo, texto, icone, tom }: { href: string; titulo: string; texto: string; icone: "grafico" | "casco" | "pessoas" | "megafone"; tom: "sucesso" | "rio" | "azul" | "acai" }) {
  return (
    <Link href={href} className="cartao flex min-h-16 flex-col gap-2 hover:border-verde sm:flex-row sm:items-center sm:gap-3">
      <IconeCirculo icone={icone} tom={tom} tamanho={36} />
      <span className="min-w-0">
        <b className="block text-sm">{titulo}</b>
        <span className="text-xs text-tinta-suave">{texto}</span>
      </span>
    </Link>
  );
}
