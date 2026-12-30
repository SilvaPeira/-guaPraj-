import "server-only";
import { and, asc, eq, isNull } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { podeVender, tipoLiberado } from "./catalogo";
import { garantirContrasteComBranco, temaDaLoja } from "./cores";
import { aceitaOnline } from "./mercadopago";
import { recursosDaLoja } from "./planos-app";
import { linkBonito, linkDoApp, qrSvg } from "./qr";
import { frequenciaTexto } from "./simulador";
import { formatarTelefone } from "./telefone";
import { agoraLocal, DIAS_CURTOS } from "./tempo";
import { textoEntregaPlano } from "./texto-entrega";
import { formatarReais } from "./validacao";

type Loja = typeof schema.lojas.$inferSelect;
export type IconeCartaz = "relogio" | "mapa" | "cartao" | "garrafa" | "gas" | "celular";

/** Cores que o banco dá à loja nova: sozinhas, não são uma escolha da loja. */
const COR_INICIAL = { primaria: "#1b6b47", escura: "#0e3b2c" };
const COR_AJTECH = { primaria: "#1d5fd1", escura: "#1a4fc4" };

/** A loja já salvou o visual em "Meu app"? (ao salvar, a cor de destaque sempre é gravada) */
export function escolheuCores(l: Pick<Loja, "corPrimaria" | "corEscura" | "personalizacao">): boolean {
  return !!l.personalizacao?.corDestaque || l.corPrimaria !== COR_INICIAL.primaria || l.corEscura !== COR_INICIAL.escura;
}

/** Tema do cartaz: as cores, a fonte e os cantos do app da loja; sem escolha, o azul da AJTech. */
function temaDoCartaz(l: Loja) {
  const p = l.personalizacao ?? {};
  const cores = escolheuCores(l) ? { primaria: l.corPrimaria, escura: l.corEscura } : COR_AJTECH;
  return {
    tema: temaDaLoja({ corPrimaria: cores.primaria, corEscura: cores.escura, corDestaque: p.corDestaque ?? cores.primaria, fonte: p.fonte, cantos: p.cantos }),
    corQr: garantirContrasteComBranco(cores.escura),
  };
}

/** "R$ 108" quando é redondo, para o preço caber grande. */
const reais = (c: number) => formatarReais(c).replace(/,00$/, "");

/** [1..6] → "Seg a Sáb"; dias soltos → "Seg, Qua, Sex". A semana começa na segunda. */
export function textoDias(dias: number[]): string {
  const d = [...new Set(dias)].map((x) => (x + 6) % 7).sort((a, b) => a - b);
  const nome = (x: number) => DIAS_CURTOS[(x + 1) % 7];
  if (d.length === 7) return "Todos os dias";
  if (d.length > 2 && d[d.length - 1] - d[0] === d.length - 1) return `${nome(d[0])} a ${nome(d[d.length - 1])}`;
  return d.map(nome).join(", ");
}

/** Tudo o que o cartaz mostra, vindo do cadastro da loja. A loja precisa ter endereço (slug). */
export async function dadosDoCartaz(loja: Loja & { slug: string }, base: string) {
  const db = await getDb();
  const [planos, produtos, online, recursos] = await Promise.all([
    // Mesma ordem do app: do menor para o maior.
    db
      .select()
      .from(schema.planos)
      .where(and(eq(schema.planos.lojaId, loja.id), eq(schema.planos.ativo, true)))
      .orderBy(asc(schema.planos.galoesMes)),
    db.select().from(schema.produtos).where(and(eq(schema.produtos.lojaId, loja.id), isNull(schema.produtos.excluidoEm))),
    aceitaOnline(loja.id),
    recursosDaLoja(loja.id),
  ]);
  const link = linkDoApp(loja.slug, base);
  const { tema, corQr } = temaDoCartaz(loja);

  const vende = (...tipos: string[]) => produtos.some((p) => tipos.includes(p.categoria) && podeVender(p) && tipoLiberado(p.categoria, loja));
  const bebidas = recursos.produtosExtras && vende("refrigerante", "suco", "alcoolica");
  const gelo = recursos.produtosExtras && vende("gelo");
  const mesma = loja.fazEntrega ? "na mesma entrega" : "no mesmo pedido";
  // Só o que a loja oferece de verdade.
  const quarta: { icone: IconeCartaz; titulo: string; texto: string } =
    bebidas || gelo
      ? { icone: "garrafa", titulo: bebidas && gelo ? "Bebidas e gelo" : bebidas ? "Bebidas" : "Gelo", texto: mesma }
      : vende("gas")
        ? { icone: "gas", titulo: "Gás de cozinha", texto: "peça pelo app também" }
        : { icone: "celular", titulo: "Fácil de usar", texto: "sem loja de aplicativos" };
  const vantagens: { icone: IconeCartaz; titulo: string; texto: string }[] = [
    { icone: "relogio", titulo: "Hora marcada", texto: "você escolhe o dia" },
    { icone: "mapa", titulo: "Acompanhe", texto: "o pedido pelo celular" },
    { icone: "cartao", titulo: "Pague fácil", texto: online ? "no app ou ao receber" : "ao receber o pedido" },
    quarta,
  ];

  const r = loja.regrasHorario;
  return {
    nome: loja.nome,
    logo: loja.logo ? `/l/${loja.slug}/logo?v=${loja.logo.length}` : null,
    tema,
    local: loja.fazEntrega ? `Entrega em ${loja.cidade}` : `Retire em ${loja.bairro}, ${loja.cidade}`,
    frase: loja.fazEntrega ? "Água na sua porta, sem esperar." : "Sua água separada, sem esperar.",
    vantagens,
    planos: planos.slice(0, 3).map((p) => {
      const galao = produtos.find((x) => x.id === p.produtoId) ?? produtos.find((x) => x.categoria === "agua_galao");
      const economia = galao ? galao.precoCentavos * p.galoesMes - p.precoCentavos : 0;
      return {
        id: p.id,
        titulo: `${p.galoesMes} ${p.galoesMes === 1 ? "galão" : "galões"}/mês`,
        frequencia: frequenciaTexto(p.galoesMes),
        preco: reais(p.precoCentavos),
        economia: economia > 0 ? reais(economia) : null,
      };
    }),
    maisPlanos: planos.length > 3,
    taxaPlano: loja.taxaEntregaCentavos > 0 ? textoEntregaPlano(loja) : null,
    qr: await qrSvg(link, corQr),
    link: linkBonito(link),
    whatsapp: loja.telefone && loja.personalizacao?.mostrarWhatsapp !== false ? formatarTelefone(loja.telefone) : null,
    horario: `${textoDias(r.dias)}, das ${r.abre} às ${r.fecha}`,
    dataPrecos: agoraLocal().data.split("-").reverse().join("/"),
  };
}
export type DadosCartaz = Awaited<ReturnType<typeof dadosDoCartaz>>;

/** Cartaz de exemplo do site: loja e preços fictícios. O QR code leva para o "Como funciona" da AJTech. */
export async function cartazModelo(base: string): Promise<DadosCartaz> {
  const raiz = (process.env.APP_URL || base).replace(/\/$/, "");
  const cores = { corPrimaria: "#1d6a8a", corEscura: "#134b63" };
  // Galão avulso de R$ 10 no exemplo.
  const plano = (galoes: number, preco: number) => ({
    id: `modelo-${galoes}`,
    titulo: `${galoes} galões/mês`,
    frequencia: frequenciaTexto(galoes),
    preco: reais(preco * 100),
    economia: reais((galoes * 10 - preco) * 100),
  });
  return {
    nome: "Sua Distribuidora",
    logo: null,
    tema: temaDaLoja({ ...cores, corDestaque: "#b54e17" }),
    local: "Entrega na sua cidade",
    frase: "Água na sua porta, sem esperar.",
    vantagens: [
      { icone: "relogio", titulo: "Hora marcada", texto: "você escolhe o dia" },
      { icone: "mapa", titulo: "Acompanhe", texto: "o pedido pelo celular" },
      { icone: "cartao", titulo: "Pague fácil", texto: "no app ou ao receber" },
      { icone: "garrafa", titulo: "Bebidas e gelo", texto: "na mesma entrega" },
    ],
    planos: [plano(4, 36), plano(8, 70), plano(12, 102)],
    maisPlanos: false,
    taxaPlano: null,
    qr: await qrSvg(`${raiz}/como-funciona`, cores.corEscura),
    link: `${linkBonito(raiz)}/l/sua-loja`,
    whatsapp: "(00) 00000-0000",
    horario: "Seg a Sáb, das 08:00 às 18:00",
    dataPrecos: "exemplo",
  };
}
