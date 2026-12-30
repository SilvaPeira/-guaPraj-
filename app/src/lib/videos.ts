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
  { arquivo: "cadastro-distribuidora", titulo: "Cadastrar a distribuidora", texto: "Do celular, em poucos minutos, com CNPJ ou CPF.", publico: "distribuidora", tutoriais: [] },
  { arquivo: "catalogo", titulo: "Montar o catálogo", texto: "Galão, água mineral, gás, gelo e bebidas, por unidade ou fardo, com preço e estoque.", publico: "distribuidora", tutoriais: ["catalogo"] },
  { arquivo: "planos", titulo: "Criar planos mensais", texto: "Planos sugeridos com um toque, ou calculados pelo valor do seu galão.", publico: "distribuidora", tutoriais: ["planos"] },
  { arquivo: "entrega-e-pix", titulo: "Entrega, horários e Pix", texto: "Taxa de entrega, horários de atendimento e a sua chave Pix.", publico: "distribuidora", tutoriais: ["entrega-horarios", "pagamentos"] },
  { arquivo: "agenda", titulo: "Confirmar e entregar pedidos", texto: "O pedido chega pronto na agenda: confirme, saia para entrega e conclua.", publico: "distribuidora", tutoriais: ["agenda"] },
  { arquivo: "divulgar", titulo: "Trazer os clientes do WhatsApp", texto: "Mensagens prontas, o seu link e o cartaz com QR code.", publico: "distribuidora", tutoriais: ["divulgar"] },
  { arquivo: "entregador", titulo: "O dia do entregador", texto: "As entregas dele, na ordem da rota, com o Google Maps a um toque.", publico: "distribuidora", tutoriais: ["entregadores"] },
  { arquivo: "cascos", titulo: "Controlar os cascos", texto: "Quantos vasilhames você tem, com quem estão e até quando devolver.", publico: "distribuidora", tutoriais: ["cascos"] },
  { arquivo: "meu-app", titulo: "App com a cara da loja", texto: "Suas cores, sua frase e o seu link. No plano Completo.", publico: "distribuidora", tutoriais: ["meu-app"] },
  { arquivo: "cliente-pedido", titulo: "Como o cliente faz o pedido", texto: "Monta o carrinho, escolhe o horário e acompanha a entrega.", publico: "cliente", tutoriais: [] },
  { arquivo: "cliente-assina", titulo: "Como o cliente assina um plano", texto: "Escolhe o plano e o dia. Depois, pula uma entrega ou pausa quando quiser.", publico: "cliente", tutoriais: ["vender-planos"] },
  { arquivo: "instalar", titulo: "Instalar o app no celular", texto: "No Android e no iPhone, sem loja de aplicativos.", publico: "cliente", tutoriais: [] },
];

export const videoDoTutorial = (slug: string) => VIDEOS.find((v) => v.tutoriais.includes(slug));
