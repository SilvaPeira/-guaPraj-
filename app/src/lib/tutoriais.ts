/**
 * Central "Aprenda a usar" da distribuidora (/loja/ajuda): tutoriais curtos, passo a passo, por tarefa.
 * Cada tela do painel tem um "?" que abre o tutorial dela (BotaoAjuda).
 */

export type Tutorial = {
  slug: string;
  grupo: "comecando" | "operacao" | "vendendo";
  titulo: string;
  resumo: string;
  passos: string[];
  dicas?: string[];
  /** Tela do painel onde isso se faz. */
  href: string;
  acao: string;
};

export const GRUPOS: { id: Tutorial["grupo"]; titulo: string; texto: string }[] = [
  { id: "comecando", titulo: "Começando", texto: "Deixe a loja pronta para vender." },
  { id: "operacao", titulo: "Dia a dia", texto: "Pedidos, entregas, cascos e dinheiro." },
  { id: "vendendo", titulo: "Vendendo mais", texto: "Traga clientes e venda planos." },
];

export const TUTORIAIS: Tutorial[] = [
  // ───────── Começando ─────────
  {
    slug: "catalogo",
    grupo: "comecando",
    titulo: "Cadastrar produtos e preços",
    resumo: "O galão já vem cadastrado. Confira o preço e adicione o resto do que você vende.",
    passos: [
      "Abra Catálogo no menu.",
      "No “Galão de água 20 L”, toque em Editar para conferir o preço, a marca e colocar uma foto.",
      "Em “Adicionar produto”, escolha a categoria (gás, água mineral, gelo, bebidas…), escreva o nome, a marca e o preço.",
      "Coloque uma foto: o app recorta e diminui sozinho, pode ser tirada na hora com o celular.",
      "Bebida em vasilhame retornável? Marque Retornável e informe o preço só do líquido: quem entrega o casco vazio paga só o líquido.",
      "Quer controlar o estoque? Informe a quantidade: o app avisa quando estiver baixo e tira do catálogo quando esgotar.",
      "Acabou? Toque em “Marcar em falta”: o produto some para o cliente até você tocar em “Tenho de novo”.",
    ],
    dicas: ["Produto com foto vende mais. Use foto clara, com fundo limpo.", "Bebida alcoólica só aparece se você ligar “Vendo bebidas alcoólicas” em Ajustes."],
    href: "/loja/produtos",
    acao: "Abrir Catálogo",
  },
  {
    slug: "entrega-horarios",
    grupo: "comecando",
    titulo: "Configurar entrega e horários",
    resumo: "Até onde você entrega, quanto cobra e quando atende.",
    passos: [
      "Abra Ajustes no menu e desça até Atendimento.",
      "Marque se faz entrega, retirada na loja ou os dois.",
      "Informe o raio de entrega (em km, a partir da loja) e a taxa de entrega. Taxa 0 = entrega grátis.",
      "Em Funcionamento, marque os dias e o horário de abrir e fechar.",
      "Em “Horários que o cliente pode escolher”, decida se aceita pedido imediato (e em quanto tempo entrega), horário exato, e quantas entregas cabem em cada janela.",
      "Toque em Salvar ajustes.",
    ],
    dicas: [
      "Ligue “Confirmar os pedidos automaticamente” se não quiser confirmar um por um.",
      "A taxa de horário exato compensa sair da rota para atender num horário marcado.",
    ],
    href: "/loja/ajustes",
    acao: "Abrir Ajustes",
  },
  {
    slug: "pagamentos",
    grupo: "comecando",
    titulo: "Receber por Pix e pelo app",
    resumo: "Pix na entrega com a sua chave, ou pagamento online pelo Mercado Pago.",
    passos: [
      "Abra Ajustes → Pagamentos: Pix e Mercado Pago.",
      "Em Pix da loja, escolha o tipo da chave, digite a chave e o nome de quem recebe. Salve.",
      "Pronto: o cliente que escolher Pix na entrega vê a sua chave e o Pix copia e cola.",
      "Para o cliente pagar na hora do pedido (Pix ou cartão), toque em conectar o Mercado Pago e entre na sua conta do Mercado Pago.",
      "O dinheiro do pagamento online cai direto na sua conta do Mercado Pago.",
    ],
    dicas: ["Dinheiro e cartão na entrega continuam funcionando sem configurar nada."],
    href: "/loja/pagamentos",
    acao: "Abrir Pagamentos",
  },
  {
    slug: "planos",
    grupo: "comecando",
    titulo: "Criar planos de assinatura",
    resumo: "O cliente assina X galões por mês e você entrega nos dias que ele escolher.",
    passos: [
      "Abra Planos no menu.",
      "Mais rápido: toque em “Usar planos sugeridos”, ou use “Gerar planos pelo valor do galão” para o app calcular os preços a partir do seu galão.",
      "Prefere do seu jeito? Use “Criar plano com preço manual”: quantos galões por mês e o preço do mês.",
      "Confira a prévia e salve. O plano já aparece para os clientes da sua área.",
      "Dá para mudar o preço ou desativar um plano depois. Quem já assina não é afetado na hora.",
    ],
    dicas: [
      "Planos de 4, 8 e 12 galões por mês cobrem a maioria das casas.",
      "Um preço por galão um pouco menor que o avulso ajuda o cliente a decidir.",
      "Em Ajustes → Planos você define quantos galões não usados o cliente pode acumular para o mês seguinte.",
    ],
    href: "/loja/planos",
    acao: "Abrir Planos",
  },
  {
    slug: "meu-app",
    grupo: "comecando",
    titulo: "Colocar a cara da sua loja",
    resumo: "Logo, cores, capa e o seu link próprio.",
    passos: [
      "Abra Meu app no menu.",
      "Envie a logo e, se quiser, uma imagem de capa.",
      "Escolha as cores (ou use uma paleta pronta) e escreva uma frase sobre a loja.",
      "Confira o seu link (águaprajá.tech/l/sua-loja) e salve.",
      "Com o plano Completo, o link vira o app da sua loja: o cliente instala no celular com o seu nome e o seu ícone.",
    ],
    href: "/loja/marca",
    acao: "Abrir Meu app",
  },

  // ───────── Dia a dia ─────────
  {
    slug: "agenda",
    grupo: "operacao",
    titulo: "Agenda: confirmar e entregar pedidos",
    resumo: "Todos os pedidos e entregas dos planos do dia, numa lista só.",
    passos: [
      "A Agenda abre no dia de hoje. Toque nos dias de cima para ver os próximos.",
      "Pedido novo chega como “Pedido recebido”: toque em Confirmar para o cliente saber que vai receber (ou Cancelar, com o motivo).",
      "Na hora de sair, toque em “Saiu para entrega”. O cliente acompanha pelo app.",
      "Entregou? Toque em Entregue. Na retirada, confira o código do cliente e toque em Retirado.",
      "Não deu certo? Toque em “Não entregue” e escolha o motivo; depois dá para reagendar.",
      "Use “Abrir no mapa” ou Waze para ir até o endereço e o botão WhatsApp para falar com o cliente.",
    ],
    dicas: [
      "Marque vários pedidos na caixinha para confirmar ou passar para um entregador de uma vez.",
      "Os filtros (A confirmar, Entregas, Retiradas) ajudam em dia cheio.",
      "Ligue os avisos neste aparelho para saber na hora quando chega pedido.",
    ],
    href: "/loja",
    acao: "Abrir Agenda",
  },
  {
    slug: "entregadores",
    grupo: "operacao",
    titulo: "Cadastrar entregadores",
    resumo: "Cada entregador vê só as entregas dele no próprio celular.",
    passos: [
      "No Início, toque em Entregadores.",
      "Preencha nome, celular, CPF, a foto do rosto e crie uma senha para ele.",
      "Toque em Cadastrar entregador.",
      "O entregador abre o ÁguaPrajá, entra com o celular e a senha que você criou, e pode instalar o app.",
      "Na Agenda, escolha o entregador de cada entrega (ou de várias marcadas). Ele também pode pegar uma entrega sem dono.",
    ],
    dicas: ["O cliente vê só o nome e a foto do entregador. O CPF fica só com a sua loja."],
    href: "/loja/equipe",
    acao: "Abrir Entregadores",
  },
  {
    slug: "cascos",
    grupo: "operacao",
    titulo: "Controlar os cascos (vasilhames)",
    resumo: "Estoque de cascos, comodato, aluguel e cascos nas empresas dos planos.",
    passos: [
      "Abra Cascos (no computador, na barra lateral; no celular, no fim do Início) e informe quantos cascos a loja tem ao todo.",
      "A tela mostra quantos estão na loja, com clientes e em empresas. Use “Lançar” quando comprar cascos, der baixa ou emprestar fora de um pedido.",
      "Em Regras, ligue o comodato (empréstimo grátis) e/ou o aluguel mensal, com limite por cliente, prazo, caução e valor. O cliente aceita um termo no pedido.",
      "Em cada entrega, o app anota os cascos que não voltaram na troca e os emprestados ou alugados. Prazo vencido e aluguel em aberto aparecem em destaque.",
      "Use Devolveu, Recebi 1 mês e Cobrar casco em cada cliente; toque no celular para mandar uma mensagem pronta.",
      "Plano de empresa: em “Deixar cascos num local”, diga onde ficam e quantos. O entregador anota o estado em cada troca e o app avisa a validade.",
    ],
    href: "/loja/cascos",
    acao: "Abrir Cascos",
  },
  {
    slug: "financeiro",
    grupo: "operacao",
    titulo: "Financeiro: o que recebi e o que falta",
    resumo: "Recebido no mês, pendências, ticket médio e avaliações.",
    passos: [
      "No Início, toque em Financeiro. Use as setas para trocar o mês.",
      "Veja o recebido, o previsto (agendado), o ticket médio e os galões entregues.",
      "Em “Para receber” ficam as entregas feitas e ainda não pagas. Recebeu o dinheiro? Toque em Recebi.",
      "Pagamentos pelo app (Mercado Pago) já entram como pagos sozinhos.",
      "No fim da página, veja as avaliações recentes dos clientes.",
    ],
    href: "/loja/financeiro",
    acao: "Abrir Financeiro",
  },

  // ───────── Vendendo mais ─────────
  {
    slug: "divulgar",
    grupo: "vendendo",
    titulo: "Trazer os clientes do WhatsApp para o app",
    resumo: "Mensagens prontas, status, mensagem automática e cartaz.",
    passos: [
      "No Início, toque em Divulgar.",
      "Copie o convite e mande para seus clientes numa lista de transmissão do WhatsApp.",
      "Cole a mensagem automática no WhatsApp Business (saudação e ausência).",
      "Quem pedir pelo WhatsApp: atenda e mande a resposta pronta com o link.",
      "Poste no status 2 ou 3 vezes por semana e cole o cartaz com QR code no balcão.",
    ],
    href: "/loja/divulgar",
    acao: "Abrir Divulgar",
  },
  {
    slug: "vender-planos",
    grupo: "vendendo",
    titulo: "Vender assinaturas",
    resumo: "Quem compra toda semana é o cliente ideal para o plano.",
    passos: [
      "Veja na Agenda e no Financeiro quem compra com frequência.",
      "Mande para essas pessoas a “Oferta do plano mensal” da tela Divulgar.",
      "Fale de tranquilidade: a água chega no dia certo, sem precisar pedir.",
      "Quando o cliente assina, as entregas entram sozinhas na sua agenda todo mês.",
    ],
    href: "/loja/divulgar#planos",
    acao: "Ver dicas de venda",
  },
];

export function tutorial(slug: string): Tutorial | undefined {
  return TUTORIAIS.find((t) => t.slug === slug);
}
