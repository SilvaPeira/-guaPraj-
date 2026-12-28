// Teste: assinantes além do limite do plano AJTech (cobrados da loja na mensalidade).
// Rodar: npm run test:adicionais
import { eq } from "drizzle-orm";
import { getDb, schema } from "../src/db";
import { aceitaNovoAssinante, PLANOS_APP_SUGERIDOS, textoAdicional } from "../src/lib/planos-app";
import { adicionaisPendentes, avisarMudancaPercentual, desligarAdicionais, encerrarAdicionaisAoTrocar, ligarAdicionais, registrarAdicionais, registrarAdicionaisDoDia, resumoAdicionais } from "../src/lib/adicionais";
import { cancelarAssinatura, criarAssinatura, pausarAssinatura } from "../src/lib/assinaturas";
import { avisarMensalidadesVencendo, cobrarMensalidade, confirmarMensalidade, ultimaMensalidade } from "../src/lib/mensalidade";

let falhas = 0;
function confere(nome: string, obtido: unknown, esperado: unknown) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? "OK   " : "FALHA"} ${nome}${ok ? "" : ` → obtido ${JSON.stringify(obtido)}, esperado ${JSON.stringify(esperado)}`}`);
}
const dia = (d: string) => (process.env.AGUAPRAJA_AGORA_TESTE = `${d} 10:00`);

async function main() {
  process.env.PGLITE_DIR = "memory://";
  delete process.env.MP_CLIENT_ID;
  delete process.env.MP_CLIENT_SECRET;
  dia("2026-12-01"); // terça

  const db = await getDb();
  await db.insert(schema.planosApp).values(PLANOS_APP_SUGERIDOS);
  const todos = await db.select().from(schema.planosApp);
  const completo = todos.find((p) => p.nome === "Completo")!;
  const [essencial] = await db.update(schema.planosApp).set({ limiteAssinantes: 2 }).where(eq(schema.planosApp.nome, "Essencial")).returning();
  confere("descrição do Essencial traz a regra", textoAdicional(essencial), "Passou de 2? Continue recebendo por 5% do plano de cada assinante adicional, por mês");
  confere("Completo (ilimitado) não tem a opção", textoAdicional(completo), null);

  const [dono] = await db.insert(schema.usuarios).values({ telefone: "94900000610", papel: "loja" }).returning();
  const [loja] = await db
    .insert(schema.lojas)
    .values({
      donoId: dono.id, nome: "Loja Cheia", documento: "123", telefone: "94900000610", endereco: "Rua B", bairro: "Centro", cidade: "Canaã dos Carajás",
      lat: -6.4966, lng: -49.8783, status: "aprovada", planoAppId: essencial.id, planoAppPagoAte: "2027-01-10", descontoMensalidade: 10,
      regrasHorario: { abre: "07:00", fecha: "19:00", dias: [0, 1, 2, 3, 4, 5, 6], aceitaImediato: true, prazoImediatoMin: 60, aceitaExato: true, janelaMinimaMin: 30, capacidadePorJanela: 50, taxaExtraCentavos: 0, limiteAcumulo: 4 },
    })
    .returning();
  const [galao] = await db.insert(schema.produtos).values({ lojaId: loja.id, nome: "Galão 20 L", categoria: "agua_galao", retornavel: true, precoCentavos: 1500 }).returning();
  const [plano] = await db.insert(schema.planos).values({ lojaId: loja.id, produtoId: galao.id, galoesMes: 8, precoCentavos: 10800 }).returning();

  let n = 0;
  const assinar = async () => {
    n++;
    const [c] = await db.insert(schema.usuarios).values({ telefone: `9490000070${n}`, nome: `Cliente ${n}` }).returning();
    const [e] = await db.insert(schema.enderecos).values({ usuarioId: c.id, logradouro: "Rua A", bairro: "Centro", cidade: "Canaã dos Carajás", lat: -6.4966, lng: -49.8783 }).returning();
    const id = await criarAssinatura({
      clienteId: c.id, planoId: plano.id, endereco: e, modo: "entrega", cascosComprar: 0, aceite: true,
      agenda: { frequencia: "semanal", dias: [3], qtdPorEntrega: 2, tipoHorario: "periodo", inicio: "08:00", fim: "12:00" }, // quarta
    });
    return { id, clienteId: c.id };
  };
  const recusado = () => assinar().then(() => false, () => true);
  const titulos = async () => (await db.select().from(schema.avisos).where(eq(schema.avisos.usuarioId, dono.id))).map((a) => a.titulo);
  const lojaAgora = async () => (await db.select().from(schema.lojas).where(eq(schema.lojas.id, loja.id)))[0];

  // Limite sem a opção
  const c1 = await assinar();
  await assinar();
  confere("no limite: loja avisada", (await titulos()).includes("Limite de assinantes atingido"), true);
  confere("opção desligada: o próximo é recusado", [await aceitaNovoAssinante(loja.id), await recusado()], [false, true]);

  // Ligar
  confere("percentual diferente do que viu: não liga", await ligarAdicionais(loja.id, 3), false);
  confere("liga com o percentual da tela", await ligarAdicionais(loja.id, 5), true);
  confere("guarda o aceite", [(await lojaAgora()).adicionalPercentual, (await lojaAgora()).adicionalDesde, !!(await lojaAgora()).adicionalAceiteEm], [5, "2026-12-01", true]);
  const c4 = await assinar();
  confere("primeiro adicional: loja avisada", (await titulos()).includes("Primeiro assinante adicional"), true);
  const c5 = await assinar();
  const r = (await resumoAdicionais(loja.id))!;
  confere("4 de 2: 2 adicionais, R$ 10,80 previstos", [r.total, r.adicionais, r.previstoCentavos], [4, 2, 1080]);

  // Registro no início do mês do cliente
  confere("mês do cliente ainda não começou: nada a cobrar", await registrarAdicionais(loja.id), 0);
  dia("2026-12-02");
  confere("mês começou: um valor por adicional", await registrarAdicionais(loja.id), 2);
  confere("rodar de novo no mesmo mês não repete", [await registrarAdicionais(loja.id), (await adicionaisPendentes(loja.id)).centavos], [0, 1080]);

  // Mensalidade
  const valorPlano = Math.round(essencial.precoCentavos * 0.9);
  await cobrarMensalidade(loja.id, "http://localhost");
  const m1 = (await ultimaMensalidade(loja.id))!;
  confere("mensalidade = plano com desconto + adicionais sem desconto", [m1.valorCentavos, m1.adicionaisCentavos], [valorPlano + 1080, 1080]);
  await db.update(schema.mensalidades).set({ status: "falhou" }).where(eq(schema.mensalidades.id, m1.id));
  confere("pagamento recusado: continuam pendentes", (await adicionaisPendentes(loja.id)).ids.length, 2);

  // Percentual muda: só vale depois da próxima mensalidade
  await db.update(schema.planosApp).set({ adicionalPercentual: 7.5 }).where(eq(schema.planosApp.id, essencial.id));
  await avisarMudancaPercentual(essencial.id, 7.5);
  confere("mudança de percentual: loja avisada e segue nos 5%", [(await titulos()).includes("Assinantes adicionais"), (await resumoAdicionais(loja.id))!.percentual], [true, 5]);
  await new Promise((ok) => setTimeout(ok, 5));
  await cobrarMensalidade(loja.id, "http://localhost");
  const m2 = (await ultimaMensalidade(loja.id))!;
  confere("aprovado: dá baixa", [await confirmarMensalidade(m2.id, "sim-1", "pix"), (await adicionaisPendentes(loja.id)).centavos], [true, 0]);
  confere("aviso de pagamento repetido não muda nada", [await confirmarMensalidade(m2.id, "sim-1", "pix"), (await lojaAgora()).planoAppPagoAte], [false, "2027-02-10"]);
  confere("depois de pagar, vale o percentual novo", (await resumoAdicionais(loja.id))!.percentual, 7.5);
  const [admin] = await db.insert(schema.usuarios).values({ telefone: "94900000699", papel: "admin" }).returning();
  await confirmarMensalidade(m1.id, "sim-2", "pix");
  confere("duas cobranças pagas com os mesmos adicionais: admin avisado", (await db.select().from(schema.avisos).where(eq(schema.avisos.usuarioId, admin.id))).some((a) => a.texto.includes("já tinham sido pagos")), true);

  // Mês seguinte: pausa não cobra, os mais novos é que são adicionais
  await pausarAssinatura(c5.clienteId, c5.id);
  dia("2027-01-02");
  confere("mês seguinte: só o ativo gera valor (o pausado não)", [await registrarAdicionaisDoDia(), (await adicionaisPendentes(loja.id)).centavos], [1, 810]);

  // Desligar
  await desligarAdicionais(loja.id);
  confere("desligou: não aceita novos", [await aceitaNovoAssinante(loja.id), await recusado()], [false, true]);
  dia("2027-02-02");
  confere("desligado: quem já entrou continua sendo cobrado", await registrarAdicionais(loja.id), 1);

  // Antigo cancela: o adicional passa a caber
  await cancelarAssinatura(c1.clienteId, c1.id);
  confere("um antigo cancelou: resta 1 adicional, o mais novo", (await resumoAdicionais(loja.id))!.adicionais, 1);
  dia("2027-03-02");
  await db.update(schema.lojas).set({ planoAppPagoAte: "2027-04-10" }).where(eq(schema.lojas.id, loja.id));
  confere("quem coube no limite não é mais cobrado", [await registrarAdicionais(loja.id), c4.id !== c5.id], [0, true]);

  // Lembrete soma os adicionais
  dia("2027-04-07");
  await avisarMensalidadesVencendo("2027-04-07");
  confere("lembrete mostra os adicionais", (await db.select().from(schema.avisos).where(eq(schema.avisos.usuarioId, dono.id))).some((a) => a.texto.includes("de assinantes adicionais) pelo app")), true);

  // Teste grátis e vencido não geram valor
  const conta = async (mudar: Partial<typeof schema.lojas.$inferInsert>) => {
    const [antes] = await db.select().from(schema.lojas).where(eq(schema.lojas.id, loja.id));
    await db.update(schema.lojas).set(mudar).where(eq(schema.lojas.id, loja.id));
    const k = await registrarAdicionais(loja.id);
    await db.update(schema.lojas).set({ gratisAte: antes.gratisAte, planoAppPagoAte: antes.planoAppPagoAte }).where(eq(schema.lojas.id, loja.id));
    return k;
  };
  await db.update(schema.assinaturas).set({ status: "ativa" }).where(eq(schema.assinaturas.id, c5.id));
  confere("período grátis: não cobra", await conta({ gratisAte: "2027-04-30" }), 0);
  confere("mês que começou no período grátis: não cobra depois", await conta({ gratisAte: "2027-04-06" }), 0);
  confere("plano vencido: não cobra", await conta({ planoAppPagoAte: "2027-04-01" }), 0);
  confere("em dia: cobra", await registrarAdicionais(loja.id), 1);

  // Plano ilimitado compensa (uma vez a cada 30 dias)
  await db.update(schema.planosApp).set({ precoCentavos: 4600 }).where(eq(schema.planosApp.id, completo.id));
  await registrarAdicionaisDoDia();
  await registrarAdicionaisDoDia();
  confere("avisa uma vez que o Completo compensa", (await titulos()).filter((t) => t === "O plano Completo compensa").length, 1);

  // Troca de plano
  const devido = (await adicionaisPendentes(loja.id)).centavos;
  await encerrarAdicionaisAoTrocar(loja.id, completo.id);
  await db.update(schema.lojas).set({ planoAppId: completo.id }).where(eq(schema.lojas.id, loja.id));
  confere("no Completo: sem opção, aceita à vontade", [await resumoAdicionais(loja.id), await aceitaNovoAssinante(loja.id), (await lojaAgora()).adicionalDesde], [null, true, null]);
  confere("o que já era devido continua para a próxima mensalidade", [devido > 0, (await adicionaisPendentes(loja.id)).centavos === devido], [true, true]);

  if (falhas) {
    console.log(`\n${falhas} falha(s).`);
    process.exit(1);
  }
  console.log("\nTudo certo.");
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
