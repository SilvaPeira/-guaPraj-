// Teste: mensalidade do plano ÁguaPrajá paga pela loja no app (modo de teste, sem Mercado Pago).
// Rodar: npm run test:mensalidade
import { eq } from "drizzle-orm";
import { getDb, schema } from "../src/db";
import { PLANOS_APP_SUGERIDOS } from "../src/lib/planos-app";
import { avisarMensalidadesVencendo, cobrarMensalidade, confirmarMensalidade, novoVencimento, somarMes, ultimaMensalidade } from "../src/lib/mensalidade";

let falhas = 0;
function confere(nome: string, obtido: unknown, esperado: unknown) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? "OK   " : "FALHA"} ${nome}${ok ? "" : ` → obtido ${JSON.stringify(obtido)}, esperado ${JSON.stringify(esperado)}`}`);
}

async function main() {
  process.env.PGLITE_DIR = "memory://";
  process.env.AGUAPRAJA_AGORA_TESTE = "2026-12-02 10:00";
  delete process.env.MP_CLIENT_ID;
  delete process.env.MP_CLIENT_SECRET;

  // Regras de data
  confere("um mês depois", somarMes("2026-12-02"), "2027-01-02");
  confere("31/01 → 28/02", somarMes("2027-01-31"), "2027-02-28");
  confere("vencido: conta de hoje", novoVencimento({ planoAppPagoAte: "2026-11-20", gratisAte: null }, "2026-12-02"), "2027-01-02");
  confere("pago adiantado: soma ao que já tem", novoVencimento({ planoAppPagoAte: "2026-12-10", gratisAte: null }, "2026-12-02"), "2027-01-10");
  confere("no teste grátis: começa depois do grátis", novoVencimento({ planoAppPagoAte: null, gratisAte: "2026-12-20" }, "2026-12-02"), "2027-01-20");

  // No banco
  const db = await getDb();
  await db.insert(schema.planosApp).values(PLANOS_APP_SUGERIDOS);
  const completo = (await db.select().from(schema.planosApp)).find((p) => p.nome === "Completo")!;
  const [dono] = await db.insert(schema.usuarios).values({ telefone: "94900000510", papel: "loja" }).returning();
  const [loja] = await db
    .insert(schema.lojas)
    .values({
      donoId: dono.id, nome: "Loja Mensal", documento: "123", telefone: "94900000510", endereco: "Rua B", bairro: "Centro", cidade: "Canaã dos Carajás",
      lat: -6.4966, lng: -49.8783, status: "aprovada", planoAppId: completo.id, planoAppPagoAte: "2026-11-30", descontoMensalidade: 10,
      regrasHorario: { abre: "07:00", fecha: "19:00", dias: [1, 2, 3], aceitaImediato: true, prazoImediatoMin: 60, aceitaExato: true, janelaMinimaMin: 30, capacidadePorJanela: 10, taxaExtraCentavos: 0, limiteAcumulo: 4 },
    })
    .returning();

  const link = await cobrarMensalidade(loja.id, "http://localhost");
  confere("modo de teste: abre a tela de pagamento de teste", /^http:\/\/localhost\/loja\/plano\/pagar\/[0-9a-f-]{36}$/.test(link), true);
  const m = (await ultimaMensalidade(loja.id))!;
  confere("cobra o preço com o desconto da loja (Completo −10%)", m.valorCentavos, Math.round(completo.precoCentavos * 0.9));
  confere("fica pendente até pagar", m.status, "pendente");

  confere("pagamento aprovado confirma", await confirmarMensalidade(m.id, "sim-1", "pix"), true);
  const [depois] = await db.select().from(schema.lojas).where(eq(schema.lojas.id, loja.id));
  confere("loja paga por mais um mês a partir de hoje (estava vencida)", depois.planoAppPagoAte, "2027-01-02");
  confere("aviso repetido não paga duas vezes", await confirmarMensalidade(m.id, "sim-1", "pix"), false);
  const [ainda] = await db.select().from(schema.lojas).where(eq(schema.lojas.id, loja.id));
  confere("vencimento não muda no aviso repetido", ainda.planoAppPagoAte, "2027-01-02");
  const avisos = await db.select().from(schema.avisos).where(eq(schema.avisos.usuarioId, dono.id));
  confere("loja recebe o aviso de mensalidade paga", avisos.some((a) => a.titulo === "Mensalidade paga"), true);

  // Lembrete: vence em 3 dias.
  await db.update(schema.lojas).set({ planoAppPagoAte: "2026-12-05" }).where(eq(schema.lojas.id, loja.id));
  confere("lembrete 3 dias antes do vencimento", await avisarMensalidadesVencendo("2026-12-02"), 1);
  confere("sem lembrete em outros dias", await avisarMensalidadesVencendo("2026-12-01"), 0);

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
