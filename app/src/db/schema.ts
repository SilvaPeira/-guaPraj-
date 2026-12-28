// Modelo de dados da AJTech (MVP completo — seção 6 do plano).
// Valores em dinheiro sempre em centavos (inteiro).
import { sql } from "drizzle-orm";
import type { RegrasCasco } from "../lib/cascos";
import {
  boolean,
  date,
  doublePrecision,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  index,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().default(sql`gen_random_uuid()`);
const criadoEm = () => timestamp("criado_em", { withTimezone: true }).notNull().defaultNow();

export const papel = pgEnum("papel", ["cliente", "loja", "entregador", "admin"]);
export const statusLoja = pgEnum("status_loja", ["pendente", "aprovada", "suspensa"]);
export const categoriaProduto = pgEnum("categoria_produto", [
  "agua_galao",
  "agua",
  "refrigerante",
  "suco",
  "gelo",
  "polpa",
  "alcoolica",
  "acessorio",
  "casco",
  "gas",
]);
export const modoEntrega = pgEnum("modo_entrega", ["entrega", "retirada"]);
export const tipoHorario = pgEnum("tipo_horario", ["imediato", "exato", "janela", "periodo"]);
export const statusPedido = pgEnum("status_pedido", [
  "recebido",
  "confirmado",
  "separacao",
  "saiu",
  /** Entregador chegou no endereço ("Na sua porta"). */
  "chegou",
  "entregue",
  "pronto_retirada",
  "retirado",
  "nao_entregue",
  "cancelado",
]);
export const formaPagamento = pgEnum("forma_pagamento", ["pix", "cartao", "na_entrega", "plano", "online"]);
export const statusPagamento = pgEnum("status_pagamento", ["pendente", "pago", "falhou", "estornado"]);
export const statusAssinatura = pgEnum("status_assinatura", ["ativa", "pausada", "cancelada"]);

/** Família — usada pelo simulador. */
export type PerfilFamilia = {
  adultos: number;
  criancas: number;
  bebes: number;
  adolescentes: number;
  idosos: number;
  calor: boolean;
  cozinha: boolean;
};

export const usuarios = pgTable(
  "usuarios",
  {
    id: id(),
    telefone: text("telefone").notNull(), // só dígitos, com DDD (sem 55)
    nome: text("nome"),
    papel: papel("papel").notNull().default("cliente"),
    perfilFamilia: jsonb("perfil_familia").$type<PerfilFamilia>(),
    declarou18: boolean("declarou_18").notNull().default(false),
    aceitouTermosEm: timestamp("aceitou_termos_em", { withTimezone: true }),
    /** Senha (scrypt). Vazia = conta antiga, entra por código. */
    senhaHash: text("senha_hash"),
    falhasSenha: smallint("falhas_senha").notNull().default(0),
    bloqueadoAte: timestamp("bloqueado_ate", { withTimezone: true }),
    /** Conta excluída pelo próprio cliente (LGPD): dados pessoais apagados; pedidos antigos ficam sem identificação. */
    excluidoEm: timestamp("excluido_em", { withTimezone: true }),
    criadoEm: criadoEm(),
  },
  (t) => [uniqueIndex("usuarios_telefone_idx").on(t.telefone)],
);

export const codigosLogin = pgTable(
  "codigos_login",
  {
    id: id(),
    telefone: text("telefone").notNull(),
    codigoHash: text("codigo_hash").notNull(),
    expiraEm: timestamp("expira_em", { withTimezone: true }).notNull(),
    tentativas: smallint("tentativas").notNull().default(0),
    usadoEm: timestamp("usado_em", { withTimezone: true }),
    criadoEm: criadoEm(),
  },
  (t) => [index("codigos_login_tel_idx").on(t.telefone)],
);

export const enderecos = pgTable("enderecos", {
  id: id(),
  usuarioId: uuid("usuario_id").notNull().references(() => usuarios.id, { onDelete: "cascade" }),
  apelido: text("apelido").notNull().default("Casa"),
  logradouro: text("logradouro").notNull(),
  numero: text("numero"),
  complemento: text("complemento"),
  bairro: text("bairro").notNull(),
  cidade: text("cidade").notNull(),
  referencia: text("referencia"),
  cep: text("cep"), // "68537-000"; opcional (vem da localização ou o cliente digita)
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  padrao: boolean("padrao").notNull().default(true),
  criadoEm: criadoEm(),
});

/** Regras de horário de entrega definidas pela loja (seção 3 — opções de horário). */
/** Personalização visual do site/app da loja. Tudo opcional: o que faltar usa o padrão. */
/** Progresso da loja no guia "Primeiros passos" (o resto do guia vem dos próprios dados da loja). */
export type GuiaLoja = {
  /** Salvou a tela de Ajustes (entrega, horários) ao menos uma vez. */
  ajustesConferidos?: boolean;
  /** Copiou ou mandou uma mensagem de divulgação para os clientes. */
  divulgou?: boolean;
  /** Escondeu o guia do Início (dá para abrir de novo em Ajustes). */
  oculto?: boolean;
  /** Último lembrete de passo parado mandado no WhatsApp ("AAAA-MM-DD") e quantos já foram. */
  lembreteEm?: string;
  lembretes?: number;
};

export type Personalizacao = {
  corDestaque?: string; // cards de plano, resultado do simulador
  corFundo?: string; // fundo das telas (sempre clara)
  corIcone?: string; // fundo do ícone do app no celular
  fonte?: "sora" | "poppins" | "montserrat" | "nunito" | "oswald" | "playfair";
  cantos?: "arredondado" | "suave" | "reto";
  titulo?: string; // frase grande do topo do site
  nomeCurto?: string; // nome embaixo do ícone (até 12 letras)
  instagram?: string; // @usuario
  mostrarWhatsapp?: boolean;
};

export type RegrasHorario = {
  abre: string; // "07:00"
  fecha: string; // "19:00"
  dias: number[]; // 0=dom … 6=sáb
  aceitaImediato: boolean;
  prazoImediatoMin: number;
  aceitaExato: boolean;
  janelaMinimaMin: number;
  capacidadePorJanela: number;
  taxaExtraCentavos: number; // imediato / horário exato
  /** Máximo de galões não usados que passam para o mês seguinte. */
  limiteAcumulo?: number;
};

export const lojas = pgTable("lojas", {
  id: id(),
  donoId: uuid("dono_id").notNull().references(() => usuarios.id),
  nome: text("nome").notNull(),
  documento: text("documento").notNull(), // CNPJ (inclui MEI) ou, sem CNPJ, CPF do responsável (só números)
  /** "cnpj" ou "cpf" (negócio informal: o documento é o CPF do responsável). */
  tipoDocumento: text("tipo_documento").$type<"cnpj" | "cpf">().notNull().default("cnpj"),
  /** Nome completo do responsável (obrigatório quando é CPF). */
  responsavelNome: text("responsavel_nome"),
  /** Quando o responsável sem CNPJ aceitou a declaração de responsabilidade. */
  declaracaoEm: timestamp("declaracao_em", { withTimezone: true }),
  telefone: text("telefone").notNull(),
  endereco: text("endereco").notNull(),
  bairro: text("bairro").notNull(),
  cidade: text("cidade").notNull(),
  cep: text("cep"),
  /** Loja de teste/demonstração escondida: clientes e outras lojas não veem; só o admin. */
  oculta: boolean("oculta").notNull().default(false),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  raioKm: doublePrecision("raio_km").notNull().default(5),
  marcasAgua: text("marcas_agua"),
  fazEntrega: boolean("faz_entrega").notNull().default(true),
  fazRetirada: boolean("faz_retirada").notNull().default(true),
  taxaEntregaCentavos: integer("taxa_entrega_centavos").notNull().default(0),
  regrasHorario: jsonb("regras_horario").$type<RegrasHorario>().notNull(),
  vendeAlcool: boolean("vende_alcool").notNull().default(false),
  /** Vende gás de cozinha (GLP). Exige a declaração de autorização da ANP (gasDeclaradoEm). */
  vendeGas: boolean("vende_gas").notNull().default(false),
  /** Quando a loja declarou ter autorização da ANP para revenda de GLP. */
  gasDeclaradoEm: timestamp("gas_declarado_em", { withTimezone: true }),
  /** Número da autorização da ANP (opcional, segurança a mais). */
  gasAutorizacaoAnp: text("gas_autorizacao_anp"),
  /** A loja escolheu confirmar sozinha os pedidos que chegam (avulsos e entregas do plano). */
  confirmaAutomatico: boolean("confirma_automatico").notNull().default(false),
  seloFiscalDeclarado: boolean("selo_fiscal_declarado").notNull().default(false),
  status: statusLoja("status").notNull().default("pendente"),
  observacaoAdmin: text("observacao_admin"),
  // ── Marca própria (site/app instalável da loja) ──
  /** Endereço do site da loja: /l/<slug> */
  slug: text("slug").unique(),
  /** Logo em PNG (data URL, até ~400 KB), já redimensionada no navegador. */
  logo: text("logo"),
  corPrimaria: text("cor_primaria").notNull().default("#1b6b47"),
  corEscura: text("cor_escura").notNull().default("#0e3b2c"),
  descricao: text("descricao"),
  /** Imagem de capa do topo do site (data URL JPEG, até ~600 KB). */
  capa: text("capa"),
  /** Demais escolhas visuais da loja (cores extras, fonte, cantos, textos, contatos). */
  personalizacao: jsonb("personalizacao").$type<Personalizacao>().notNull().default({}),
  /** Plano da AJTech que a loja contratou (vazio = plano grátis). */
  planoAppId: uuid("plano_app_id"),
  /** Plano pago vale até esta data (inclusive). Vencido = volta às regras do grátis. */
  planoAppPagoAte: date("plano_app_pago_ate"),
  /** Assinantes além do limite do plano (lib/adicionais.ts): a loja liga em "Meu plano". */
  adicionalAtivo: boolean("adicional_ativo").notNull().default(false),
  /** Quando a loja aceitou a cobrança e com qual percentual (o que vale para ela). */
  adicionalAceiteEm: timestamp("adicional_aceite_em", { withTimezone: true }),
  adicionalPercentual: doublePrecision("adicional_percentual"),
  /** Só cobra meses de clientes que começaram deste dia em diante. Continua preenchido ao desligar. */
  adicionalDesde: date("adicional_desde"),
  /** Último aviso de que o plano ilimitado compensa. */
  adicionalAvisoEm: date("adicional_aviso_em"),
  /** Desconto dado pelo admin na mensalidade da AJTech (1 a 100%). */
  descontoMensalidade: smallint("desconto_mensalidade"),
  /** Último dia do desconto. Vazio = sem prazo. */
  descontoAte: date("desconto_ate"),
  /** Cascos (vasilhames de galão): quantos a loja tem ao todo (vazio = não informou). */
  cascosTotal: integer("cascos_total"),
  /** Regras de comodato, aluguel e validade dos cascos (cada loja liga e define as suas). */
  regrasCasco: jsonb("regras_casco").$type<RegrasCasco>().notNull().default({}),
  /** Plano escolhido sem cobrar até este dia (cortesia/teste). */
  gratisAte: date("gratis_ate"),
  /** Pix da loja (pagamento na entrega por Pix): chave, tipo e nome de quem recebe. */
  pixChave: text("pix_chave"),
  pixTipo: text("pix_tipo"),
  pixNome: text("pix_nome"),
  guia: jsonb("guia").$type<GuiaLoja>().notNull().default({}),
  criadoEm: criadoEm(),
});

export const entregadores = pgTable(
  "entregadores",
  {
    id: id(),
    lojaId: uuid("loja_id").notNull().references(() => lojas.id, { onDelete: "cascade" }),
    usuarioId: uuid("usuario_id").notNull().references(() => usuarios.id, { onDelete: "cascade" }),
    /** CPF (só números), para a loja identificar o entregador. */
    cpf: text("cpf"),
    /** Foto do rosto (data URL JPEG reduzida no aparelho), servida em /f/entregador/<id>. */
    foto: text("foto"),
    criadoEm: criadoEm(),
  },
  (t) => [uniqueIndex("entregadores_loja_usuario_idx").on(t.lojaId, t.usuarioId)],
);

/**
 * Categorias que o cliente vê no catálogo (Admin → Categorias).
 * O "tipo" define as regras do produto: 18+, retornável, depende do plano da loja, galão do plano, casco.
 * Galão e casco são do sistema (não dá para excluir nem mudar o tipo).
 */
export const categoriasProduto = pgTable("categorias_produto", {
  id: id(),
  nome: text("nome").notNull().unique(),
  tipo: categoriaProduto("tipo").notNull(),
  ordem: integer("ordem").notNull().default(0),
  ativa: boolean("ativa").notNull().default(true),
  sistema: boolean("sistema").notNull().default(false),
  criadoEm: criadoEm(),
});

export const produtos = pgTable("produtos", {
  id: id(),
  lojaId: uuid("loja_id").notNull().references(() => lojas.id, { onDelete: "cascade" }),
  nome: text("nome").notNull(),
  marca: text("marca"),
  /** Tipo (regras). Vem da categoria escolhida. */
  categoria: categoriaProduto("categoria").notNull(),
  /** Categoria do catálogo (Admin → Categorias). Vazio = a primeira categoria do mesmo tipo. */
  categoriaId: uuid("categoria_id").references(() => categoriasProduto.id),
  /** Quantidade disponível. null = loja não controla estoque deste item. */
  estoque: integer("estoque"),
  /** Retornável = tem casco (galão 20 L). */
  retornavel: boolean("retornavel").notNull().default(false),
  alcoolico: boolean("alcoolico").notNull().default(false),
  precoCentavos: integer("preco_centavos").notNull(),
  /**
   * Bebida em casco retornável: preço só do líquido, quando o cliente entrega o casco vazio.
   * null = não vende como retornável.
   */
  precoLiquidoCentavos: integer("preco_liquido_centavos"),
  /** Também vende em embalagem fechada: "fardo" ou "caixa". null = só unidade. */
  embalagemTipo: text("embalagem_tipo").$type<"fardo" | "caixa">(),
  /** Quantas unidades vêm na embalagem (2 a 200). */
  embalagemUnidades: integer("embalagem_unidades"),
  /** Preço da embalagem inteira. */
  embalagemPrecoCentavos: integer("embalagem_preco_centavos"),
  /** Fardo/caixa retornável: preço da embalagem entregando os cascos vazios (só em produto retornável). */
  embalagemPrecoLiquidoCentavos: integer("embalagem_preco_liquido_centavos"),
  disponivel: boolean("disponivel").notNull().default(true),
  ordem: integer("ordem").notNull().default(0),
  /** Foto do produto (data URL JPEG, já reduzida no celular). Servida em /f/produto/<id>. */
  foto: text("foto"),
  /** Excluído pela loja. Fica guardado só porque pedidos antigos apontam para ele. */
  excluidoEm: timestamp("excluido_em", { withTimezone: true }),
  criadoEm: criadoEm(),
});

export const planos = pgTable("planos", {
  id: id(),
  lojaId: uuid("loja_id").notNull().references(() => lojas.id, { onDelete: "cascade" }),
  produtoId: uuid("produto_id").notNull().references(() => produtos.id),
  galoesMes: integer("galoes_mes").notNull(),
  precoCentavos: integer("preco_centavos").notNull(),
  ativo: boolean("ativo").notNull().default(true),
  criadoEm: criadoEm(),
});

/** Agenda fixa da assinatura: frequência + dia(s) + horário + galões por entrega. */
export type AgendaPlano = {
  frequencia: "semanal" | "quinzenal" | "mensal";
  /** Dias da semana (0=dom … 6=sáb). Semanal aceita vários; quinzenal/mensal, um. */
  dias: number[];
  qtdPorEntrega: number;
  tipoHorario: "exato" | "janela" | "periodo";
  inicio: string; // "09:00"
  fim: string; // "09:00" se exato; "12:00" no período da manhã
  /** Primeira entrega (âncora da quinzena). "AAAA-MM-DD" */
  primeiraData: string;
};

export const assinaturas = pgTable("assinaturas", {
  id: id(),
  clienteId: uuid("cliente_id").notNull().references(() => usuarios.id),
  lojaId: uuid("loja_id").notNull().references(() => lojas.id),
  planoId: uuid("plano_id").notNull().references(() => planos.id),
  enderecoId: uuid("endereco_id").references(() => enderecos.id),
  modo: modoEntrega("modo").notNull(),
  agenda: jsonb("agenda").$type<AgendaPlano>().notNull(),
  status: statusAssinatura("status").notNull().default("ativa"),
  saldoAcumulado: integer("saldo_acumulado").notNull().default(0),
  cicloInicio: date("ciclo_inicio").notNull(),
  formaPagamento: formaPagamento("forma_pagamento").notNull(),
  pulos: jsonb("pulos").$type<string[]>().notNull().default([]), // datas "AAAA-MM-DD"
  /** Texto exato que o cliente confirmou ("estou ciente…") e quando. */
  aceiteTexto: text("aceite_texto"),
  aceiteEm: timestamp("aceite_em", { withTimezone: true }),
  /** Troca de plano agendada para o próximo ciclo. */
  planoProximoId: uuid("plano_proximo_id").references(() => planos.id),
  canceladaEm: timestamp("cancelada_em", { withTimezone: true }),
  /** Último dia coberto pelo pagamento (cancelamento vale até aqui). */
  validaAte: date("valida_ate"),
  /** Cascos que o cliente comprou e ainda vão numa próxima entrega do plano. */
  cascosAComprar: integer("cascos_a_comprar").notNull().default(0),
  criadoEm: criadoEm(),
});

export const origemPedido = pgEnum("origem_pedido", ["avulso", "plano", "extra"]);

export const pedidos = pgTable(
  "pedidos",
  {
    id: id(),
    numero: serial("numero").notNull(),
    clienteId: uuid("cliente_id").notNull().references(() => usuarios.id),
    lojaId: uuid("loja_id").notNull().references(() => lojas.id),
    assinaturaId: uuid("assinatura_id").references(() => assinaturas.id),
    origem: origemPedido("origem").notNull().default("avulso"),
    enderecoId: uuid("endereco_id").references(() => enderecos.id),
    /** Entregador responsável (a loja atribui, ou o entregador pega uma entrega sem dono). */
    entregadorId: uuid("entregador_id").references(() => usuarios.id, { onDelete: "set null" }),
    modo: modoEntrega("modo").notNull(),
    tipoHorario: tipoHorario("tipo_horario").notNull(),
    data: date("data").notNull(),
    horaInicio: text("hora_inicio").notNull(),
    horaFim: text("hora_fim").notNull(),
    status: statusPedido("status").notNull().default("recebido"),
    subtotalCentavos: integer("subtotal_centavos").notNull(),
    taxaEntregaCentavos: integer("taxa_entrega_centavos").notNull().default(0),
    taxaHorarioCentavos: integer("taxa_horario_centavos").notNull().default(0),
    totalCentavos: integer("total_centavos").notNull(),
    formaPagamento: formaPagamento("forma_pagamento").notNull(),
    statusPagamento: statusPagamento("status_pagamento").notNull().default("pendente"),
    cascosTroca: integer("cascos_troca").notNull().default(0),
    cascosComprados: integer("cascos_comprados").notNull().default(0),
    /** Cascos que o cliente pegou emprestados (comodato) ou alugados neste pedido, com o termo aceito. */
    emprestimoCasco: jsonb("emprestimo_casco").$type<{
      modalidade: "comodato" | "aluguel";
      qtd: number;
      caucaoCentavos: number;
      valorMensalCentavos: number | null;
      prazoDias: number | null;
      termo: string;
      termoEm: string;
    }>(),
    temAlcool: boolean("tem_alcool").notNull().default(false),
    documentoConferido: boolean("documento_conferido").notNull().default(false),
    codigoRetirada: text("codigo_retirada"),
    motivo: text("motivo"),
    nota: smallint("nota"),
    comentario: text("comentario"),
    /** Quando o cliente avaliou. */
    avaliadoEm: timestamp("avaliado_em", { withTimezone: true }),
    /** Resposta da loja à avaliação (o cliente vê no pedido). */
    respostaLoja: text("resposta_loja"),
    respondidoEm: timestamp("respondido_em", { withTimezone: true }),
    /** Pagamento online (Mercado Pago): id do pagamento aprovado e meio usado. */
    pagamentoId: text("pagamento_id"),
    pagamentoMeio: text("pagamento_meio"),
    pagoEm: timestamp("pago_em", { withTimezone: true }),
    /** Como o cliente disse que vai pagar: dinheiro, pix ou cartao (no app: pix ou cartao). */
    meioEscolhido: text("meio_escolhido"),
    /** Dinheiro: troco para quanto (vazio = não precisa de troco). */
    trocoParaCentavos: integer("troco_para_centavos"),
    criadoEm: criadoEm(),
  },
  (t) => [
    index("pedidos_loja_data_idx").on(t.lojaId, t.data),
    index("pedidos_cliente_idx").on(t.clienteId),
    // No máximo uma entrega do plano por assinatura por dia (geração idempotente).
    uniqueIndex("pedidos_plano_dia_idx").on(t.assinaturaId, t.data).where(sql`${t.origem} = 'plano'`),
  ],
);

export const itensPedido = pgTable("itens_pedido", {
  id: id(),
  pedidoId: uuid("pedido_id").notNull().references(() => pedidos.id, { onDelete: "cascade" }),
  produtoId: uuid("produto_id").references(() => produtos.id),
  nome: text("nome").notNull(),
  qtd: integer("qtd").notNull(),
  precoUnitCentavos: integer("preco_unit_centavos").notNull(),
  alcoolico: boolean("alcoolico").notNull().default(false),
  retornavel: boolean("retornavel").notNull().default(false),
  /** Bebida comprada como retornável: o cliente entrega o casco vazio e paga só o líquido. */
  trocaCasco: boolean("troca_casco").notNull().default(false),
  /** Preço normal (com casco), cobrado por casco que o cliente não entregar. */
  precoCheioCentavos: integer("preco_cheio_centavos"),
  /** Quantos cascos o cliente não entregou (cobrados pelo preço normal). */
  cascosFaltaram: integer("cascos_faltaram").notNull().default(0),
  /** Unidades de estoque por item: 1 na unidade; no fardo/caixa, quantas vêm nele. */
  unidadesPorItem: integer("unidades_por_item").notNull().default(1),
});

/** Linha do tempo do pedido (seção 3 — status). */
export const eventosPedido = pgTable("eventos_pedido", {
  id: id(),
  pedidoId: uuid("pedido_id").notNull().references(() => pedidos.id, { onDelete: "cascade" }),
  status: statusPedido("status").notNull(),
  porUsuarioId: uuid("por_usuario_id").references(() => usuarios.id),
  nota: text("nota"),
  criadoEm: criadoEm(),
});

/** Movimento de vasilhames: + cliente ficou com casco da loja, − devolveu. */
/** Histórico de cascos: cada entrada, saída, devolução e baixa (delta > 0 = saiu da loja). */
export const movimentosCasco = pgTable("movimentos_casco", {
  id: id(),
  lojaId: uuid("loja_id").notNull().references(() => lojas.id),
  /** Vazio nos lançamentos da própria loja (comprou cascos, deu baixa). */
  clienteId: uuid("cliente_id").references(() => usuarios.id),
  pedidoId: uuid("pedido_id").references(() => pedidos.id),
  delta: integer("delta").notNull(),
  nota: text("nota"),
  /** emprestimo | devolucao | compra | baixa | local | ajuste */
  tipo: text("tipo").notNull().default("ajuste"),
  porUsuarioId: uuid("por_usuario_id").references(() => usuarios.id),
  criadoEm: criadoEm(),
});

/** Cascos da loja com um cliente: o que não voltou na troca, comodato ou aluguel. */
export const emprestimosCasco = pgTable(
  "emprestimos_casco",
  {
    id: id(),
    lojaId: uuid("loja_id").notNull().references(() => lojas.id),
    clienteId: uuid("cliente_id").notNull().references(() => usuarios.id),
    pedidoId: uuid("pedido_id").references(() => pedidos.id),
    modalidade: text("modalidade").$type<"pendente" | "comodato" | "aluguel">().notNull(),
    /** Cascos ainda com o cliente. */
    qtd: integer("qtd").notNull(),
    /** Caução paga por casco (comodato). */
    caucaoCentavos: integer("caucao_centavos").notNull().default(0),
    valorMensalCentavos: integer("valor_mensal_centavos"),
    inicio: date("inicio").notNull(),
    /** Devolver até (vazio = sem prazo). */
    prazo: date("prazo"),
    /** Aluguel: último dia já pago. */
    pagoAte: date("pago_ate"),
    termo: text("termo"),
    termoEm: timestamp("termo_em", { withTimezone: true }),
    fechadoEm: timestamp("fechado_em", { withTimezone: true }),
    criadoEm: criadoEm(),
  },
  (t) => [index("emprestimos_casco_loja_idx").on(t.lojaId, t.fechadoEm)],
);

/** Local onde a loja deixa cascos (empresa do plano mensal), sem aluguel enquanto o plano estiver ativo. */
export const locaisCasco = pgTable("locais_casco", {
  id: id(),
  lojaId: uuid("loja_id").notNull().references(() => lojas.id),
  clienteId: uuid("cliente_id").notNull().references(() => usuarios.id),
  assinaturaId: uuid("assinatura_id").references(() => assinaturas.id),
  /** Onde fica: "Recepção, bebedouro do 2º andar". */
  onde: text("onde").notNull(),
  qtd: integer("qtd").notNull(),
  /** Cobrança dos cascos do local: sem cobrança (plano/comodato) ou aluguel mensal. */
  cobranca: text("cobranca").$type<"gratis" | "aluguel">().notNull().default("gratis"),
  valorMensalCentavos: integer("valor_mensal_centavos"),
  /** Aluguel: último dia já pago. */
  pagoAte: date("pago_ate"),
  /** O entregador coloca o galão no bebedouro. */
  noBebedouro: boolean("no_bebedouro").notNull().default(false),
  /** Validade e estado do lote (quando a loja não controla casco a casco). */
  validadeLote: date("validade_lote"),
  estadoLote: text("estado_lote").notNull().default("bom"),
  ultimaTrocaEm: timestamp("ultima_troca_em", { withTimezone: true }),
  ultimaTrocaPorId: uuid("ultima_troca_por_id").references(() => usuarios.id),
  /** Plano cancelado: recolher os cascos até esta data. */
  recolherAte: date("recolher_ate"),
  encerradoEm: timestamp("encerrado_em", { withTimezone: true }),
  criadoEm: criadoEm(),
});

/** Cascos de um local, um a um (quando a loja controla a validade por casco). */
export const cascosLocal = pgTable("cascos_local", {
  id: id(),
  localId: uuid("local_id")
    .notNull()
    .references(() => locaisCasco.id, { onDelete: "cascade" }),
  /** Número ou etiqueta do casco (opcional). */
  codigo: text("codigo"),
  validade: date("validade"),
  estado: text("estado").notNull().default("bom"),
  criadoEm: criadoEm(),
});

/** Conta Mercado Pago da loja (conectada por OAuth). Tokens guardados cifrados. */
export const contasMercadoPago = pgTable("contas_mercado_pago", {
  lojaId: uuid("loja_id")
    .primaryKey()
    .references(() => lojas.id, { onDelete: "cascade" }),
  mpUserId: text("mp_user_id").notNull(),
  accessToken: text("access_token").notNull(),
  refreshToken: text("refresh_token"),
  publicKey: text("public_key"),
  expiraEm: timestamp("expira_em", { withTimezone: true }),
  conectadoEm: criadoEm(),
});

/**
 * Planos da AJTech para as distribuidoras (seção 7 do documento),
 * criados pelo admin. Limite vazio = ilimitado.
 */
export const planosApp = pgTable("planos_app", {
  id: id(),
  nome: text("nome").notNull(),
  precoCentavos: integer("preco_centavos").notNull().default(0),
  descricao: text("descricao"),
  limiteAssinantes: integer("limite_assinantes"),
  limiteEntregadores: integer("limite_entregadores"),
  /** Assinante além do limite: % do plano do cliente cobrado da loja por mês. Vazio = não oferece. Só em plano com limite. */
  adicionalPercentual: doublePrecision("adicional_percentual"),
  pagamentoOnline: boolean("pagamento_online").notNull().default(false),
  /** Bebidas, gelo, polpas etc. (além da água). */
  produtosExtras: boolean("produtos_extras").notNull().default(false),
  /** Site e app instalável com a marca da loja (/l/<endereço>). */
  appProprio: boolean("app_proprio").notNull().default(false),
  ativo: boolean("ativo").notNull().default(true),
  ordem: integer("ordem").notNull().default(0),
  criadoEm: criadoEm(),
});

/** Cidades atendidas (configuradas no painel admin). Cliente e loja só se cadastram nas ativas. */
export const cidades = pgTable("cidades", {
  id: id(),
  nome: text("nome").notNull().unique(),
  uf: text("uf").notNull().default("PA"),
  /** Centro do mapa ao escolher a cidade. */
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  ativa: boolean("ativa").notNull().default(true),
  ordem: integer("ordem").notNull().default(0),
  criadoEm: criadoEm(),
});

/** Avisos dentro do app (histórico do sininho). Cada mudança de pedido gera um para o cliente ou para a loja. */
export const avisos = pgTable(
  "avisos",
  {
    id: id(),
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    titulo: text("titulo").notNull(),
    texto: text("texto").notNull(),
    /** Caminho dentro do app para abrir ao tocar (ex.: /pedidos/<id>). */
    link: text("link"),
    lidoEm: timestamp("lido_em", { withTimezone: true }),
    criadoEm: criadoEm(),
  },
  (t) => [index("avisos_usuario_idx").on(t.usuarioId, t.criadoEm)],
);

/** Aparelhos que aceitaram notificação (Web Push). Um usuário pode ter vários (celular e computador). */
export const inscricoesPush = pgTable("inscricoes_push", {
  id: id(),
  usuarioId: uuid("usuario_id")
    .notNull()
    .references(() => usuarios.id, { onDelete: "cascade" }),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  criadoEm: criadoEm(),
});

/** Erros do servidor (instrumentation.ts → onRequestError), para o admin ver no painel. Guardados por 30 dias. */
export const errosServidor = pgTable(
  "erros_servidor",
  {
    id: id(),
    mensagem: text("mensagem").notNull(),
    /** Caminho sem a parte depois do "?" (pode ter token de senha). */
    rota: text("rota").notNull(),
    metodo: text("metodo"),
    tipo: text("tipo"),
    digest: text("digest"),
    criadoEm: criadoEm(),
  },
  (t) => [index("erros_criado_idx").on(t.criadoEm)],
);

/**
 * Mensalidade do plano AJTech paga pela loja dentro do app (Mercado Pago, na conta da AJTech).
 * Cada tentativa vira uma linha; quando o pagamento é aprovado, a loja fica paga por mais um mês.
 */
export const mensalidades = pgTable(
  "mensalidades",
  {
    id: id(),
    lojaId: uuid("loja_id")
      .notNull()
      .references(() => lojas.id, { onDelete: "cascade" }),
    planoAppId: uuid("plano_app_id")
      .notNull()
      .references(() => planosApp.id),
    /** Total cobrado: plano + adicionais. */
    valorCentavos: integer("valor_centavos").notNull(),
    /** Parte do total que é de assinantes adicionais, e quais entraram nesta cobrança. */
    adicionaisCentavos: integer("adicionais_centavos").notNull().default(0),
    adicionaisIds: jsonb("adicionais_ids").$type<string[]>().notNull().default([]),
    /** pendente → pago (ou falhou). */
    status: text("status").notNull().default("pendente"),
    pagamentoId: text("pagamento_id"),
    /** pix ou cartao. */
    meio: text("meio"),
    /** Até quando a loja ficou paga com esta mensalidade. */
    pagoAte: date("pago_ate"),
    pagoEm: timestamp("pago_em", { withTimezone: true }),
    criadoEm: criadoEm(),
  },
  (t) => [index("mensalidades_loja_idx").on(t.lojaId)],
);

/** Assinante além do limite do plano AJTech: um valor por cliente por mês, cobrado da loja na próxima mensalidade. */
export const adicionaisAssinantes = pgTable(
  "adicionais_assinantes",
  {
    id: id(),
    lojaId: uuid("loja_id")
      .notNull()
      .references(() => lojas.id, { onDelete: "cascade" }),
    assinaturaId: uuid("assinatura_id")
      .notNull()
      .references(() => assinaturas.id, { onDelete: "cascade" }),
    /** Início do mês do cliente a que o valor se refere. */
    cicloInicio: date("ciclo_inicio").notNull(),
    precoPlanoCentavos: integer("preco_plano_centavos").notNull(),
    percentual: doublePrecision("percentual").notNull(),
    valorCentavos: integer("valor_centavos").notNull(),
    /** Vazio = entra na próxima mensalidade. Sem mensalidadeId = o admin registrou o recebimento. */
    pagoEm: timestamp("pago_em", { withTimezone: true }),
    mensalidadeId: uuid("mensalidade_id").references(() => mensalidades.id, { onDelete: "set null" }),
    criadoEm: criadoEm(),
  },
  (t) => [
    // O mesmo mês do mesmo cliente nunca é cobrado duas vezes.
    uniqueIndex("adicionais_assinatura_ciclo_idx").on(t.assinaturaId, t.cicloInicio),
    index("adicionais_loja_idx").on(t.lojaId, t.pagoEm),
  ],
);
