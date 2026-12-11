import { expect, test, type Page } from "@playwright/test";
import {
  cartela,
  contextoGravando,
  contextoSimples,
  digitar,
  legenda,
  marcarNoMapa,
  pausa,
  rolar,
  salvarVideo,
  sessaoDe,
  SENHA,
  tocar,
} from "./gravar";

/**
 * Vídeos de demonstração do /como-funciona. Loja e clientes fictícios (celulares que não existem).
 * Cada test grava um vídeo; os "preparar" arrumam os dados sem gravar.
 */
const TEL = { admin: "94990000009", loja: "94990000001", cliente: "94990000002" };
const LOJA = "Distribuidora Exemplo";
let lojaId = "";
let dataPedido = "";

async function comoAdmin(browser: Parameters<typeof sessaoDe>[0], acao: (page: Page) => Promise<void>) {
  const ctx = await contextoSimples(browser);
  await ctx.addCookies((await sessaoDe(browser, TEL.admin)).cookies);
  const page = await ctx.newPage();
  await acao(page);
  await ctx.close();
}

test.describe.serial("Vídeos", () => {
  test("preparar: planos do ÁguaPrajá", async ({ browser }) => {
    await comoAdmin(browser, async (page) => {
      await page.goto("/admin/planos");
      await page.getByRole("button", { name: "Criar os planos Essencial e Completo" }).click();
      await expect(page.locator("article", { hasText: "Completo" })).toBeVisible();
    });
  });

  test("vídeo: cadastrar a distribuidora", async ({ browser }) => {
    const ctx = await contextoGravando(browser);
    const page = await ctx.newPage();
    await cartela(page, "Cadastre sua distribuidora", "Em poucos minutos, direto do celular. Sem instalar nada.");
    await page.goto("/entrar?para=loja");
    await legenda(page, "1. Entre com o celular da loja");
    await digitar(page, page.getByLabel("Seu celular"), TEL.loja);
    await tocar(page, page.getByRole("button", { name: "Continuar" }));
    await legenda(page, "2. Crie uma senha", 1200);
    await digitar(page, page.getByLabel("Crie uma senha (mínimo 6)"), SENHA);
    await digitar(page, page.getByLabel("Repita a senha"), SENHA);
    await tocar(page, page.getByRole("button", { name: "Criar conta e entrar" }), 1500);

    await legenda(page, "3. Dados da loja: nome, CNPJ ou MEI e WhatsApp", 1200);
    await digitar(page, page.getByLabel("Nome da loja"), LOJA);
    await digitar(page, page.getByLabel("CNPJ ou MEI"), "12345678000199");
    await digitar(page, page.getByLabel("WhatsApp da loja"), TEL.loja);
    await digitar(page, page.getByLabel("Marcas de água que vende"), "Cristal");
    await legenda(page, "4. Endereço e o ponto da loja no mapa", 1200);
    await digitar(page, page.locator("input[name=bairro]"), "Centro");
    await digitar(page, page.locator("input[name=logradouro]"), "Av. Principal");
    await digitar(page, page.locator("input[name=numero]"), "100");
    await marcarNoMapa(page);
    await legenda(page, "5. Até onde entrega, taxa e preço do galão", 1200);
    await digitar(page, page.getByLabel("Entrego até (km)"), "10");
    await digitar(page, page.getByLabel("Taxa de entrega (R$)"), "3");
    await digitar(page, page.getByLabel("Galão 20 L avulso (R$)"), "12");
    await digitar(page, page.getByLabel("Casco vazio (R$)"), "30");
    await legenda(page, "6. Dias e horário de atendimento", 1200);
    await tocar(page, page.locator("label.chip", { hasText: "Dom" }), 500);
    await page.getByLabel("Abre").fill("06:00");
    await page.getByLabel("Fecha").fill("22:00");
    await pausa(page, 800);
    await legenda(page, "7. Confirme o selo fiscal da água e aceite os termos", 1200);
    await tocar(page, page.locator("label", { hasText: "Selo Fiscal de Controle" }).locator("input"), 400);
    await tocar(page, page.locator("label", { hasText: "Aceito os" }).locator("input"), 400);
    await tocar(page, page.getByRole("button", { name: "Enviar cadastro para análise" }), 1500);
    await expect(page).toHaveURL(/\/loja$/);
    await legenda(page, "Pronto! Enquanto conferimos seus dados, o guia mostra os próximos passos.", 4000);
    await rolar(page, 300, 2500);
    await cartela(page, "Simples assim.", "Cadastre a sua em águaprajá.tech → Sou distribuidora.");
    await salvarVideo(page, "cadastro-distribuidora");
  });

  test("preparar: admin aprova a loja", async ({ browser }) => {
    await comoAdmin(browser, async (page) => {
      await page.goto("/admin/lojas");
      const cartao = page.locator("article", { hasText: LOJA });
      await cartao.getByRole("button", { name: "Aprovar" }).click();
      await expect(cartao.getByRole("button", { name: "Aprovar" })).toHaveCount(0);
    });
  });

  test("vídeo: montar o catálogo", async ({ browser }) => {
    const ctx = await contextoGravando(browser, await sessaoDe(browser, TEL.loja));
    const page = await ctx.newPage();
    await cartela(page, "Monte seu catálogo", "Galão, água mineral, gás, gelo, bebidas: o cliente pede tudo junto.");
    await page.goto("/loja/produtos");
    await legenda(page, "O galão já vem cadastrado com o seu preço.", 2600);
    const form = page.locator("form", { hasText: "Adicionar produto" });
    await legenda(page, "Para vender mais coisas, preencha “Adicionar produto”.", 1200);
    await digitar(page, form.getByLabel("Nome"), "Água mineral 500 ml (fardo com 12)");
    await digitar(page, form.getByLabel("Marca"), "Cristal");
    const categorias = await form.getByLabel("Categoria").locator("option").allInnerTexts();
    const agua = categorias.find((c) => /^Água/i.test(c.trim()) && !/galão/i.test(c));
    if (agua) await form.getByLabel("Categoria").selectOption({ label: agua.trim() });
    await pausa(page, 600);
    await digitar(page, form.getByLabel("Preço normal (R$)"), "18");
    await digitar(page, form.getByLabel("Quantidade em estoque"), "30");
    await legenda(page, "Com o estoque, o app avisa quando estiver acabando.", 1200);
    await tocar(page, form.getByRole("button", { name: "Adicionar", exact: true }), 1500);
    await expect(page.getByText("Água mineral 500 ml (fardo com 12)").first()).toBeVisible();
    await legenda(page, "Pronto: já aparece para os clientes. Acabou? Toque em “Marcar em falta”.", 3200);
    await cartela(page, "Seu catálogo no celular do cliente.", "Com preço, foto e estoque sempre certos.");
    await salvarVideo(page, "catalogo");
  });

  test("vídeo: criar planos de assinatura", async ({ browser }) => {
    const ctx = await contextoGravando(browser, await sessaoDe(browser, TEL.loja));
    const page = await ctx.newPage();
    await cartela(page, "Crie planos mensais", "O cliente assina, você garante a venda todo mês.");
    await page.goto("/loja/planos");
    await legenda(page, "Em Planos, o jeito mais rápido é usar os planos sugeridos.", 2200);
    await tocar(page, page.getByRole("button", { name: "Usar planos sugeridos" }), 1800);
    await expect(page.locator("li.cartao").filter({ hasText: /galões\/mês · R\$/ }).first()).toBeVisible();
    await legenda(page, "Pronto: 6 planos com preço calculado a partir do seu galão.", 2600);
    await rolar(page, 350, 1800);
    await legenda(page, "Quer outro? Gere pelo valor do galão, com desconto ou acréscimo.", 1200);
    const gerador = page.locator("form", { hasText: "Gerar planos pelo valor do galão" });
    await tocar(page, gerador.locator("label", { hasText: "Um plano" }), 600);
    await digitar(page, gerador.getByLabel("Galões por mês"), "4");
    await tocar(page, gerador.locator("label", { hasText: "− Desconto" }), 600);
    await digitar(page, gerador.getByLabel("Percentual do ajuste"), "5");
    await pausa(page, 1200);
    await tocar(page, gerador.getByRole("button", { name: "Gerar 1 plano" }), 1500);
    await expect(gerador.getByRole("status")).toContainText("1 plano criado");
    await legenda(page, "Os planos já aparecem para os clientes da sua área.", 3000);
    await cartela(page, "Venda recorrente, sem esforço.", "As entregas do plano entram sozinhas na sua agenda.");
    await salvarVideo(page, "planos");
  });

  test("vídeo: entrega, horários e Pix", async ({ browser }) => {
    const ctx = await contextoGravando(browser, await sessaoDe(browser, TEL.loja));
    const page = await ctx.newPage();
    await cartela(page, "Entrega, horários e Pix", "Configure uma vez e pronto.");
    await page.goto("/loja/ajustes");
    await legenda(page, "Em Ajustes ficam a entrega, a taxa e os horários. Toque em Editar ajustes.", 1200);
    await tocar(page, page.getByRole("button", { name: "Editar ajustes" }), 1000);
    await digitar(page, page.getByLabel("Taxa de entrega (R$)"), "2");
    await rolar(page, 500, 1500);
    await legenda(page, "Escolha os horários que o cliente pode pedir.", 2000);
    await tocar(page, page.getByRole("button", { name: "Salvar ajustes" }), 1500);
    await legenda(page, "Agora o Pix: o cliente paga na entrega com a sua chave.", 1200);
    await page.goto("/loja/pagamentos");
    await pausa(page, 1200);
    const pix = page.locator("section", { hasText: "Pix da loja" });
    await pix.getByLabel("Tipo da chave").selectOption("cnpj");
    await pausa(page, 600);
    await digitar(page, pix.getByLabel("Chave Pix"), "11.222.333/0001-81");
    await digitar(page, pix.getByLabel("Nome de quem recebe"), "Distribuidora Exemplo");
    await tocar(page, pix.getByRole("button", { name: "Salvar chave Pix" }), 1500);
    await expect(pix.getByRole("status")).toContainText("Chave Pix salva");
    await legenda(page, "Quer receber pelo app (Pix ou cartão)? Conecte o Mercado Pago aqui mesmo.", 3200);
    await cartela(page, "Tudo configurado.", "Agora é só receber os pedidos.");
    await salvarVideo(page, "entrega-e-pix");
  });

  test("vídeo: cliente faz o pedido pelo app", async ({ browser }) => {
    const ctx = await contextoGravando(browser);
    const page = await ctx.newPage();
    await cartela(page, "Como o cliente pede", "Do jeito que o seu cliente vê: rápido, sem esperar resposta no WhatsApp.");
    await page.goto("/entrar");
    await legenda(page, "O cliente entra com o celular e cria uma senha.", 1200);
    await digitar(page, page.getByLabel("Seu celular"), TEL.cliente);
    await tocar(page, page.getByRole("button", { name: "Continuar" }));
    await digitar(page, page.getByLabel("Crie uma senha (mínimo 6)"), SENHA);
    await digitar(page, page.getByLabel("Repita a senha"), SENHA);
    await tocar(page, page.getByRole("button", { name: "Criar conta e entrar" }), 1500);
    await legenda(page, "Informa o nome e o endereço de entrega (uma vez só).", 1200);
    await digitar(page, page.getByLabel("Seu nome"), "Maria");
    await page.locator("select[name=cidade]").selectOption("Canaã dos Carajás");
    await digitar(page, page.getByLabel("Bairro", { exact: true }), "Centro");
    await digitar(page, page.getByLabel("Rua", { exact: true }), "Rua das Flores");
    await digitar(page, page.getByLabel("Número", { exact: true }), "45");
    await marcarNoMapa(page);
    await tocar(page, page.locator("label", { hasText: "Li e aceito" }).locator("input"), 400);
    await tocar(page, page.getByRole("button", { name: "Salvar e continuar" }), 1800);
    await expect(page).toHaveURL(/\/inicio/);
    await legenda(page, "No Catálogo aparecem as distribuidoras que entregam no endereço dele.", 1200);
    await tocar(page, page.getByRole("navigation", { name: "Menu" }).getByRole("link", { name: "Catálogo" }), 1500);
    const loja = page.locator("section", { hasText: LOJA });
    await tocar(page, loja.getByRole("link", { name: "Fazer pedido" }), 1500);
    await expect(page).toHaveURL(/\/pedir\//);
    lojaId = page.url().match(/pedir\/([0-9a-f-]{36})/)![1];
    await legenda(page, "Escolhe quantos galões e o que mais quiser.", 1500);
    await tocar(page, page.getByRole("button", { name: "Mais galões" }), 800);
    await legenda(page, "Escolhe o dia e o horário da entrega.", 1200);
    await tocar(page, page.locator("label.chip", { hasText: /^Amanhã/ }), 600);
    await tocar(page, page.locator("label", { hasText: "Manhã ou tarde" }), 600);
    await tocar(page, page.locator("label.chip", { hasText: /^Manhã \(/ }), 600);
    dataPedido = (await page.locator("input[name=data]:checked").getAttribute("value"))!;
    await legenda(page, "E como vai pagar: aqui, Pix na entrega.", 1200);
    const naEntrega = page.locator("label", { hasText: "Na entrega" });
    if (await naEntrega.count()) await tocar(page, naEntrega, 600);
    await tocar(page, page.getByRole("group", { name: "Como vai pagar?" }).locator("label", { hasText: "Pix" }), 800);
    await tocar(page, page.getByRole("button", { name: /Confirmar pedido/ }), 2000);
    await expect(page).toHaveURL(/\/pedidos\//);
    await legenda(page, "Pedido feito! O cliente acompanha tudo por aqui e a loja recebe o aviso na hora.", 4000);
    await cartela(page, "Menos mensagem, nenhum pedido esquecido.", "Tudo chega pronto na agenda da loja.");
    await salvarVideo(page, "cliente-pedido");
  });

  test("vídeo: agenda da loja (confirmar e entregar)", async ({ browser }) => {
    const ctx = await contextoGravando(browser, await sessaoDe(browser, TEL.loja));
    const page = await ctx.newPage();
    await cartela(page, "Sua agenda de entregas", "Pedidos do app e entregas dos planos, numa lista só.");
    await page.goto(`/loja?data=${dataPedido}`);
    const cartao = page.locator("article", { hasText: "Maria" });
    await expect(cartao).toBeVisible();
    await cartao.evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "center" }));
    await legenda(page, "O pedido chega com endereço, horário e forma de pagamento.", 3000);
    await legenda(page, "Toque em Confirmar: o cliente fica sabendo na hora.", 900);
    await tocar(page, cartao.getByRole("button", { name: "Confirmar", exact: true }), 1500);
    await legenda(page, "Na hora de sair: “Saiu para entrega”.", 900);
    await tocar(page, cartao.getByRole("button", { name: "Saiu para entrega" }), 1500);
    await legenda(page, "Entregou? Toque em Entregue e confira os cascos.", 900);
    await tocar(page, cartao.getByRole("button", { name: "Entregue", exact: true }), 1500);
    const confirmar = cartao.getByRole("button", { name: "Confirmar entrega" });
    if (await confirmar.isVisible().catch(() => false)) await tocar(page, confirmar, 1500);
    await expect(cartao.getByText("Entregue", { exact: true }).first()).toBeVisible();
    await legenda(page, "Pronto! O financeiro e o controle de cascos se atualizam sozinhos.", 3500);
    await cartela(page, "Organizado do pedido à entrega.", "Com entregadores, cada um vê só as entregas dele.");
    await salvarVideo(page, "agenda");
  });

  test("vídeo: cliente assina um plano", async ({ browser }) => {
    const ctx = await contextoGravando(browser, await sessaoDe(browser, TEL.cliente));
    const page = await ctx.newPage();
    await cartela(page, "Como o cliente assina um plano", "Água garantida todo mês, sem precisar pedir.");
    await page.goto(`/lojas/${lojaId}`);
    await legenda(page, "Na página da loja, o cliente vê os planos mensais.", 1200);
    const plano = page.getByRole("link", { name: /galões\/mês/ }).first();
    await tocar(page, plano, 1500);
    await expect(page).toHaveURL(/\/assinar\//);
    await legenda(page, "Escolhe o dia e o horário das entregas e vê quanto fica por mês.", 2500);
    await rolar(page, 450, 2000);
    await rolar(page, 450, 2000);
    await tocar(page, page.locator("input[name=aceite]"), 600);
    await tocar(page, page.getByRole("button", { name: /Assinar por R\$/ }), 2000);
    await expect(page).toHaveURL(/\/assinatura/);
    await legenda(page, "Assinado! As entregas já entram na agenda da loja. Dá para pausar ou cancelar pelo app.", 4000);
    await cartela(page, "Venda garantida todo mês.", "Seu cliente nunca mais fica sem água.");
    await salvarVideo(page, "cliente-assina");
  });

  test("vídeo: divulgar para os clientes", async ({ browser }) => {
    const ctx = await contextoGravando(browser, await sessaoDe(browser, TEL.loja));
    await ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
    const page = await ctx.newPage();
    await cartela(page, "Traga seus clientes do WhatsApp", "Mensagens prontas para mandar, com o link da sua loja.");
    await page.goto("/loja");
    await legenda(page, "No Início, toque em Divulgar.", 600);
    await tocar(page, page.getByRole("link", { name: /^Divulgar/ }), 1800);
    await expect(page).toHaveURL(/\/loja\/divulgar/);
    await legenda(page, "Veja os resultados do mês e um passo a passo para a primeira semana.", 2500);
    await rolar(page, 700, 1800);
    await rolar(page, 600, 1500);
    const convite = page.locator("article", { hasText: "Convite para pedir pelo app" });
    await convite.evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "center" }));
    await legenda(page, "Mensagens prontas: copie ou mande direto no WhatsApp.", 1500);
    await tocar(page, convite.getByRole("button", { name: "Copiar texto" }), 1500);
    await rolar(page, 900, 1500);
    await legenda(page, "Tem também texto para o status e para a mensagem automática do WhatsApp Business.", 2800);
    await cartela(page, "Seu cliente pedindo pelo app.", "E você com menos mensagem para responder.");
    await salvarVideo(page, "divulgar");
  });
});
