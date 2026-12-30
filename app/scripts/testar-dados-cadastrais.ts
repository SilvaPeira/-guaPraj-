// Teste: endereço da loja em campos separados e limpeza de loja de teste.
// Rodar: npm run test:dados-cadastrais
import { eq } from "drizzle-orm";
import { getDb, schema } from "../src/db";
import { juntarEndereco, separarEndereco } from "../src/lib/endereco-loja";
import { limparLojaDeTeste, resumosTeste } from "../src/lib/limpar-teste";
import { arrumarMarcas, separarMarcas } from "../src/lib/marcas-agua";
import { PLANOS_APP_SUGERIDOS } from "../src/lib/planos-app";

let falhas = 0;
function confere(nome: string, obtido: unknown, esperado: unknown) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? "OK   " : "FALHA"} ${nome}${ok ? "" : ` → obtido ${JSON.stringify(obtido)}, esperado ${JSON.stringify(esperado)}`}`);
}

async function main() {
  process.env.PGLITE_DIR = "memory://";

  confere("rua, número e complemento", separarEndereco("Av. Principal, 120, Sala 2"), { logradouro: "Av. Principal", numero: "120", complemento: "Sala 2" });
  confere("sem número: vira complemento", separarEndereco("Rua A, fundos"), { logradouro: "Rua A", numero: null, complemento: "fundos" });
  for (const t of ["Rua A", "Rua A, 10", "Rua A, S/N", "Rua A, fundos", "Rua A, 10, casa 2, portão azul"]) confere(`junta de volta: ${t}`, juntarEndereco(separarEndereco(t)), t);

  confere("marcas: tira vazias e repetidas", arrumarMarcas(" Cristal ,, cristal,Fonte  Viva,"), "Cristal, Fonte Viva");
  confere("sem marca nenhuma", arrumarMarcas(" , "), null);
  confere("separa as marcas salvas", separarMarcas("Cristal, Fonte Viva"), ["Cristal", "Fonte Viva"]);

  const db = await getDb();
  const [plano] = await db.insert(schema.planosApp).values(PLANOS_APP_SUGERIDOS).returning();
  const [cliente] = await db.insert(schema.usuarios).values({ telefone: "94900000701", nome: "Cliente" }).returning();

  async function criar(nome: string, oculta: boolean, tel: string) {
    const [dono] = await db.insert(schema.usuarios).values({ telefone: tel, papel: "loja" }).returning();
    const [loja] = await db
      .insert(schema.lojas)
      .values({
        donoId: dono.id, nome, oculta, documento: "123", telefone: tel, endereco: "Rua B", bairro: "Centro", cidade: "Canaã dos Carajás", lat: -6.4, lng: -49.8,
        status: "aprovada", planoAppId: plano.id, planoAppPagoAte: "2027-01-30", gratisAte: "2027-01-30", descontoMensalidade: 10,
        regrasHorario: { abre: "07:00", fecha: "19:00", dias: [1], aceitaImediato: true, prazoImediatoMin: 60, aceitaExato: true, janelaMinimaMin: 30, capacidadePorJanela: 10, taxaExtraCentavos: 0 },
      })
      .returning();
    const [produto] = await db.insert(schema.produtos).values({ lojaId: loja.id, nome: "Galão", categoria: "agua_galao", precoCentavos: 1200 }).returning();
    const [pl] = await db.insert(schema.planos).values({ lojaId: loja.id, produtoId: produto.id, galoesMes: 4, precoCentavos: 4000 }).returning();
    const [ass] = await db
      .insert(schema.assinaturas)
      .values({
        clienteId: cliente.id, lojaId: loja.id, planoId: pl.id, modo: "entrega", cicloInicio: "2026-12-01", formaPagamento: "na_entrega",
        agenda: { frequencia: "semanal", dias: [1], qtdPorEntrega: 1, tipoHorario: "exato", inicio: "09:00", fim: "09:00", primeiraData: "2026-12-07" },
      })
      .returning();
    const [pedido] = await db
      .insert(schema.pedidos)
      .values({ clienteId: cliente.id, lojaId: loja.id, assinaturaId: ass.id, modo: "entrega", tipoHorario: "exato", data: "2026-12-07", horaInicio: "09:00", horaFim: "09:00", status: "entregue", subtotalCentavos: 1200, totalCentavos: 1200, formaPagamento: "na_entrega" })
      .returning();
    await db.insert(schema.itensPedido).values({ pedidoId: pedido.id, produtoId: produto.id, nome: "Galão", qtd: 1, precoUnitCentavos: 1200 });
    await db.insert(schema.eventosPedido).values({ pedidoId: pedido.id, status: "entregue" });
    await db.insert(schema.avisos).values([{ usuarioId: cliente.id, titulo: "Pedido", texto: "x", link: `/pedidos/${pedido.id}` }]);
    await db.insert(schema.movimentosCasco).values({ lojaId: loja.id, clienteId: cliente.id, pedidoId: pedido.id, delta: 1 });
    await db.insert(schema.emprestimosCasco).values({ lojaId: loja.id, clienteId: cliente.id, pedidoId: pedido.id, modalidade: "comodato", qtd: 1, inicio: "2026-12-07" });
    await db.insert(schema.locaisCasco).values({ lojaId: loja.id, clienteId: cliente.id, assinaturaId: ass.id, onde: "Recepção", qtd: 1 });
    const [m] = await db.insert(schema.mensalidades).values({ lojaId: loja.id, planoAppId: plano.id, valorCentavos: 4490, status: "pago" }).returning();
    await db.insert(schema.adicionaisAssinantes).values({ lojaId: loja.id, assinaturaId: ass.id, cicloInicio: "2026-12-01", precoPlanoCentavos: 4000, percentual: 5, valorCentavos: 200, mensalidadeId: m.id });
    return loja.id;
  }
  const teste = await criar("Águas Teste", false, "94900000702");
  const oculta = await criar("Água Boa", true, "94900000703");
  const real = await criar("Atestedouro Águas", false, "94900000704");
  const cheio = { mensalidades: 1, pedidos: 1, assinaturas: 1 };

  confere("loja de verdade é recusada", await limparLojaDeTeste(real, true), false);
  confere("loja de teste: só faturamento e plano", await limparLojaDeTeste(teste, false), true);
  confere("pedidos e assinaturas ficam", (await resumosTeste()).get(teste), { mensalidades: 0, pedidos: 1, assinaturas: 1 });
  const [l] = await db.select().from(schema.lojas).where(eq(schema.lojas.id, teste));
  confere("sem plano, sem data, sem benefício", [l.planoAppId, l.planoAppPagoAte, l.gratisAte, l.descontoMensalidade], [null, null, null, null]);
  confere("loja oculta: limpa tudo", await limparLojaDeTeste(oculta, true), true);
  confere("nada sobrou na oculta", (await resumosTeste()).get(oculta), undefined);
  confere("o catálogo da oculta ficou", (await db.select().from(schema.produtos).where(eq(schema.produtos.lojaId, oculta))).length, 1);
  confere("só sumiu o aviso do pedido apagado", (await db.select().from(schema.avisos)).length, 2);
  const r = (await resumosTeste()).get(real)!;
  confere("a loja de verdade não mudou", { mensalidades: r.mensalidades, pedidos: r.pedidos, assinaturas: r.assinaturas }, cheio);
  const [lr] = await db.select().from(schema.lojas).where(eq(schema.lojas.id, real));
  confere("o plano dela também não", lr.planoAppPagoAte, "2027-01-30");

  console.log(falhas ? `\n${falhas} FALHA(S)` : "\nTudo certo.");
  process.exit(falhas ? 1 : 0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
