import "server-only";
import { and, count, countDistinct, eq, gte, isNotNull, isNull, lte, ne } from "drizzle-orm";
import { schema } from "@/db";
import type { getDb } from "@/db";
import { contaDaLoja } from "@/lib/mercadopago";

type Db = Awaited<ReturnType<typeof getDb>>;
type Loja = typeof schema.lojas.$inferSelect;

export type Passo = {
  id: string;
  titulo: string;
  texto: string;
  href: string;
  acao: string;
  feito: boolean;
};

/**
 * Guia "Primeiros passos" da distribuidora: do cadastro até vender o primeiro plano.
 * Cada passo se marca sozinho pelos dados da loja (só Ajustes e Divulgar ficam guardados em lojas.guia).
 */
export async function passosDaLoja(db: Db, loja: Loja): Promise<Passo[]> {
  const [[produtos], [comFoto], [planos], [pedidosApp], [assinaturas], contaMp] = await Promise.all([
    db
      .select({ n: count() })
      .from(schema.produtos)
      .where(and(eq(schema.produtos.lojaId, loja.id), ne(schema.produtos.categoria, "casco"), isNull(schema.produtos.excluidoEm))),
    db
      .select({ n: count() })
      .from(schema.produtos)
      .where(and(eq(schema.produtos.lojaId, loja.id), isNotNull(schema.produtos.foto), isNull(schema.produtos.excluidoEm))),
    db.select({ n: count() }).from(schema.planos).where(and(eq(schema.planos.lojaId, loja.id), eq(schema.planos.ativo, true))),
    db.select({ n: count() }).from(schema.pedidos).where(and(eq(schema.pedidos.lojaId, loja.id), eq(schema.pedidos.origem, "avulso"))),
    db.select({ n: count() }).from(schema.assinaturas).where(eq(schema.assinaturas.lojaId, loja.id)),
    contaDaLoja(loja.id),
  ]);
  const guia = loja.guia ?? {};
  const aprovada = loja.status === "aprovada";

  return [
    {
      id: "cadastro",
      titulo: aprovada ? "Cadastro aprovado" : "Cadastro em análise",
      texto: aprovada
        ? "Sua loja foi conferida e pode aparecer para os clientes."
        : "Estamos conferindo seus dados e o selo fiscal da água. Avisamos no seu WhatsApp. Enquanto isso, siga os próximos passos.",
      href: "/loja/ajustes",
      acao: "Ver meus dados",
      feito: aprovada,
    },
    {
      id: "produtos",
      titulo: "Monte seu catálogo",
      texto: "Confira o preço do galão e cadastre o que mais você vende (gás, água mineral, gelo, bebidas). Produto com foto vende mais.",
      href: "/loja/produtos",
      acao: "Abrir catálogo",
      feito: produtos.n >= 2 || comFoto.n > 0,
    },
    {
      id: "ajustes",
      titulo: "Entrega e horários",
      texto: "Até onde você entrega, a taxa de entrega e os dias e horários em que atende. Confira e salve.",
      href: "/loja/ajustes",
      acao: "Conferir ajustes",
      feito: !!guia.ajustesConferidos,
    },
    {
      id: "pagamento",
      titulo: "Como você recebe",
      texto: "Cadastre sua chave Pix para o cliente pagar na entrega e, se quiser, conecte o Mercado Pago para receber pelo app.",
      href: "/loja/pagamentos",
      acao: "Configurar recebimento",
      feito: !!loja.pixChave || !!contaMp,
    },
    {
      id: "plano",
      titulo: "Crie seu plano de assinatura",
      texto: "Ex.: 4 galões por mês com entrega certa. O cliente paga por mês, você garante a venda e organiza as entregas da semana.",
      href: "/loja/planos",
      acao: "Criar plano",
      feito: planos.n > 0,
    },
    {
      id: "marca",
      titulo: "Coloque a cara da sua loja",
      texto: "Sua logo, suas cores e uma frase. É o que o cliente vê quando abre a sua loja.",
      href: "/loja/marca",
      acao: "Personalizar",
      feito: !!loja.logo,
    },
    {
      id: "divulgar",
      titulo: "Chame seus clientes para o app",
      texto: "Mensagens prontas para mandar no WhatsApp, texto para o status e o cartaz com QR code.",
      href: "/loja/divulgar",
      acao: "Ver como divulgar",
      feito: !!guia.divulgou,
    },
    {
      id: "pedido",
      titulo: "Primeiro pedido pelo app",
      texto: "Quando um cliente pedir pelo app, o pedido aparece na sua agenda e você recebe o aviso.",
      href: "/loja/divulgar",
      acao: "Dicas para o 1º pedido",
      feito: pedidosApp.n > 0,
    },
    {
      id: "assinatura",
      titulo: "Primeira assinatura vendida",
      texto: "O cliente assina, as entregas entram sozinhas na sua agenda todo mês.",
      href: "/loja/divulgar#planos",
      acao: "Como vender planos",
      feito: assinaturas.n > 0,
    },
  ];
}

/** Guarda um passo marcado na mão (Ajustes salvos, mensagem de divulgação copiada) ou se o guia está escondido. */
export async function marcarGuia(db: Db, loja: Loja, mudanca: Partial<NonNullable<Loja["guia"]>>) {
  const atual = loja.guia ?? {};
  if (Object.entries(mudanca).every(([k, v]) => atual[k as keyof typeof atual] === v)) return;
  await db
    .update(schema.lojas)
    .set({ guia: { ...atual, ...mudanca } })
    .where(eq(schema.lojas.id, loja.id));
}

/** Resultado do app no mês ("AAAA-MM"): pedidos feitos pelo app (fora as entregas dos planos), clientes diferentes e assinantes ativos. */
export async function resultadoDoMes(db: Db, lojaId: string, mes: string) {
  const [[pedidos], [assinantes]] = await Promise.all([
    db
      .select({ n: count(), clientes: countDistinct(schema.pedidos.clienteId) })
      .from(schema.pedidos)
      .where(
        and(
          eq(schema.pedidos.lojaId, lojaId),
          ne(schema.pedidos.origem, "plano"),
          ne(schema.pedidos.status, "cancelado"),
          gte(schema.pedidos.data, `${mes}-01`),
          lte(schema.pedidos.data, `${mes}-31`),
        ),
      ),
    db
      .select({ n: count() })
      .from(schema.assinaturas)
      .where(and(eq(schema.assinaturas.lojaId, lojaId), eq(schema.assinaturas.status, "ativa"))),
  ]);
  return { pedidos: pedidos.n, clientes: pedidos.clientes, assinantes: assinantes.n };
}
