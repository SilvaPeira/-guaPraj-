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
  telaInicial,
  tocar,
} from "./gravar";

/**
 * Vídeos de demonstração do /como-funciona. Loja e clientes fictícios (celulares que não existem).
 * Cada test grava um vídeo; os "preparar" arrumam os dados sem gravar.
 */
const TEL = { admin: "94990000009", loja: "94990000001", cliente: "94990000002", cliente2: "94990000003", cliente3: "94990000004", entregador: "94990000005" };
const LOJA = "Distribuidora Exemplo";
const ENTREGADOR = "Carlos";
let lojaId = "";
let slug = "";
let dataPedido = "";

async function comoAdmin(browser: Parameters<typeof sessaoDe>[0], acao: (page: Page) => Promise<void>) {
  const ctx = await contextoSimples(browser);
  await ctx.addCookies((await sessaoDe(browser, TEL.admin)).cookies);
  const page = await ctx.newPage();
  await acao(page);
  await ctx.close();
}

/** Pedido de 1 galão, pago na entrega, sem gravar. Cadastra o cliente se ele ainda não existe. */
async function fazerPedido(browser: Parameters<typeof sessaoDe>[0], telefone: string, nome: string, rua: string, ponto: { x: number; y: number }, quando: RegExp) {
  const ctx = await contextoSimples(browser);
  await ctx.addCookies((await sessaoDe(browser, telefone)).cookies);
  const page = await ctx.newPage();
  await page.goto("/inicio");
  await page.waitForURL(/\/(inicio|cadastro)/);
  if (page.url().includes("/cadastro")) {
    await page.getByLabel("Seu nome").fill(nome);
    await page.locator("select[name=cidade]").selectOption("Canaã dos Carajás");
    await page.locator("input[name=bairro]").fill("Centro");
    await page.locator("input[name=logradouro]").fill(rua);
    await page.locator("input[name=numero]").fill("20");
    await marcarNoMapa(page, ponto);
    await page.locator("label", { hasText: "Li e aceito" }).locator("input").check();
    await page.getByRole("button", { name: "Salvar e continuar" }).click();
    await expect(page).toHaveURL(/\/inicio/);
  }
  await page.goto(`/pedir/${lojaId}`);
  const mais = page.getByRole("button", { name: "Mais galões" });
  if (!(await page.getByText("Tenho casco para trocar").isVisible())) await mais.click();
  await page.locator("label.chip", { hasText: quando }).click();
  if (quando.source.includes("Amanhã")) {
    await page.locator("label", { hasText: "Manhã ou tarde" }).click();
    await page.locator("label.chip", { hasText: /^Manhã \(/ }).click();
  }
  const naEntrega = page.locator("label", { hasText: "Na entrega" });
  if (await naEntrega.count()) await naEntrega.click();
  await page.getByRole("group", { name: "Como vai pagar?" }).locator("label", { hasText: "Dinheiro" }).click();
  await page.getByRole("button", { name: /Confirmar pedido/ }).click();
  await expect(page).toHaveURL(/\/pedidos\//);
  await ctx.close();
}

/** A loja mexe na agenda sem gravar. */
async function naAgenda(browser: Parameters<typeof sessaoDe>[0], rota: string, acao: (page: Page) => Promise<void>) {
  const ctx = await contextoSimples(browser);
  await ctx.addCookies((await sessaoDe(browser, TEL.loja)).cookies);
  const page = await ctx.newPage();
  await page.goto(rota);
  await acao(page);
  await ctx.close();
}

test.describe.serial("Vídeos", () => {
  test("preparar: planos da AJTech", async ({ browser }) => {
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

    await legenda(page, "3. Dados da loja: nome, documento e WhatsApp", 1200);
    await digitar(page, page.getByLabel("Nome da loja"), LOJA);
    await legenda(page, "Ainda não tem CNPJ? Dá para começar com o CPF do responsável.", 1200);
    await tocar(page, page.getByLabel("Meu negócio ainda não tem CNPJ"), 900);
    await digitar(page, page.getByLabel("Nome completo do responsável"), "Paulo Exemplo da Silva");
    await digitar(page, page.getByLabel("CPF do responsável"), "529.982.247-25");
    await tocar(page, page.locator("input[name=declaracao]"), 600);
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
    await digitar(page, form.getByLabel("Nome"), "Água mineral 500 ml");
    await digitar(page, form.getByLabel("Marca"), "Cristal");
    const categorias = await form.getByLabel("Categoria").locator("option").allInnerTexts();
    const agua = categorias.find((c) => /^Água/i.test(c.trim()) && !/galão/i.test(c));
    if (agua) await form.getByLabel("Categoria").selectOption({ label: agua.trim() });
    await pausa(page, 600);
    await digitar(page, form.getByLabel("Preço da unidade (R$)"), "2,50");
    await digitar(page, form.getByLabel("Quantidade em estoque"), "120");
    await legenda(page, "Vende em fardo ou caixa? O cliente escolhe entre a unidade e o fardo.", 1200);
    await tocar(page, form.getByLabel("Também vendo em fardo ou caixa"), 700);
    await digitar(page, form.getByLabel("Unidades no fardo"), "12");
    await digitar(page, form.getByLabel("Preço do fardo (R$)"), "24");
    await legenda(page, "Com o estoque, o app avisa quando estiver acabando.", 1200);
    await tocar(page, form.getByRole("button", { name: "Adicionar", exact: true }), 1500);
    await expect(page.locator("li", { hasText: "Água mineral 500 ml" }).first()).toBeVisible();
    await page.locator("li", { hasText: "Água mineral 500 ml" }).first().evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "center" }));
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
    await pix.getByLabel("Tipo da chave").selectOption("email");
    await pausa(page, 600);
    await digitar(page, pix.getByLabel("Chave Pix"), "pix@exemplo.com");
    await digitar(page, pix.getByLabel("Nome de quem recebe"), "Distribuidora Exemplo");
    await tocar(page, pix.getByRole("button", { name: "Salvar chave Pix" }), 1500);
    await expect(pix.getByRole("status")).toContainText("Chave Pix salva");
    await legenda(page, "Quer receber pelo app (Pix ou cartão)? Conecte o Mercado Pago aqui mesmo.", 3200);
    await cartela(page, "Tudo configurado.", "Agora é só receber os pedidos.");
    await salvarVideo(page, "entrega-e-pix");
  });

  test("vídeo: app com a cara da loja", async ({ browser }) => {
    const ctx = await contextoGravando(browser, await sessaoDe(browser, TEL.loja));
    const page = await ctx.newPage();
    await cartela(page, "O app com a cara da sua loja", "Seu nome, suas cores e o seu link. No plano Completo.");
    await page.goto("/loja/marca");
    await legenda(page, "Em Meu app, veja como o seu app vai ficar.", 1200, "embaixo");
    await tocar(page, page.getByRole("button", { name: "Editar a cara do meu app" }), 900);
    await legenda(page, "Escolha uma combinação de cores: a prévia muda na hora.", 900, "embaixo");
    await tocar(page, page.getByRole("button", { name: "Açaí", exact: true }), 1500);
    await tocar(page, page.getByRole("button", { name: "Rio", exact: true }), 1500);
    await legenda(page, "Escreva a frase que aparece no topo.", 700, "embaixo");
    await digitar(page, page.getByLabel("Título do topo"), "Água geladinha na sua porta.");
    await legenda(page, "Gostou? Toque em Salvar.", 700);
    await tocar(page, page.getByRole("button", { name: "Salvar a cara do meu app" }), 1800);
    const abrir = page.getByRole("link", { name: "Abrir meu app" });
    await expect(page.getByRole("button", { name: "Editar a cara do meu app" })).toBeVisible();
    slug = (await abrir.getAttribute("href"))!.split("/").pop()!;
    await legenda(page, "Pronto! É isto que o seu cliente vê ao abrir o seu link.", 100, "embaixo");
    await page.goto(`/l/${slug}`);
    await legenda(page, "Pronto! É isto que o seu cliente vê ao abrir o seu link.", 3000, "embaixo");
    await rolar(page, 420, 2200);
    await cartela(page, "É o app da sua distribuidora.", "O cliente instala com o seu nome e o seu ícone.");
    await salvarVideo(page, "meu-app");
  });

  test("preparar: entregador", async ({ browser }) => {
    const ctx = await contextoSimples(browser);
    await ctx.addCookies((await sessaoDe(browser, TEL.loja)).cookies);
    const page = await ctx.newPage();
    // Foto ilustrada (desenho), não é de ninguém.
    const foto = await ctx.newPage();
    await foto.setContent(`<body style="margin:0"><svg width="300" height="300" viewBox="0 0 100 100"><rect width="100" height="100" fill="#bfe4f5"/><path d="M14 100c2-24 18-32 36-32s34 8 36 32z" fill="#1d5fd1"/><circle cx="50" cy="44" r="20" fill="#c98f65"/><path d="M28 40a22 22 0 0 1 44 0z" fill="#1a4fc4"/><path d="M50 36h32v5H50z" fill="#1a4fc4"/><circle cx="43" cy="47" r="2" fill="#222"/><circle cx="57" cy="47" r="2" fill="#222"/><path d="M43 54q7 6 14 0" stroke="#222" stroke-width="2" fill="none"/></svg></body>`);
    const png = await foto.locator("svg").screenshot();
    await foto.close();
    await page.goto("/loja/equipe");
    const form = page.locator("form", { hasText: "Cadastrar entregador" });
    await form.getByLabel("Nome").fill(ENTREGADOR);
    await form.getByLabel("Celular (WhatsApp)").fill(TEL.entregador);
    await form.getByLabel("Senha de acesso").fill(SENHA);
    await form.getByLabel("Repita a senha").fill(SENHA);
    await form.getByLabel("CPF").fill("111.444.777-35");
    await form.locator("input[type=file]").setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: png });
    await expect(form.getByRole("img", { name: "Foto do entregador" })).toBeVisible();
    await form.getByRole("button", { name: "Cadastrar" }).click();
    await expect(page.getByRole("status")).toContainText(`${ENTREGADOR} cadastrado`);
    await ctx.close();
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
    await legenda(page, "Escolhe o produto, em unidade ou fardo, e põe no carrinho.", 1200);
    await tocar(page, loja.getByRole("button", { name: "Adicionar Água mineral 500 ml" }), 1200);
    const janela = page.getByRole("dialog", { name: "Água mineral 500 ml" });
    await tocar(page, janela.getByText(/^Fardo · /), 900);
    await tocar(page, janela.getByRole("button", { name: /Adicionar ao carrinho/ }), 1200);
    await tocar(page, page.getByRole("link", { name: /Ver carrinho/ }), 1500);
    await expect(page).toHaveURL(/\/pedir\//);
    lojaId = page.url().match(/pedir\/([0-9a-f-]{36})/)![1];
    await legenda(page, "Quer galão também? É só somar no mesmo pedido.", 1500);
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
    await legenda(page, "Pedido feito! A loja recebe o aviso na hora.", 2800);
    await naAgenda(browser, `/loja?data=${dataPedido}`, async (p) => {
      const cartao = p.locator("article", { hasText: "Maria" });
      await cartao.getByRole("button", { name: "Confirmar", exact: true }).click();
      await cartao.getByRole("button", { name: "Saiu para entrega" }).click();
      await expect(cartao.getByRole("button", { name: "Entregue", exact: true })).toBeVisible();
    });
    await page.goto(new URL(page.url()).pathname);
    const etapas = page.getByRole("region", { name: "Seu entregador" });
    await expect(etapas).toBeVisible();
    await etapas.evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "center" }));
    await legenda(page, "O cliente acompanha cada etapa e vê quem vai entregar.", 4500);
    await cartela(page, "Menos mensagem, nenhum pedido esquecido.", "Tudo chega pronto na agenda da loja.");
    await salvarVideo(page, "cliente-pedido");
  });

  test("preparar: pedido do João", async ({ browser }) => {
    await fazerPedido(browser, TEL.cliente2, "João", "Rua do Comércio", { x: 200, y: 90 }, /^Amanhã/);
  });

  test("vídeo: agenda da loja (confirmar e entregar)", async ({ browser }) => {
    const ctx = await contextoGravando(browser, await sessaoDe(browser, TEL.loja));
    const page = await ctx.newPage();
    await cartela(page, "Sua agenda de entregas", "Pedidos do app e entregas dos planos, numa lista só.");
    await page.goto(`/loja?data=${dataPedido}`);
    const cartao = page.locator("article", { hasText: "João" });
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
    await cartao.evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "center" }));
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
    await legenda(page, "Assinado! As entregas já entram na agenda da loja.", 2800);
    await legenda(page, "Não vai estar em casa? Pule uma entrega com um toque.", 1200);
    await tocar(page, page.getByRole("button", { name: "Pular", exact: true }).first(), 1800);
    await expect(page.getByRole("button", { name: "Desfazer" })).toBeVisible();
    await legenda(page, "Vai viajar? Pause o plano e volte quando quiser.", 1000);
    await tocar(page, page.getByText("Pausar o plano (viagem, férias)"), 2800);
    await legenda(page, "Também dá para mudar o dia, trocar de plano ou cancelar.", 2800);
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
    await legenda(page, "E o cartaz com QR code, pronto para imprimir.", 1000);
    const cartaz = page.getByRole("link", { name: "Imprimir cartaz" });
    await cartaz.evaluate((el) => el.removeAttribute("target"));
    await tocar(page, cartaz, 1800);
    await expect(page).toHaveURL(/\/loja\/marca\/cartaz/);
    await legenda(page, "Com as suas cores, os seus planos e o QR code do seu app.", 4000, "embaixo");
    await cartela(page, "Seu cliente pedindo pelo app.", "E você com menos mensagem para responder.");
    await salvarVideo(page, "divulgar");
  });

  test("preparar: pedidos de hoje para a rota", async ({ browser }) => {
    await fazerPedido(browser, TEL.cliente2, "João", "Rua do Comércio", { x: 230, y: 60 }, /^Hoje/);
    await fazerPedido(browser, TEL.cliente3, "Ana", "Rua das Palmeiras", { x: 110, y: 170 }, /^Hoje/);
    await naAgenda(browser, "/loja", async (page) => {
      for (const nome of ["João", "Ana"]) {
        const cartao = page.locator("article", { hasText: nome });
        await cartao.getByRole("button", { name: "Confirmar", exact: true }).click();
        await expect(cartao.locator(".selo", { hasText: ENTREGADOR })).toBeVisible();
      }
    });
  });

  test("vídeo: entregador e a rota do dia", async ({ browser }) => {
    const ctx = await contextoGravando(browser, await sessaoDe(browser, TEL.entregador));
    const page = await ctx.newPage();
    await cartela(page, "O dia do entregador", "Cada um vê só as entregas dele, na ordem da rota.");
    await page.goto("/entregas");
    await legenda(page, "O entregador entra com o celular e a senha que a loja criou.", 2600);
    const rota = page.getByRole("region", { name: "Rota de entregas" });
    await rota.evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "center" }));
    await legenda(page, "A rota de hoje já vem montada, na ordem das paradas.", 1500);
    await tocar(page, rota.getByRole("button", { name: "Ver a ordem das paradas" }), 2800);
    await legenda(page, "Um toque abre todas as paradas no Google Maps.", 800);
    // Só mostra o toque: o mapa abriria em outra aba, fora do vídeo.
    const maps = rota.getByRole("link", { name: "Abrir rota no Google Maps" });
    await maps.evaluate((el) => el.addEventListener("click", (e) => e.preventDefault()));
    await tocar(page, maps, 1500);
    const cartao = page.locator("article", { hasText: "Ana" });
    await legenda(page, "Em cada entrega: endereço, WhatsApp do cliente e o que levar.", 600);
    await cartao.evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "center" }));
    await pausa(page, 2600);
    await legenda(page, "Saiu? O cliente é avisado na hora.", 700);
    await tocar(page, cartao.getByRole("button", { name: "Saiu para entrega" }), 1500);
    await legenda(page, "Entregou? Confirme e siga para a próxima.", 700);
    await tocar(page, cartao.getByRole("button", { name: "Entregue", exact: true }), 1500);
    const confirmar = cartao.getByRole("button", { name: "Confirmar entrega" });
    if (await confirmar.isVisible().catch(() => false)) await tocar(page, confirmar, 1500);
    await expect(cartao.getByText("Entregue", { exact: true }).first()).toBeVisible();
    await pausa(page, 1800);
    await cartela(page, "Sem papel e sem ligação.", "A loja acompanha cada entrega pela agenda.");
    await salvarVideo(page, "entregador");
  });

  test("vídeo: controle de cascos", async ({ browser }) => {
    const ctx = await contextoGravando(browser, await sessaoDe(browser, TEL.loja));
    const page = await ctx.newPage();
    await cartela(page, "Controle de cascos", "Saiba quantos vasilhames você tem e com quem estão.");
    await page.goto("/loja/cascos");
    await legenda(page, "Informe quantos cascos a loja tem ao todo.", 1200);
    await digitar(page, page.getByLabel("Quantos cascos a loja tem ao todo?"), "50");
    await tocar(page, page.getByRole("button", { name: "Salvar", exact: true }).first(), 1500);
    await expect(page.getByText("Total salvo.")).toBeVisible();
    await legenda(page, "Em Regras, ligue o empréstimo grátis ou o aluguel.", 900);
    await tocar(page, page.getByRole("link", { name: /Regras de comodato, aluguel e validade/ }), 1500);
    await expect(page).toHaveURL(/\/loja\/cascos\/regras/);
    await tocar(page, page.getByRole("button", { name: "Editar regras" }), 700);
    await tocar(page, page.getByLabel(/Comodato \(empréstimo grátis\)/), 700);
    await digitar(page, page.getByLabel("Limite por cliente").first(), "2");
    await digitar(page, page.getByLabel("Prazo para devolver (dias)"), "30");
    await tocar(page, page.getByRole("button", { name: "Salvar regras" }), 1500);
    await expect(page.getByText("Regras salvas.")).toBeVisible();
    await page.goto("/loja/cascos");
    const lanc = page.getByRole("region", { name: "Lançar entrada, baixa ou empréstimo" });
    await legenda(page, "Emprestou um casco? Lance para o cliente.", 900);
    await tocar(page, lanc.getByText("Emprestei a um cliente"), 800);
    await lanc.locator("select[name=clienteId]").selectOption({ label: "Maria" });
    await pausa(page, 900);
    await digitar(page, lanc.getByLabel("Quantos"), "1");
    await tocar(page, lanc.getByRole("button", { name: "Lançar" }), 1500);
    await expect(lanc.getByRole("status")).toContainText("Lançado.");
    const item = page.locator("li").filter({ hasText: "Maria" }).filter({ has: page.getByRole("button", { name: "Devolveu 1" }) }).first();
    await item.evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "center" }));
    await legenda(page, "Pronto: você vê com quem está e até quando devolver.", 3200);
    await legenda(page, "Voltou? Toque em Devolveu. Tudo fica no histórico.", 700);
    await tocar(page, item.getByRole("button", { name: "Devolveu 1" }), 2200);
    await cartela(page, "Nenhum casco perdido.", "As trocas de cada entrega entram na conta sozinhas.");
    await salvarVideo(page, "cascos");
  });

  test("vídeo: instalar o app no celular", async ({ browser }) => {
    const ctx = await contextoGravando(browser);
    // Mostra o passo a passo do aparelho (o pedido automático do navegador não aparece na gravação).
    await ctx.addInitScript(() => window.addEventListener("beforeinstallprompt", (e) => e.stopImmediatePropagation(), true));
    const page = await ctx.newPage();
    await cartela(page, "Instale o app no celular", "Grátis, sem Play Store nem App Store.");
    await page.goto("/");
    await legenda(page, "Abra águaprajá.tech no navegador do celular.", 2600);
    await legenda(page, "Toque em “Instalar o app”.", 700);
    await tocar(page, page.getByRole("button", { name: /Instalar o app AJTech/ }), 1200);
    await legenda(page, "No Android, confirme a instalação ou siga estes passos.", 4200);
    await telaInicial(page);
    await cartela(page, "No iPhone, abra pelo Safari", "Toque em Compartilhar, escolha “Adicionar à Tela de Início” e toque em Adicionar.", 5000);
    await cartela(page, "Pronto, é só tocar no ícone.", "Funciona igual no app da sua distribuidora, com o nome e a logo dela.", 3200);
    await salvarVideo(page, "instalar");
  });
});
