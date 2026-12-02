// Teste: backup do banco → apaga tudo → restaura → os dados voltam iguais.
// Rodar: npm run test:backup (banco em memória)
import { asc, sql } from "drizzle-orm";
import { getDb, schema } from "../src/db";
import { gerarBackup, restaurarBackup, tabelasEmOrdem } from "../src/lib/backup";

let falhas = 0;
function confere(nome: string, obtido: unknown, esperado: unknown) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? "OK   " : "FALHA"} ${nome}${ok ? "" : ` → obtido ${JSON.stringify(obtido)}, esperado ${JSON.stringify(esperado)}`}`);
}

async function main() {
  // Este teste APAGA o banco: só roda no banco descartável em memória.
  if (process.env.DATABASE_URL) throw new Error("DATABASE_URL definida: este teste apaga dados e não roda em banco real.");
  process.env.PGLITE_DIR = "memory://";
  const db = await getDb();
  const [dono] = await db.insert(schema.usuarios).values({ telefone: "94900000010", nome: "Dono", papel: "loja" }).returning();
  const [cliente] = await db.insert(schema.usuarios).values({ telefone: "94900000020", nome: "Cliente Ção" }).returning();
  const [end] = await db
    .insert(schema.enderecos)
    .values({ usuarioId: cliente.id, logradouro: "Rua A", bairro: "Centro", cidade: "Canaã dos Carajás", lat: -6.4966, lng: -49.8783 })
    .returning();
  const regras = { abre: "07:00", fecha: "19:00", dias: [1, 2, 3], aceitaImediato: true, prazoImediatoMin: 60, aceitaExato: true, janelaMinimaMin: 30, capacidadePorJanela: 10, taxaExtraCentavos: 0, limiteAcumulo: 4 };
  const [loja] = await db
    .insert(schema.lojas)
    .values({ donoId: dono.id, nome: "Loja", documento: "123", telefone: "94900000010", endereco: "Rua B", bairro: "Centro", cidade: "Canaã dos Carajás", lat: -6.4966, lng: -49.8783, status: "aprovada", regrasHorario: regras, gratisAte: "2026-12-31" })
    .returning();
  const [galao] = await db.insert(schema.produtos).values({ lojaId: loja.id, nome: "Galão 20 L", categoria: "agua_galao", retornavel: true, precoCentavos: 1500 }).returning();
  const pedido = { clienteId: cliente.id, lojaId: loja.id, enderecoId: end.id, modo: "entrega" as const, tipoHorario: "periodo" as const, data: "2026-12-02", horaInicio: "08:00", horaFim: "12:00", subtotalCentavos: 3000, totalCentavos: 3000, formaPagamento: "na_entrega" as const };
  await db.insert(schema.pedidos).values([pedido, { ...pedido, data: "2026-12-03" }]);
  await db.insert(schema.itensPedido).values({ pedidoId: (await db.select().from(schema.pedidos).limit(1))[0].id, produtoId: galao.id, nome: "Galão 20 L", qtd: 2, precoUnitCentavos: 1500 });

  const ordem = await tabelasEmOrdem(db);
  confere("usuarios vem antes de lojas", ordem.indexOf("usuarios") < ordem.indexOf("lojas"), true);
  confere("lojas antes de pedidos, pedidos antes de itens", ordem.indexOf("lojas") < ordem.indexOf("pedidos") && ordem.indexOf("pedidos") < ordem.indexOf("itens_pedido"), true);

  const antes = {
    usuarios: await db.select().from(schema.usuarios).orderBy(asc(schema.usuarios.telefone)),
    lojas: await db.select().from(schema.lojas),
    pedidos: await db.select().from(schema.pedidos).orderBy(asc(schema.pedidos.numero)),
    itens: await db.select().from(schema.itensPedido),
  };
  const b = JSON.parse(JSON.stringify(await gerarBackup(db))); // como se tivesse ido e voltado do arquivo
  confere("backup tem todas as tabelas", b.tabelas.length, ordem.length);
  confere("backup tem os 2 pedidos", b.tabelas.find((t: { nome: string }) => t.nome === "pedidos").linhas.length, 2);
  confere("backup sabe a última migração", typeof b.ultimaMigracao, "string");

  // Estraga o banco: apaga tudo e cria algo que não estava no backup.
  await db.execute(sql`truncate usuarios cascade`);
  await db.insert(schema.usuarios).values({ telefone: "94900000099", nome: "Intruso" });
  confere("banco apagado", (await db.select().from(schema.pedidos)).length, 0);

  const r = await restaurarBackup(db, b);
  confere("restaurou as linhas", r.linhas, b.tabelas.reduce((s: number, t: { linhas: unknown[] }) => s + t.linhas.length, 0));
  confere("usuários iguais (o intruso sumiu)", await db.select().from(schema.usuarios).orderBy(asc(schema.usuarios.telefone)), antes.usuarios);
  confere("loja igual (jsonb e data intactos)", await db.select().from(schema.lojas), antes.lojas);
  confere("pedidos iguais", await db.select().from(schema.pedidos).orderBy(asc(schema.pedidos.numero)), antes.pedidos);
  confere("itens iguais", await db.select().from(schema.itensPedido), antes.itens);

  const [novo] = await db.insert(schema.pedidos).values({ ...pedido, data: "2026-12-04" }).returning();
  confere("número do próximo pedido continua a sequência", novo.numero, Math.max(...antes.pedidos.map((p) => p.numero)) + 1);

  let erro = "";
  try {
    await restaurarBackup(db, { ...b, tabelas: [...b.tabelas, { nome: "tabela_que_nao_existe", linhas: [] }] });
  } catch (e) {
    erro = (e as Error).message;
  }
  confere("recusa backup com tabela que o banco não tem", erro.includes("tabela_que_nao_existe"), true);
  confere("e não mexeu em nada", (await db.select().from(schema.pedidos)).length, 3);

  if (falhas) {
    console.log(`\n${falhas} falha(s).`);
    process.exit(1);
  }
  console.log("\nTudo certo.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
