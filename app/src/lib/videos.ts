/**
 * Vídeos de demonstração (gravados do app de verdade com dados fictícios: npm run videos).
 * Ficam em public/videos e aparecem no /como-funciona (sem login) e nos tutoriais do painel.
 */
export type VideoDemo = {
  arquivo: string;
  titulo: string;
  texto: string;
  publico: "distribuidora" | "cliente";
  /** Tutoriais do painel (/loja/ajuda/<slug>) que mostram este vídeo. */
  tutoriais: string[];
};

export const VIDEOS: VideoDemo[] = [
  { arquivo: "cadastro-distribuidora", titulo: "Cadastrar a distribuidora", texto: "Do celular, em poucos minutos: dados da loja, endereço, entrega e horários.", publico: "distribuidora", tutoriais: [] },
  { arquivo: "catalogo", titulo: "Montar o catálogo", texto: "Galão, água mineral, gás, gelo e bebidas, com preço e estoque.", publico: "distribuidora", tutoriais: ["catalogo"] },
  { arquivo: "planos", titulo: "Criar planos mensais", texto: "Planos sugeridos com um toque, ou calculados pelo valor do seu galão.", publico: "distribuidora", tutoriais: ["planos"] },
  { arquivo: "entrega-e-pix", titulo: "Entrega, horários e Pix", texto: "Taxa de entrega, horários de atendimento e a sua chave Pix.", publico: "distribuidora", tutoriais: ["entrega-horarios", "pagamentos"] },
  { arquivo: "agenda", titulo: "Confirmar e entregar pedidos", texto: "O pedido chega pronto na agenda: confirme, saia para entrega e conclua.", publico: "distribuidora", tutoriais: ["agenda"] },
  { arquivo: "divulgar", titulo: "Trazer os clientes do WhatsApp", texto: "Mensagens prontas com o link da sua loja para mandar aos clientes.", publico: "distribuidora", tutoriais: ["divulgar"] },
  { arquivo: "cliente-pedido", titulo: "Como o cliente faz o pedido", texto: "Cadastro rápido, escolhe o galão, o horário e como vai pagar.", publico: "cliente", tutoriais: [] },
  { arquivo: "cliente-assina", titulo: "Como o cliente assina um plano", texto: "Escolhe o plano, o dia e o horário: água garantida todo mês.", publico: "cliente", tutoriais: ["vender-planos"] },
];

export const videoDoTutorial = (slug: string) => VIDEOS.find((v) => v.tutoriais.includes(slug));
