import Link from "next/link";
import type { ReactNode } from "react";
import BotaoInstalar from "@/components/BotaoInstalar";
import { IconeMarca } from "@/components/ui";
import { taxaPlataforma } from "@/lib/mercadopago";
import { textoAdicional, textoLimite, type PlanoApp } from "@/lib/planos-app";
import { linkWhatsApp } from "@/lib/telefone";
import type { LojaVitrine } from "@/lib/vitrine";
import CalculadoraSite from "./CalculadoraSite";
import CartazModelo from "./CartazModelo";

// Site público da AJTech: apresenta o serviço para clientes e distribuidoras.

const brl = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: c % 100 ? 2 : 0 });

/** Quando o admin ainda não cadastrou planos, mostra os do documento. */
const PLANOS_PADRAO = [
  { id: "e", nome: "Essencial", precoCentavos: 4490, descricao: "Pedidos, assinaturas e pagamento pelo app (Pix e cartão).", limiteAssinantes: 250, adicionalPercentual: 5, limiteEntregadores: 3, pagamentoOnline: true, produtosExtras: true, appProprio: false },
  { id: "c", nome: "Completo", precoCentavos: 9990, descricao: "Tudo do Essencial, sem limites, e o app próprio com a marca da sua loja.", limiteAssinantes: null, adicionalPercentual: null, limiteEntregadores: null, pagamentoOnline: true, produtosExtras: true, appProprio: true },
];

// Só o que o app já faz hoje.
const PARA_CLIENTES = [
  { titulo: "Compare antes de escolher", texto: "Preço do galão, planos, taxa de entrega, distância e avaliação das lojas que atendem o seu endereço." },
  { titulo: "Plano mensal ou pedido avulso", texto: "Assine e receba nos dias combinados, ou peça só quando precisar." },
  { titulo: "O plano se adapta a você", texto: "Pule uma entrega, mude o dia, troque de plano, pause na viagem ou cancele, tudo pelo app." },
  { titulo: "Acompanhe o pedido", texto: "Veja quando foi confirmado, quando saiu para entrega e quem é o entregador, com nome e foto. Ligue os avisos no celular." },
  { titulo: "Entrega ou retirada", texto: "Escolha o dia e o horário entre os que a loja oferece. Na retirada, um código confirma que o pedido é seu." },
  { titulo: "Mais do que água", texto: "Gás, bebidas, gelo e retornáveis, conforme o catálogo de cada distribuidora." },
];

const gruposDistribuidora = (taxaTexto: string | null) => [
  {
    titulo: "Venda mais",
    recursos: [
      { titulo: "Assinaturas recorrentes", texto: "O cliente escolhe o plano e a agenda; o app gera as entregas e a cobrança do mês. Crie os planos com um toque, a partir do preço do seu galão." },
      { titulo: "Catálogo completo", texto: "Água, gás, bebidas e gelo com foto, preço, fardo ou caixa, retornáveis e controle de estoque." },
      { titulo: "App próprio (plano Completo)", texto: "Site com seu nome, logo e cores, só com a sua loja. O cliente instala no celular ou no computador, sem Play Store nem App Store." },
    ],
  },
  {
    titulo: "Entregue sem confusão",
    recursos: [
      { titulo: "Agenda do dia pronta", texto: "Entregas por horário, com mapa, Waze e WhatsApp do cliente. Confirme tudo em lote." },
      { titulo: "Entregadores com rota", texto: "Cada um vê as próprias entregas no celular, na ordem da rota, e abre tudo no Google Maps." },
      { titulo: "Suas regras de entrega", texto: "Defina o raio, a taxa, os dias, os horários e quantas entregas cabem em cada um." },
    ],
  },
  {
    titulo: "Receba e controle",
    recursos: [
      { titulo: "Pix e cartão", texto: `O dinheiro cai direto na sua conta Mercado Pago. Pedido pago fica marcado sozinho.${taxaTexto ? ` Taxa de ${taxaTexto} só na venda avulsa paga pelo app; nos planos você recebe 100%.` : ""}` },
      { titulo: "Controle de cascos", texto: "Saiba quantos vasilhames estão na loja e com cada cliente, com empréstimo, aluguel, prazo e cobrança." },
      { titulo: "Financeiro e avaliações", texto: "Recebido no mês, a receber, ticket médio e a nota dos seus clientes, com espaço para você responder." },
    ],
  },
];

type PlanoVitrine = Pick<PlanoApp, "id" | "nome" | "precoCentavos" | "descricao" | "limiteAssinantes" | "adicionalPercentual" | "limiteEntregadores" | "pagamentoOnline" | "produtosExtras" | "appProprio">;

export default function SiteAguaPraja({
  planos,
  suporte,
  lojas,
  cidades,
}: {
  planos: PlanoVitrine[];
  suporte: string | null;
  lojas: LojaVitrine[];
  /** Cidades atendidas (painel admin). */
  cidades: string[];
}) {
  const vitrine = planos.length ? planos : PLANOS_PADRAO;
  // Taxa da AJTech na venda avulsa paga pelo app (ex.: "2%"); planos ficam 100% com a loja.
  const taxa = taxaPlataforma(10000) / 100;
  const taxaTexto = taxa > 0 ? `${taxa.toLocaleString("pt-BR")}%` : null;
  // Destaque: o plano com app próprio (ou o segundo).
  const destaque = vitrine.find((p) => p.appProprio)?.id ?? (vitrine.length > 1 ? vitrine[1].id : null);
  return (
    <div className="bg-white">
      {/* Topo */}
      <header className="bg-floresta text-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-3 gap-y-3 px-4 py-5 md:py-6">
          {/* Marca maior que o título da página (34/48 px): 40 px no celular, 60 px no computador. */}
          <span className="flex items-center gap-3 font-titulo font-extrabold">
            <IconeMarca className="size-11 md:size-16" />
            <span className="flex flex-col leading-none">
              <span className="text-[40px] tracking-tight md:text-[60px]">AJTech</span>
              <span className="mt-1.5 text-[13px] font-semibold tracking-wide text-white/80 md:text-[16px]">Tecnologia que conecta</span>
            </span>
          </span>
          <nav className="flex items-center gap-4 text-sm font-semibold">
            <a href="#calcular" className="hidden hover:underline sm:inline">
              Calcular consumo
            </a>
            <a href="#distribuidoras" className="hidden hover:underline sm:inline">
              Para distribuidoras
            </a>
            <a href="#planos" className="hidden hover:underline sm:inline">
              Planos
            </a>
            <Link href="/como-funciona" className="hover:underline">
              Como funciona
            </Link>
            <a href="#quem-somos" className="hidden hover:underline sm:inline">
              Quem somos
            </a>
            <Link href="/entrar" className="rounded-full bg-white px-4 py-2 text-floresta">
              Entrar
            </Link>
          </nav>
        </div>

        <div className="mx-auto grid max-w-5xl gap-8 px-4 pb-16 pt-8 md:grid-cols-[1.2fr_1fr] md:items-center md:pt-14">
          <div>
            {cidades.length > 0 && <p className="mb-3 inline-block rounded-full bg-white/10 px-3 py-1 text-sm text-hero-texto">{cidades.join(" · ")}</p>}
            <h1 className="text-[34px] font-extrabold leading-tight md:text-5xl">
              Água na sua porta,
              <br />
              no dia certo.
            </h1>
            <p className="mt-4 max-w-lg text-lg leading-relaxed text-hero-texto">
              Assine um plano com a distribuidora do seu bairro, escolha o dia e o horário, e nunca mais fique sem galão. Bebidas e gelo vão na mesma entrega.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <a href="#calcular" className="rounded-full bg-white px-6 py-3.5 text-center font-bold text-floresta">
                Calcular meu consumo
              </a>
              <a href="#distribuidoras" className="rounded-full border-2 border-white/60 px-6 py-3.5 text-center font-bold text-white">
                Sou distribuidora
              </a>
            </div>
            {/* App da AJTech na tela inicial (some quando já está instalado). */}
            <div className="mt-3 sm:max-w-md">
              <BotaoInstalar
                nome="AJTech"
                classe="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border-2 border-white/60 px-6 py-3.5 text-center font-bold text-white"
              />
            </div>
          </div>
          <div className="rounded-3xl bg-white/10 p-5">
            <div className="rounded-2xl bg-white p-4 text-tinta shadow-lg">
              <p className="text-sm text-tinta-suave">Seu plano</p>
              <p className="font-titulo text-2xl font-bold">12 galões/mês</p>
              <p className="mt-1 text-sm">Toda segunda e quinta, às 9h</p>
              <div className="mt-3 flex items-center justify-between rounded-xl bg-verde-claro px-3 py-2 text-sm">
                <span>Próxima entrega</span>
                <b className="text-verde">Amanhã · 9h</b>
              </div>
              <div className="mt-2 flex items-center justify-between rounded-xl bg-rio-claro px-3 py-2 text-sm">
                <span>Família de 4 pessoas</span>
                <b className="text-rio-esc">≈ 10 L/dia</b>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Calculadora + distribuidoras */}
      <section id="calcular" className="scroll-mt-4">
        <div className="mx-auto max-w-5xl px-4 py-14">
          <p className="text-sm font-bold uppercase tracking-wide text-rio">Calcule em 10 segundos</p>
          <h2 className="mb-2 mt-1 text-3xl font-bold">Quanta água sua família usa?</h2>
          <p className="mb-8 text-tinta-suave">Conte quem mora na casa e veja na hora o plano certo em cada distribuidora.</p>
          <CalculadoraSite lojas={lojas} />
        </div>
      </section>

      {/* Clientes */}
      <Secao id="clientes" chapeu="Para você" titulo="Simples como deve ser">
        <div className="grid gap-4 md:grid-cols-3">
          <Passo n={1} titulo="Calcule o consumo" texto="Diga quem mora na casa e o app mostra quantos galões vocês usam por mês." />
          <Passo n={2} titulo="Escolha a distribuidora" texto="Veja as lojas que entregam no seu endereço, com preço, plano e avaliação." />
          <Passo n={3} titulo="Receba no dia combinado" texto="Dia e horário fixos. Pode pular, mudar o dia ou pedir um galão extra quando quiser." />
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Selo titulo="Sem ficar sem água" texto="Lembrete na véspera e entrega garantida no seu horário." />
          <Selo titulo="Pague como preferir" texto="Pix, cartão pelo app ou na entrega." />
          <Selo titulo="Lojas verificadas" texto="Água com selo fiscal do Pará e vasilhame dentro da validade." />
          <Selo titulo="Bebidas junto" texto="Refrigerante, gelo e polpas na mesma entrega (18+ para álcool)." />
        </div>
        <h3 className="mt-12 text-2xl font-bold">Tudo o que você faz pelo app</h3>
        <p className="mt-1 text-tinta-suave">Grátis para o cliente, no celular ou no computador.</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PARA_CLIENTES.map((r) => (
            <Recurso key={r.titulo} {...r} borda />
          ))}
        </div>
        <Link href="/como-funciona#videos-cliente" className="mt-6 inline-block rounded-full border-2 border-verde px-6 py-3.5 font-bold text-verde">
          ▶ Ver como pedir e assinar
        </Link>
      </Secao>

      {/* Distribuidoras */}
      <section id="distribuidoras" className="bg-fundo">
        <div className="mx-auto max-w-5xl px-4 py-14">
          <p className="text-sm font-bold uppercase tracking-wide text-terra">Para distribuidoras</p>
          <h2 className="mt-1 text-3xl font-bold">Receita garantida no começo do mês</h2>
          <p className="mt-3 max-w-2xl text-lg text-tinta-suave">
            Troque o vaivém do WhatsApp por assinantes com dia e horário marcados. Uma loja com 100 assinantes de R$ 300 tem R$ 30 mil por mês previstos — e sabe exatamente
            quanto separar para cada dia.
          </p>
          {gruposDistribuidora(taxaTexto).map((g) => (
            <div key={g.titulo} className="mt-10">
              <h3 className="text-2xl font-bold">{g.titulo}</h3>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {g.recursos.map((r) => (
                  <Recurso key={r.titulo} {...r} />
                ))}
              </div>
            </div>
          ))}
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/entrar?para=loja" className="inline-block rounded-full bg-verde px-6 py-3.5 font-bold text-white">
              Cadastrar minha distribuidora
            </Link>
            <Link href="/como-funciona" className="inline-block rounded-full border-2 border-verde px-6 py-3.5 font-bold text-verde">
              ▶ Ver vídeos de como funciona
            </Link>
          </div>
        </div>
      </section>

      {/* Divulgação: o cartaz que a loja imprime */}
      <Secao id="divulgacao" chapeu="Material de divulgação" titulo="O cartaz da sua distribuidora já sai pronto">
        <div className="grid gap-8 md:grid-cols-2 md:items-center">
          <div>
            <CartazModelo />
            <p className="mt-3 text-center text-sm text-tinta-suave">Modelo de exemplo, com loja e preços fictícios. Toque para ver grande.</p>
          </div>
          <div className="flex flex-col gap-4">
            <p className="text-lg leading-relaxed text-tinta-suave">
              Imprima em A4 e cole no balcão, na parede e no caminhão. O cliente aponta a câmera do celular, abre o app da sua loja e faz o pedido.
            </p>
            <ul className="flex flex-col gap-2">
              <Item>Seu nome, sua logo e as cores do seu app</Item>
              <Item>Até 3 planos mensais, com o preço e a economia</Item>
              <Item>QR code que abre direto a sua loja</Item>
              <Item>Mudou o preço? O cartaz se atualiza, é só imprimir de novo</Item>
            </ul>
            <p className="rounded-2xl bg-verde-claro px-4 py-3 text-sm">
              O cartaz e o QR code vêm com o app próprio. As <b>mensagens prontas para WhatsApp</b> (convite, resposta, oferta de plano, status e mensagem automática) são
              para todas as lojas.
            </p>
            <a href="/modelo-cartaz" className="rounded-full border-2 border-verde px-6 py-3.5 text-center font-bold text-verde">
              Ver o cartaz em tamanho grande
            </a>
          </div>
        </div>
      </Secao>

      {/* Planos */}
      <Secao id="planos" chapeu="Planos para distribuidoras" titulo="Teste grátis por 30 dias, com implantação assistida. Depois, escolha o seu plano.">
        <p className="-mt-3 text-tinta-suave">Para o cliente, a AJTech é sempre gratuita.</p>
        <div className="mt-5 rounded-3xl border-2 border-verde bg-verde-claro px-5 py-5 md:flex md:items-center md:gap-6">
          <div className="md:flex-1">
            <span className="inline-block rounded-full bg-verde px-3 py-1 text-xs font-bold text-white">Incluso no teste grátis</span>
            <h3 className="mt-2 text-lg font-bold">Implantação assistida: nossa equipe configura a sua distribuidora com você</h3>
            <p className="mt-1 text-sm text-tinta-suave">
              Nos 30 dias de teste, um especialista da AJTech acompanha os cadastros iniciais, sem custo adicional, para a sua loja começar a vender com tudo
              certo desde o primeiro dia.
            </p>
            <ul className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
              <Item>Catálogo de produtos, preços e retornáveis</Item>
              <Item>Área de entrega, horários e formas de pagamento</Item>
              <Item>Planos de assinatura para os seus clientes</Item>
              <Item>Equipe de entregadores e primeiros pedidos</Item>
            </ul>
          </div>
          {suporte && (
            <a
              href={linkWhatsApp(suporte, "Olá! Quero cadastrar minha distribuidora na AJTech com a implantação assistida.")}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-block shrink-0 rounded-full border-2 border-verde px-5 py-3 text-center font-bold text-verde md:mt-0"
            >
              Agendar minha implantação
            </a>
          )}
        </div>
        {taxaTexto && (
          <p className="mt-3 rounded-2xl bg-verde-claro px-4 py-3 text-sm">
            <b>Vendas avulsas pagas pelo app:</b> taxa de {taxaTexto} por venda, descontada automaticamente pelo Mercado Pago. <b>Planos dos seus clientes:</b> você recebe
            100%. Venda paga na entrega (dinheiro, Pix na sua chave ou maquininha) não tem taxa.
          </p>
        )}
        <div className="mb-6" />
        <div className={`grid gap-4 ${vitrine.length >= 3 ? "md:grid-cols-3" : vitrine.length === 2 ? "md:grid-cols-2" : ""}`}>
          {vitrine.map((p) => {
            const top = p.id === destaque;
            return (
              <article key={p.id} className={`flex flex-col rounded-3xl border-2 p-6 ${top ? "border-verde shadow-lg" : "border-borda"}`}>
                {top && <span className="mb-2 self-start rounded-full bg-verde px-3 py-1 text-xs font-bold text-white">{p.appProprio ? "Com app próprio" : "Mais escolhido"}</span>}
                <h3 className="text-xl font-bold">{p.nome}</h3>
                <p className="mt-2">
                  <b className="font-titulo text-4xl">{p.precoCentavos ? brl(p.precoCentavos) : "R$ 0"}</b>
                  <span className="text-tinta-suave">/mês</span>
                </p>
                {p.descricao && <p className="mt-2 text-sm text-tinta-suave">{p.descricao}</p>}
                <ul className="mt-4 flex flex-1 flex-col gap-2 text-sm">
                  <Item>{textoLimite(p.limiteAssinantes, "assinante", "assinantes")}</Item>
                  {textoAdicional(p) && <Item>{textoAdicional(p)}</Item>}
                  <Item>{textoLimite(p.limiteEntregadores, "entregador", "entregadores")}</Item>
                  <Item>Pedidos avulsos, agenda e cascos</Item>
                  <Item off={!p.pagamentoOnline}>Cliente paga pelo app (Pix e cartão)</Item>
                  <Item off={!p.produtosExtras}>Bebidas, gelo e polpas no catálogo</Item>
                  <Item off={!p.appProprio}>App próprio com a marca da sua loja</Item>
                </ul>
                <Link href="/entrar?para=loja" className={`mt-6 rounded-full px-5 py-3 text-center font-bold ${top ? "bg-verde text-white" : "border-2 border-verde text-verde"}`}>
                  Começar
                </Link>
              </article>
            );
          })}
        </div>
      </Secao>

      {/* Perguntas */}
      <section className="bg-fundo">
        <div className="mx-auto max-w-3xl px-4 py-14">
          <h2 className="text-3xl font-bold">Perguntas frequentes</h2>
          <div className="mt-6 flex flex-col gap-3">
            <Pergunta p="Quanto custa para o cliente?" r="Nada. O cliente paga só a água e os produtos, pelo preço da distribuidora." />
            <Pergunta p="Posso mudar o dia ou pular uma entrega?" r="Sim. No app você pula uma entrega, muda o dia e o horário, troca de plano ou cancela quando quiser." />
            <Pergunta p="E se eu precisar de mais água no mês?" r="Peça um galão extra pelo app, pelo mesmo preço do seu plano." />
            <Pergunta p="Vou viajar. Posso pausar o plano?" r="Sim. Pause pelo app e reative quando voltar: enquanto estiver pausado, não há entregas nem cobranças novas. Os galões que sobrarem do mês pago viram saldo, até o limite definido pela loja." />
            <Pergunta p="E se eu não tiver o vasilhame?" r="Depende da distribuidora: algumas vendem o casco, emprestam ou alugam. As opções aparecem na hora do pedido." />
            <Pergunta p="Como a distribuidora recebe?" r={`Na entrega (Pix ou dinheiro) ou pelo app com Pix e cartão, direto na conta Mercado Pago da loja.${taxaTexto ? ` Na venda avulsa paga pelo app, a AJTech fica com ${taxaTexto}; nos planos, a loja recebe 100%.` : ""}`} />
            <Pergunta p="Vocês ajudam a configurar a distribuidora?" r="Sim. A implantação assistida está inclusa nos 30 dias de teste grátis: nossa equipe acompanha os cadastros iniciais (produtos e preços, área e horários de entrega, formas de pagamento, planos de assinatura e entregadores), sem custo adicional." />
            <Pergunta p="Preciso instalar algo?" r="Não. O app abre no navegador do celular e pode ser instalado na tela inicial, sem loja de aplicativos." />
          </div>
        </div>
      </section>

      {/* Quem somos */}
      <Secao id="quem-somos" chapeu="Quem somos" titulo="Feito em Canaã dos Carajás, para quem compra galão toda semana">
        <div className="grid gap-8 md:grid-cols-[1.3fr_1fr]">
          <div className="flex flex-col gap-4 text-lg leading-relaxed text-tinta-suave">
            <p>
              A <b className="text-tinta">AJTech</b> é um aplicativo que organiza a compra de água em galão de 20 litros. A família assina um plano com a distribuidora do
              bairro e recebe no dia e no horário combinados. A distribuidora ganha agenda, rota, controle de cascos e cobrança no mesmo lugar.
            </p>
            <p>
              Nascemos em Canaã dos Carajás (PA), onde muitas famílias não bebem a água da rede e comprar galão ainda é feito no improviso: ligação, mensagem, espera e,
              às vezes, a casa sem água. Começamos por Canaã e Parauapebas e queremos chegar a toda cidade que compra galão.
            </p>
            <p>
              <b className="text-tinta">Não vendemos água.</b> Quem vende e entrega é a distribuidora da sua cidade, com o preço dela. A AJTech é a tecnologia que liga as
              duas pontas: para o cliente é sempre gratuito, e a loja paga uma mensalidade pelo sistema.
            </p>
          </div>
          <div className="flex flex-col gap-3">
            <Selo titulo="Para as famílias" texto="Calcular o consumo, escolher a loja, assinar, pular ou mudar a entrega e pagar como preferir." />
            <Selo titulo="Para as distribuidoras" texto="Assinantes com dia marcado, agenda pronta, entregadores, Pix e cartão e app com a marca da loja." />
            <Selo titulo="Quem está por trás" texto="José da Silva Pereira, fundador, que mora na região e conhece o problema de perto." />
            {suporte && (
              <a
                href={linkWhatsApp(suporte, "Olá! Quero conhecer a AJTech.")}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full bg-verde px-6 py-3.5 text-center font-bold text-white"
              >
                Fale com a gente no WhatsApp
              </a>
            )}
          </div>
        </div>
      </Secao>

      {/* Rodapé */}
      <footer className="bg-floresta text-hero-texto">
        <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-10 sm:flex-row sm:items-center sm:justify-between">
          <span className="flex items-center gap-2 font-titulo text-lg font-extrabold text-white">
            <IconeMarca tamanho={22} />
            AJTech · <span className="font-semibold text-hero-texto">Tecnologia que conecta</span>
          </span>
          <nav className="flex flex-wrap gap-4 text-sm">
            <a href="#quem-somos" className="hover:underline">
              Quem somos
            </a>
            <Link href="/termos" className="hover:underline">
              Termos e privacidade
            </Link>
            {suporte && (
              <a href={linkWhatsApp(suporte, "Olá! Quero saber mais sobre a AJTech.")} target="_blank" rel="noopener noreferrer" className="hover:underline">
                Fale conosco no WhatsApp
              </a>
            )}
            <Link href="/entrar" className="hover:underline">
              Entrar
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

function Secao({ id, chapeu, titulo, children }: { id: string; chapeu: string; titulo: string; children: ReactNode }) {
  return (
    <section id={id}>
      <div className="mx-auto max-w-5xl px-4 py-14">
        <p className="text-sm font-bold uppercase tracking-wide text-rio">{chapeu}</p>
        <h2 className="mb-8 mt-1 text-3xl font-bold">{titulo}</h2>
        {children}
      </div>
    </section>
  );
}

function Passo({ n, titulo, texto }: { n: number; titulo: string; texto: string }) {
  return (
    <div className="rounded-3xl bg-fundo p-6">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-verde font-titulo font-bold text-white">{n}</span>
      <h3 className="mt-4 text-lg font-bold">{titulo}</h3>
      <p className="mt-1 text-tinta-suave">{texto}</p>
    </div>
  );
}

function Selo({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div className="flex gap-3 rounded-2xl border border-borda p-4">
      <Check />
      <div>
        <b>{titulo}</b>
        <p className="text-sm text-tinta-suave">{texto}</p>
      </div>
    </div>
  );
}

function Recurso({ titulo, texto, borda = false }: { titulo: string; texto: string; borda?: boolean }) {
  return (
    <div className={`rounded-3xl bg-white p-6 ${borda ? "border border-borda" : "shadow-sm"}`}>
      <h4 className="text-lg font-bold">{titulo}</h4>
      <p className="mt-1 text-tinta-suave">{texto}</p>
    </div>
  );
}

function Item({ children, off = false }: { children: ReactNode; off?: boolean }) {
  return (
    <li className={`flex items-start gap-2 ${off ? "text-tinta-suave line-through decoration-1 opacity-60" : ""}`}>
      {off ? <span className="mt-0.5 h-5 w-5 flex-none text-center">–</span> : <Check />}
      {children}
    </li>
  );
}

function Check() {
  return (
    <svg className="mt-0.5 flex-none text-verde" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}

function Pergunta({ p, r }: { p: string; r: string }) {
  return (
    <details className="rounded-2xl bg-white p-4">
      <summary className="cursor-pointer font-semibold">{p}</summary>
      <p className="mt-2 text-tinta-suave">{r}</p>
    </details>
  );
}
