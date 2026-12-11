// Teste: guia "Primeiros passos" da distribuidora e lembretes de passo parado no WhatsApp.
// Rodar: npm run test:primeiros-passos
import { eq } from "drizzle-orm";
import { getDb, schema } from "../src/db";
import { passosDaLoja, resultadoDoMes } from "../src/lib/primeiros-passos";
import { lembrarPassosParados } from "../src/lib/lembretes-guia";
import { TUTORIAIS, GRUPOS } from "../src/lib/tutoriais";

let falhas = 0;
function confere(nome: string, obtido: unknown, esperado: unknown) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? "OK   " : "FALHA"} ${nome}${ok ? "" : ` → obtido ${JSON.stringify(obtido)}, esperado ${JSON.stringify(esperado)}`}`);
}

const REGRAS = { abre: "07:00", fecha: "19:00", dias: [1, 2, 3], aceitaImediato: true, prazoImediatoMin: 60, aceitaExato: true, janelaMinimaMin: 30, capacidadePorJanela: 10, taxaExtraCentavos: 0, limiteAcumulo: 4 };

async function main() {
  process.env.PGLITE_DIR = "memory://";
  delete process.env.WHATSAPP_PROVEDOR;
  const db = await getDb();

  async function novaLoja(tel: string, extra: Partial<typeof schema.lojas.$inferInsert> = {}) {
    const [dono] = await db.insert(schema.usuarios).values({ telefone: tel, papel: "loja" }).returning();
    const [loja] = await db
      .insert(schema.lojas)
      .values({
        donoId: dono.id, nome: `Loja ${tel}`, documento: "123", telefone: tel, endereco: "Rua A", bairro: "Centro", cidade: "Canaã dos Carajás",
        lat: -6.4966, lng: -49.8783, regrasHorario: REGRAS, criadoEm: new Date("2026-12-01T12:00:00Z"), ...extra,
      })
      .returning();
    await db.insert(schema.produtos).values({ lojaId: loja.id, nome: "Galão de água 20 L", categoria: "agua_galao", retornavel: true, precoCentavos: 1200 });
    await db.insert(schema.produtos).values({ lojaId: loja.id, nome: "Casco", categoria: "casco", precoCentavos: 3000 });
    return { loja, dono };
  }
  const ler = async (id: string) => (await db.select().from(schema.lojas).where(eq(schema.lojas.id, id)))[0];
  const proximo = async (id: string) => (await passosDaLoja(db, await ler(id))).find((p) => !p.feito)?.id;

  // Guia
  const { loja, dono } = await novaLoja("94900000601");
  let passos = await passosDaLoja(db, loja);
  confere("9 passos", passos.length, 9);
  confere("loja nova: nada feito (o galão e o casco do cadastro não contam)", passos.filter((p) => p.feito).length, 0);
  await db.update(schema.lojas).set({ status: "aprovada", pixChave: "12345678000199" }).where(eq(schema.lojas.id, loja.id));
  passos = await passosDaLoja(db, await ler(loja.id));
  confere("aprovada e com Pix", passos.filter((p) => p.feito).map((p) => p.id), ["cadastro", "pagamento"]);
  confere("próximo passo: catálogo", await proximo(loja.id), "produtos");

  // Lembretes (hoje = 10/12; loja criada em 01/12)
  confere("lembra a loja parada", await lembrarPassosParados("2026-12-10"), { lembradas: 1 });
  const aviso = (await db.select().from(schema.avisos).where(eq(schema.avisos.usuarioId, dono.id)))[0];
  confere("aviso com link direto para o catálogo", aviso?.link, "/loja/produtos");
  confere("mensagem fala do catálogo", /cadastre o que mais você vende/.test(aviso?.texto ?? ""), true);
  confere("não repete antes de 3 dias", await lembrarPassosParados("2026-12-12"), { lembradas: 0 });
  confere("repete depois de 3 dias", await lembrarPassosParados("2026-12-13"), { lembradas: 1 });
  await lembrarPassosParados("2026-12-16");
  await lembrarPassosParados("2026-12-19");
  confere("no máximo 4 lembretes", (await ler(loja.id)).guia.lembretes, 4);
  confere("depois do 4º, para", await lembrarPassosParados("2026-12-30"), { lembradas: 0 });

  const { loja: nova } = await novaLoja("94900000602", { criadoEm: new Date("2026-12-09T12:00:00Z") });
  const { loja: oculta } = await novaLoja("94900000603", { oculta: true });
  const r = await lembrarPassosParados("2026-12-10");
  confere("loja criada há menos de 2 dias e loja oculta (teste) não recebem", r, { lembradas: 0 });
  void nova;
  void oculta;

  // Resultado do mês
  const [cliente] = await db.insert(schema.usuarios).values({ telefone: "94900000699", papel: "cliente" }).returning();
  const pedido = {
    clienteId: cliente.id, lojaId: loja.id, modo: "entrega" as const, tipoHorario: "imediato" as const, horaInicio: "08:00", horaFim: "09:00",
    subtotalCentavos: 1200, totalCentavos: 1200, formaPagamento: "pix" as const,
  };
  await db.insert(schema.pedidos).values([
    { ...pedido, data: "2026-12-05" },
    { ...pedido, data: "2026-12-06" },
    { ...pedido, data: "2026-12-07", status: "cancelado" as const },
    { ...pedido, data: "2026-11-30" },
  ]);
  confere("pedidos do mês (fora cancelado e mês anterior), 1 cliente", await resultadoDoMes(db, loja.id, "2026-12"), { pedidos: 2, clientes: 1, assinantes: 0 });
  confere("1º pedido marca o passo", (await passosDaLoja(db, await ler(loja.id))).find((p) => p.id === "pedido")?.feito, true);

  // Tutoriais
  confere("tutoriais com endereço único", new Set(TUTORIAIS.map((t) => t.slug)).size, TUTORIAIS.length);
  confere("todo tutorial está num grupo", TUTORIAIS.every((t) => GRUPOS.some((g) => g.id === t.grupo)), true);
  confere("todo tutorial leva a uma tela da loja", TUTORIAIS.every((t) => t.href.startsWith("/loja")), true);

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
