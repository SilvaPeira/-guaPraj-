import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { schema } from "@/db";
import { exigirLoja } from "@/lib/loja";
import { assinantesDaLoja, calcularSituacao, entregadoresDaLoja, listarPlanosApp, textoLimite, type PlanoApp } from "@/lib/planos-app";
import { telefoneSuporte } from "@/lib/destino";
import { formatarReais } from "@/lib/validacao";
import { linkWhatsApp } from "@/lib/telefone";
import { Topo, Vazio } from "@/components/ui";
import { redirect } from "next/navigation";
import { ErroPagamento, modoPagamento } from "@/lib/mercadopago";
import { cobrarMensalidade, novoVencimento, processarPagamentoMensalidade, ultimaMensalidade, valorDoMes } from "@/lib/mensalidade";
import { urlBase } from "@/lib/url";

export const metadata: Metadata = { title: "Meu plano ÁguaPrajá" };

async function escolher(form: FormData) {
  "use server";
  const { loja, db } = await exigirLoja();
  const id = String(form.get("planoId") ?? "");
  const planos = await listarPlanosApp(true);
  const p = planos.find((x) => x.id === id);
  if (!p) return;
  // Plano pago só passa a valer quando o pagamento é registrado pelo ÁguaPrajá.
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

const dataBr = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

export default async function MeuPlano({ searchParams }: PageProps<"/loja/plano">) {
  const { loja } = await exigirLoja();
  const sp = await searchParams;
  // Voltou do Mercado Pago: confere o pagamento na hora (o aviso do Mercado Pago também chega, o que vier primeiro vale).
  if (sp.pagamento === "retorno" && typeof sp.payment_id === "string") {
    await processarPagamentoMensalidade(sp.payment_id).catch((e) => console.error("[mensalidade] retorno", e));
  }
  const ultima = sp.pagamento === "retorno" ? await ultimaMensalidade(loja.id) : null;
  const [todos, assinantes, entregadores] = await Promise.all([listarPlanosApp(), assinantesDaLoja(loja.id), entregadoresDaLoja(loja.id)]);
  const s = calcularSituacao(loja, todos);
  const disponiveis = todos.filter((p) => p.ativo);
  const suporte = telefoneSuporte();
  const aguardando = s.escolhido && s.vencido;
  const valorMes = valorDoMes(s);
  const podePagar = !!s.escolhido && valorMes > 0 && modoPagamento() !== "desligado";

  return (
    <>
      <Topo largo titulo="Meu plano ÁguaPrajá" subtitulo={loja.nome} voltar="/loja/ajustes" />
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
                href={linkWhatsApp(suporte, `Olá! Sou da ${loja.nome} e quero pagar o plano ${s.escolhido!.nome} do ÁguaPrajá (${formatarReais(s.valorCentavos)}/mês).`)}
                target="_blank"
                rel="noopener noreferrer"
              >
                {podePagar ? "Prefere combinar pelo WhatsApp?" : "Combinar o pagamento pelo WhatsApp"}
              </a>
            )}
          </div>
        )}

        <h2 className="titulo-secao mt-2">Planos</h2>
        {disponiveis.length === 0 ? (
          <Vazio>O ÁguaPrajá ainda está em fase de testes: tudo liberado, sem mensalidade.</Vazio>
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
