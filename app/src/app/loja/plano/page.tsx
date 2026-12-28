import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { schema } from "@/db";
import { exigirLoja } from "@/lib/loja";
import { assinantesDaLoja, calcularSituacao, entregadoresDaLoja, listarPlanosApp, textoAdicional, textoLimite, textoPercentual, type PlanoApp } from "@/lib/planos-app";
import { telefoneSuporte } from "@/lib/destino";
import { formatarReais } from "@/lib/validacao";
import { linkWhatsApp } from "@/lib/telefone";
import { Topo, Vazio } from "@/components/ui";
import { redirect } from "next/navigation";
import { ErroPagamento, modoPagamento } from "@/lib/mercadopago";
import { cobrarMensalidade, novoVencimento, processarPagamentoMensalidade, ultimaMensalidade, valorDoMes } from "@/lib/mensalidade";
import { urlBase } from "@/lib/url";
import { adicionaisPendentes, desligarAdicionais, encerrarAdicionaisAoTrocar, historicoAdicionais, ligarAdicionais, registrarAdicionais, resumoAdicionais, valorAdicional } from "@/lib/adicionais";

export const metadata: Metadata = { title: "Meu plano AJTech" };

async function escolher(form: FormData) {
  "use server";
  const { loja, db } = await exigirLoja();
  const id = String(form.get("planoId") ?? "");
  const planos = await listarPlanosApp(true);
  const p = planos.find((x) => x.id === id);
  if (!p) return;
  await encerrarAdicionaisAoTrocar(loja.id, p.id);
  // Plano pago só passa a valer quando o pagamento é registrado pela AJTech.
  await db
    .update(schema.lojas)
    .set({ planoAppId: p.id, ...(p.precoCentavos === 0 ? { planoAppPagoAte: null } : {}) })
    .where(eq(schema.lojas.id, loja.id));
  revalidatePath("/loja/plano");
}

async function pagar() {
  "use server";
  const { loja } = await exigirLoja();
  let link: string;
  try {
    link = await cobrarMensalidade(loja.id, await urlBase());
  } catch (e) {
    if (!(e instanceof ErroPagamento)) throw e;
    console.error("[mensalidade] não gerou cobrança", loja.id, e.message);
    redirect("/loja/plano?pagamento=falhou");
  }
  redirect(link);
}

async function mudarAdicionais(form: FormData) {
  "use server";
  const { loja } = await exigirLoja();
  if (form.get("acao") === "desligar") await desligarAdicionais(loja.id);
  // O percentual mudou enquanto a tela estava aberta: mostra o novo antes de aceitar.
  else if (!(await ligarAdicionais(loja.id, Number(form.get("percentual"))))) redirect("/loja/plano?adicionais=mudou");
  revalidatePath("/loja/plano");
  redirect("/loja/plano");
}

const dataBr = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

export default async function MeuPlano({ searchParams }: PageProps<"/loja/plano">) {
  const { loja } = await exigirLoja();
  const sp = await searchParams;
  // Voltou do Mercado Pago: confere o pagamento na hora (o aviso do Mercado Pago também chega, o que vier primeiro vale).
  if (sp.pagamento === "retorno" && typeof sp.payment_id === "string") {
    await processarPagamentoMensalidade(sp.payment_id).catch((e) => console.error("[mensalidade] retorno", e));
  }
  const ultima = sp.pagamento === "retorno" ? await ultimaMensalidade(loja.id) : null;
  await registrarAdicionais(loja.id); // o valor de hoje já aparece, sem esperar a rotina diária
  const [todos, assinantes, entregadores, adicional, pendentes, historico] = await Promise.all([
    listarPlanosApp(),
    assinantesDaLoja(loja.id),
    entregadoresDaLoja(loja.id),
    resumoAdicionais(loja.id),
    adicionaisPendentes(loja.id),
    historicoAdicionais(loja.id),
  ]);
  const s = calcularSituacao(loja, todos);
  const disponiveis = todos.filter((p) => p.ativo);
  const suporte = telefoneSuporte();
  const aguardando = s.escolhido && s.vencido;
  const valorPlano = valorDoMes(s);
  const valorMes = valorPlano + pendentes.centavos;
  // Desligada: mostra o percentual que ela aceitaria agora (pode ter mudado desde o último aceite).
  const percentualMostrado = (adicional?.ativo ? adicional.percentual : adicional?.plano.adicionalPercentual) ?? 0;
  const podePagar = !!s.escolhido && valorMes > 0 && modoPagamento() !== "desligado";

  return (
    <>
      <Topo largo titulo="Meu plano AJTech" subtitulo={loja.nome} voltar="/loja/ajustes" />
      <main className="conteudo largo">
        <section className="cartao-elevado pilha">
          <span className="text-sm text-tinta-suave">Valendo agora</span>
          <b className="font-titulo text-2xl">{s.vigente?.nome ?? (todos.length ? "Nenhum: loja fora do ar" : "Sem limites (fase de testes)")}</b>
          {!s.noAr && (
            <p className="aviso-erro text-sm">
              Sem plano pago em dia, a loja não aparece para clientes novos e não recebe pedidos nem assinaturas novas. Os planos e entregas que já existem continuam.
            </p>
          )}
          {s.gratisAte ? (
            <p className="text-sm">
              <span className="selo selo-verde">Período grátis</span> Grátis até <b>{dataBr(s.gratisAte)}</b>. Depois, pague o plano para continuar no ar.
            </p>
          ) : (
            s.vigente && s.vigente.precoCentavos > 0 && s.pagoAte && <p className="text-sm">Pago até {dataBr(s.pagoAte)}.</p>
          )}
          {s.desconto && s.escolhido && s.escolhido.precoCentavos > 0 && (
            <p className="text-sm">
              <span className="selo selo-acai">−{s.desconto.percentual}%</span> Sua mensalidade: <s className="text-tinta-suave">{formatarReais(s.escolhido.precoCentavos)}</s>{" "}
              <b>{formatarReais(s.valorCentavos === 0 && s.gratisAte ? Math.round((s.escolhido.precoCentavos * (100 - s.desconto.percentual)) / 100) : s.valorCentavos)}</b>
              {s.desconto.ate ? ` até ${dataBr(s.desconto.ate)}` : ""}.
            </p>
          )}
          <ul className="text-sm text-tinta-suave">
            <li>
              Assinantes: {assinantes} {s.recursos.limiteAssinantes !== null ? `de ${s.recursos.limiteAssinantes}` : "(ilimitado)"}
            </li>
            <li>
              Entregadores: {entregadores} {s.recursos.limiteEntregadores !== null ? `de ${s.recursos.limiteEntregadores}` : "(ilimitado)"}
            </li>
            <li>Pagamento pelo app (Pix/cartão): {s.recursos.pagamentoOnline ? "sim" : "não"}</li>
            <li>Bebidas e outros produtos além da água: {s.recursos.produtosExtras ? "sim" : "não"}</li>
            <li>App próprio com a sua marca: {s.recursos.appProprio ? "sim" : "não"}</li>
          </ul>
        </section>

        {ultima?.status === "pago" && ultima.pagoAte && <p className="aviso-ok">Pagamento confirmado! Sua loja está paga até {dataBr(ultima.pagoAte)}.</p>}
        {ultima?.status === "falhou" && <p className="aviso-erro">O pagamento não foi aprovado. Tente de novo.</p>}
        {ultima?.status === "pendente" && <p className="aviso-info">Estamos confirmando o seu pagamento. O Pix costuma levar poucos segundos: atualize a página.</p>}
        {sp.pagamento === "falhou" && <p className="aviso-erro">Não conseguimos abrir o pagamento agora. Tente de novo em instantes.</p>}

        {podePagar && (
          <section className="cartao-elevado pilha" aria-label="Pagar mensalidade">
            <b className="font-titulo text-lg">Mensalidade · plano {s.escolhido!.nome}</b>
            <p className="text-sm">
              {aguardando
                ? "Pague agora e a loja volta ao ar na hora para os clientes."
                : `Pague adiantado e não se preocupe: fica pago até ${dataBr(novoVencimento(loja))}.`}
            </p>
            {pendentes.centavos > 0 && (
              <p className="text-sm">
                Plano {formatarReais(valorPlano)} + {pendentes.ids.length} {pendentes.ids.length === 1 ? "adicional" : "adicionais"} {formatarReais(pendentes.centavos)}
              </p>
            )}
            <form action={pagar}>
              <button className="botao w-full">Pagar {formatarReais(valorMes)} com Pix ou cartão</button>
            </form>
            <p className="text-xs text-tinta-suave">
              Pagamento seguro pelo Mercado Pago. Aprovado o pagamento, a loja fica paga até {dataBr(novoVencimento(loja))}, sem precisar mandar comprovante.
            </p>
          </section>
        )}

        {aguardando && (
          <div className="aviso-info pilha text-sm">
            <p>
              Você escolheu o plano <b>{s.escolhido!.nome}</b> ({formatarReais(s.valorCentavos)}/mês)
              {s.pagoAte ? `, que venceu em ${dataBr(s.pagoAte)}` : ""}. Ele passa a valer assim que o pagamento for confirmado.
            </p>
            {suporte && (
              <a
                className={podePagar ? "botao-sec" : "botao"}
                href={linkWhatsApp(suporte, `Olá! Sou da ${loja.nome} e quero pagar o plano ${s.escolhido!.nome} da AJTech (${formatarReais(s.valorCentavos)}/mês).`)}
                target="_blank"
                rel="noopener noreferrer"
              >
                {podePagar ? "Prefere combinar pelo WhatsApp?" : "Combinar o pagamento pelo WhatsApp"}
              </a>
            )}
          </div>
        )}

        {sp.adicionais === "mudou" && <p className="aviso-erro">O percentual mudou. Confira o novo valor e ligue de novo.</p>}
        {adicional && (
          <section className="cartao pilha" aria-label="Assinantes além do limite">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <b className="font-titulo text-lg">Receber assinantes além do limite</b>
              <span className={`selo ${adicional.ativo ? "selo-verde" : "selo-cinza"}`}>{adicional.ativo ? "Ligado" : "Desligado"}</span>
            </div>
            <p className="text-sm">
              Passou de {adicional.limite} assinantes? Continue recebendo sem trocar de plano. A AJTech cobra da loja {textoPercentual(percentualMostrado)} do plano de cada
              assinante adicional, por mês. Exemplo: plano de R$ 108,00 = {formatarReais(valorAdicional(10800, percentualMostrado))} por mês. Seu cliente não paga nada a mais.
            </p>
            {adicional.loja.adicionalDesde && (
              <p className="text-sm">
                <b>
                  {adicional.total} de {adicional.limite}
                </b>
                {adicional.adicionais > 0
                  ? `: ${adicional.adicionais} ${adicional.adicionais === 1 ? "adicional" : "adicionais"}, ${formatarReais(adicional.previstoCentavos)} previstos por mês`
                  : ": nenhum adicional, nada a mais para pagar"}
              </p>
            )}
            {adicional.compensa && (
              <p className="aviso-info text-sm">
                Com esses adicionais, o plano <b>{adicional.compensa.nome}</b> ({formatarReais(adicional.compensa.precoCentavos)}/mês), sem limite de assinantes, sai mais barato.
              </p>
            )}
            <p className="text-xs text-tinta-suave">
              {adicional.ativo
                ? "Se desligar, novos assinantes acima do limite deixam de entrar. Os que já entraram continuam, com a cobrança, até caberem no limite."
                : "O valor é registrado quando começa o mês de cada cliente e entra na sua próxima mensalidade. Vale também para quem já está acima do limite. Você desliga quando quiser."}
            </p>
            <form action={mudarAdicionais}>
              <input type="hidden" name="percentual" value={adicional.plano.adicionalPercentual ?? ""} />
              <button name="acao" value={adicional.ativo ? "desligar" : "ligar"} className={adicional.ativo ? "botao-sec w-full" : "botao w-full"}>
                {adicional.ativo ? "Desligar" : `Aceitar ${textoPercentual(adicional.plano.adicionalPercentual!)} e ligar`}
              </button>
            </form>
          </section>
        )}
        {historico.length > 0 && (
          <details className="cartao">
            <summary className="cursor-pointer font-semibold">Assinantes adicionais cobrados</summary>
            <ul className="mt-3 flex flex-col gap-2 text-sm">
              {historico.map((h) => (
                <li key={h.id} className="flex items-baseline justify-between gap-2">
                  <span>
                    {h.cliente ?? "Cliente"} · mês de {dataBr(h.cicloInicio)}
                    <span className="block text-tinta-suave">
                      {textoPercentual(h.percentual)} de {formatarReais(h.precoPlanoCentavos)}
                    </span>
                  </span>
                  <span className="text-right">
                    <b>{formatarReais(h.valorCentavos)}</b>
                    <span className="block text-tinta-suave">{h.pagoEm ? "pago" : "próxima mensalidade"}</span>
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}

        <h2 className="titulo-secao mt-2">Planos</h2>
        {disponiveis.length === 0 ? (
          <Vazio>A AJTech ainda está em fase de testes: tudo liberado, sem mensalidade.</Vazio>
        ) : (
          disponiveis.map((p) => <CartaoPlano key={p.id} p={p} atual={s.escolhido?.id === p.id || (!s.escolhido && s.vigente?.id === p.id)} />)
        )}
      </main>
    </>
  );
}

function CartaoPlano({ p, atual }: { p: PlanoApp; atual: boolean }) {
  return (
    <article className={`cartao pilha ${atual ? "border-2 border-verde" : ""}`}>
      <div className="flex items-baseline justify-between gap-2">
        <b className="font-titulo text-xl">{p.nome}</b>
        <b className="font-titulo text-xl">{p.precoCentavos ? `${formatarReais(p.precoCentavos)}/mês` : "Grátis"}</b>
      </div>
      {p.descricao && <p className="text-sm">{p.descricao}</p>}
      <ul className="list-disc pl-5 text-sm text-tinta-suave">
        <li>{textoLimite(p.limiteAssinantes, "assinante", "assinantes")}</li>
        {textoAdicional(p) && <li>{textoAdicional(p)}</li>}
        <li>{textoLimite(p.limiteEntregadores, "entregador", "entregadores")}</li>
        <li>{p.pagamentoOnline ? "Cliente paga pelo app (Pix e cartão)" : "Pagamento na entrega"}</li>
        {p.produtosExtras && <li>Bebidas, gelo e polpas no catálogo</li>}
        {p.appProprio && <li>App próprio: site e app instalável com a marca da sua loja</li>}
      </ul>
      {atual ? (
        <span className="selo selo-verde self-start">Seu plano</span>
      ) : (
        <form action={escolher}>
          <input type="hidden" name="planoId" value={p.id} />
          <button className="botao-sec w-full">Escolher {p.nome}</button>
        </form>
      )}
    </article>
  );
}
