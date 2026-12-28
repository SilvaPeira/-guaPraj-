import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, eq } from "drizzle-orm";
import { schema } from "@/db";
import { exigirLoja } from "@/lib/loja";
import { recursosDaLoja } from "@/lib/planos-app";
import { urlBase } from "@/lib/url";
import { linkDoApp } from "@/lib/qr";
import { linkCurto, urlLegivel } from "@/lib/dominio";
import { formatarReais } from "@/lib/validacao";
import BotaoAjuda from "@/components/BotaoAjuda";
import BotaoCopiar from "../marca/BotaoCopiar";
import CartazLoja from "@/components/CartazLoja";
import { dadosDoCartaz } from "@/lib/cartaz";
import MensagemPronta from "./MensagemPronta";
import { resultadoDoMes } from "@/lib/primeiros-passos";
import { agoraLocal } from "@/lib/tempo";
import { Indicador, Topo } from "@/components/ui";

export const metadata: Metadata = { title: "Divulgar" };

/** Guia para a loja trazer os clientes do WhatsApp para o app: link, mensagens prontas, cartaz e como vender planos. */
export default async function Divulgar() {
  const { loja, db } = await exigirLoja();
  const base = await urlBase();
  const { appProprio } = await recursosDaLoja(loja.id);
  // Com app próprio, o link abre direto a loja; sem ele, o cliente entra na AJTech e encontra a loja pelo endereço.
  const link = urlLegivel(appProprio && loja.slug ? linkDoApp(loja.slug, base) : `${base}/`);
  const curto = linkCurto(link);
  const [plano] = await db
    .select({ galoesMes: schema.planos.galoesMes, precoCentavos: schema.planos.precoCentavos })
    .from(schema.planos)
    .where(and(eq(schema.planos.lojaId, loja.id), eq(schema.planos.ativo, true)))
    .orderBy(asc(schema.planos.galoesMes))
    .limit(1);
  const exemploPlano = plano ? `${plano.galoesMes} galões por mês por ${formatarReais(plano.precoCentavos)}` : "4 galões por mês";
  const comoAchar = appProprio ? "" : `\nÉ só cadastrar seu endereço e escolher a ${loja.nome}.`;
  const n = loja.nome;
  const resultado = await resultadoDoMes(db, loja.id, agoraLocal().data.slice(0, 7));

  const cartaz = appProprio && loja.slug ? await dadosDoCartaz({ ...loja, slug: loja.slug }, base) : null;

  const mensagens = [
    {
      titulo: "Convite para pedir pelo app",
      quando: "Mande para seus clientes (lista de transmissão do WhatsApp) e repita de vez em quando.",
      texto: `Oi! Agora a ${n} tem app 💧\nVocê pede sua água e bebidas por lá: vê o preço, escolhe o horário da entrega e acompanha tudo, sem esperar resposta.${comoAchar}\n👉 ${link}`,
    },
    {
      titulo: "Resposta para quem pede pelo WhatsApp",
      quando: "Atenda o pedido normalmente e mande esta mensagem junto. Aos poucos o cliente acostuma.",
      texto: `Pedido anotado! 😊\nDa próxima vez, peça pelo nosso app: é mais rápido, você escolhe o horário e acompanha a entrega.${comoAchar}\n👉 ${link}`,
    },
    {
      titulo: "Oferta do plano mensal",
      quando: "Para quem compra toda semana ou a cada 15 dias: é o cliente ideal para assinar.",
      texto: `Que tal nunca mais ficar sem água? 💧\nNa ${n} você assina um plano (ex.: ${exemploPlano}) e a gente entrega no dia certo, sem você precisar pedir. Dá para pausar ou cancelar pelo app.\nVeja os planos: ${link}`,
    },
    {
      titulo: "Status do WhatsApp",
      quando: "Poste no status 2 ou 3 vezes por semana, de preferência com a foto do cartaz ou do seu produto.",
      texto: `💧 Peça sua água pelo app da ${n}!\nRápido, sem esperar resposta, com entrega no horário que você escolher.\n${curto}`,
    },
    {
      titulo: "Mensagem automática do WhatsApp Business",
      quando: "No WhatsApp Business: Ferramentas comerciais → Mensagem de saudação e Mensagem de ausência. Cole este texto nas duas.",
      texto: `Olá! Obrigado por falar com a ${n} 💧\nPara pedir mais rápido, use nosso app: ${link}\nLá você vê os preços, escolhe o horário e acompanha a entrega. Se preferir, responda aqui que a gente atende.`,
    },
  ];

  return (
    <>
      <Topo largo titulo="Divulgar" subtitulo="Traga seus clientes do WhatsApp para o app" voltar="/loja" acao={<BotaoAjuda slug="divulgar" titulo="Trazer os clientes do WhatsApp para o app" />} />
      <main className="conteudo largo">
        <section className="pilha gap-2" aria-label="Seu resultado este mês">
          <b>Seu resultado este mês</b>
          <div className="grid grid-cols-3 gap-2">
            <Indicador valor={String(resultado.pedidos)} rotulo="pedidos pelo app" icone="pedido" tom="azul" empilhado />
            <Indicador valor={String(resultado.clientes)} rotulo="clientes no app" icone="pessoas" tom="rio" empilhado />
            <Indicador valor={String(resultado.assinantes)} rotulo="assinantes" icone="calendario" tom="sucesso" empilhado />
          </div>
        </section>
        <section className="cartao-elevado pilha">
          <b className="font-titulo text-lg">Por que levar o cliente para o app?</b>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="pilha gap-1">
              <b className="text-sm">Para você</b>
              <ul className="list-disc pl-5 text-sm text-tinta-suave">
                <li>Menos mensagem para responder: o pedido chega pronto, com endereço, horário e pagamento.</li>
                <li>Nenhum pedido esquecido: tudo cai na agenda do dia e você recebe o aviso.</li>
                <li>Planos mensais garantem a venda todo mês, sem o cliente precisar lembrar.</li>
              </ul>
            </div>
            <div className="pilha gap-1">
              <b className="text-sm">Para o cliente</b>
              <ul className="list-disc pl-5 text-sm text-tinta-suave">
                <li>Pede a qualquer hora, sem esperar resposta.</li>
                <li>Vê o preço antes e escolhe o horário da entrega.</li>
                <li>Paga por Pix, cartão ou na entrega e acompanha o pedido.</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="cartao-elevado pilha">
          <b>Seu link para os clientes</b>
          <p className="break-all font-semibold text-verde">{link}</p>
          {!appProprio && (
            <p className="text-sm text-tinta-suave">
              Este é o endereço da AJTech: o cliente cadastra o endereço dele e encontra a {n} na lista. Com o{" "}
              <Link href="/loja/plano" className="underline">
                plano Completo
              </Link>
              , o link abre direto a sua loja, com a sua marca, e você ganha o cartaz com QR code.
            </p>
          )}
          {loja.status !== "aprovada" && <p className="aviso-info text-sm">Sua loja ainda está em análise: comece a divulgar assim que for aprovada.</p>}
          <div className="flex flex-wrap gap-2">
            <BotaoCopiar texto={link} />
          </div>
        </section>

        <section className="pilha" aria-labelledby="plano-semana">
          <h2 id="plano-semana" className="font-titulo text-lg font-bold">
            Sua primeira semana, passo a passo
          </h2>
          <ol className="cartao pilha list-decimal pl-9 text-sm">
            <li>
              <b>Dia 1:</b> mande o <i>convite</i> abaixo para seus clientes. Use uma lista de transmissão (só chega para quem salvou o seu número) ou mande nos
              grupos do bairro.
            </li>
            <li>
              <b>Dia 1:</b> cole a <i>mensagem automática</i> no WhatsApp Business e poste no <i>status</i>.
            </li>
            <li>
              <b>Todo dia:</b> quem pedir pelo WhatsApp, atenda e mande a <i>resposta</i> com o link. Peça para o entregador avisar na porta: &ldquo;da próxima, pede
              pelo app&rdquo;.
            </li>
            <li>
              <b>Dia 3:</b> para quem compra toda semana, mande a <i>oferta do plano</i>.
            </li>
            <li>
              <b>Sempre:</b> deixe o QR code no balcão e no caminhão. Quem vê, testa.
            </li>
          </ol>
        </section>

        <section className="pilha" aria-labelledby="mensagens">
          <h2 id="mensagens" className="font-titulo text-lg font-bold">
            Mensagens prontas
          </h2>
          {mensagens.map((m) => (
            <MensagemPronta key={m.titulo} {...m} />
          ))}
        </section>

        <section id="planos" className="cartao-elevado pilha scroll-mt-4">
          <b className="font-titulo text-lg">Como vender o primeiro plano</b>
          <ul className="list-disc pl-5 text-sm text-tinta-suave">
            <li>
              <b className="text-tinta">Comece por quem já compra sempre.</b> Quem pede 1 galão por semana já gasta o equivalente a 4 por mês: o plano só organiza isso.
            </li>
            <li>
              <b className="text-tinta">Fale de tranquilidade, não de preço.</b> &ldquo;Você nunca mais fica sem água e não precisa lembrar de pedir.&rdquo;
            </li>
            <li>
              <b className="text-tinta">Dê um motivo para começar agora.</b> Um plano com preço um pouco menor que o avulso, ou um desconto no primeiro mês, ajuda a
              decidir. Você ajusta o preço em Planos.
            </li>
            <li>
              <b className="text-tinta">Mostre que é sem amarra.</b> O cliente pausa, pula uma entrega ou cancela pelo próprio app.
            </li>
            <li>
              <b className="text-tinta">Depois que assina, é com o app.</b> As entregas entram sozinhas na sua agenda todo mês.
            </li>
          </ul>
          <Link href="/loja/planos" className="botao-peq self-start">
            {plano ? "Ver meus planos" : "Criar meu primeiro plano"}
          </Link>
        </section>

        <section className="cartao-elevado pilha">
          <b className="font-titulo text-lg">Cartaz e QR code</b>
          {cartaz ? (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              {/* Miniatura: só para ver como fica (os textos já estão na tela do cartaz). */}
              <a href="/loja/marca/cartaz" target="_blank" rel="noopener" aria-label="Ver o cartaz" className="block w-44 flex-none self-center overflow-hidden rounded-lg border border-borda shadow-md">
                <div aria-hidden="true" inert>
                  <CartazLoja d={cartaz} />
                </div>
              </a>
              <div className="pilha">
                <p className="text-sm text-tinta-suave">
                  Já vem pronto, com as cores do seu app{cartaz.planos.length ? ", os seus primeiros planos" : ""} e o QR code. Imprima e cole no balcão, na parede e no
                  caminhão.
                </p>
                {!cartaz.planos.length && <p className="text-sm text-tinta-suave">Crie um plano mensal e ele aparece no cartaz com o preço.</p>}
                <div className="flex flex-wrap gap-2">
                  <a className="botao-peq" href="/loja/marca/cartaz" target="_blank" rel="noopener">
                    Imprimir cartaz
                  </a>
                  <a className="botao-peq-sec" href="/loja/marca/qr" download={`qrcode-${loja.slug}.png`}>
                    Baixar QR code
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <>
              <p className="text-sm text-tinta-suave">O cartaz com o QR code do seu app vem com o plano Completo.</p>
              <Link href="/loja/plano" className="botao-peq-sec self-start">
                Ver planos
              </Link>
            </>
          )}
        </section>
      </main>
    </>
  );
}
