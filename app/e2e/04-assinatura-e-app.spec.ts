import { expect, test } from "@playwright/test";
import { escolherOpcao, ALERTA, entrar, ler, LOJA, TEL } from "./ajuda";

/**
 * 04 · Plano mensal e app próprio
 * O cliente assina com UMA distribuidora (e pode cancelar); avulso continua livre em qualquer uma.
 * O site próprio da loja (/l/<slug>) existe só no plano Completo.
 */
test.describe.serial("Plano mensal e app próprio", () => {
  test("cliente assina um plano mensal escolhendo dia e horário", async ({ page }) => {
    await entrar(page, TEL.cliente);
    await page.goto(`/lojas/${ler("lojaId")}`);
    await expect(page.getByRole("heading", { name: "Planos mensais" })).toBeVisible();
    await page.getByRole("link", { name: /galões\/mês/ }).first().click();
    await expect(page).toHaveURL(/\/assinar\//);
    // Sem aceitar o resumo (frequência, dia, horário), o botão fica travado.
    const assinar = page.getByRole("button", { name: /Assinar por R\$/ });
    await expect(assinar).toBeDisabled();
    // Quanto fica por mês: plano + taxa (R$ 3,00) × entregas escolhidas; na retirada, só o plano.
    const resumo = page.getByRole("region", { name: "Quanto fica por mês" });
    await expect(resumo.getByText(/entregas? × R\$\s3,00/)).toBeVisible();
    await expect(resumo.getByText("Total por mês")).toBeVisible();
    const comEntrega = await resumo.locator("b").last().textContent();
    await page.locator("label", { hasText: "Vou retirar" }).click();
    await expect(resumo.getByText("sem taxa")).toBeVisible();
    await expect(resumo.locator("b").last()).not.toHaveText(comEntrega!);
    await page.locator("label", { hasText: "Entregar em casa" }).click();
    await expect(resumo.locator("b").last()).toHaveText(comEntrega!);
    await expect(assinar).toContainText(comEntrega!);
    await page.locator("input[name=aceite]").check();
    await assinar.click();
    await expect(page).toHaveURL(/\/assinatura\?nova=1/);
  });

  test("com plano: Início, Catálogo e página da loja mostram onde é o plano", async ({ page }) => {
    await entrar(page, TEL.cliente);
    await page.goto("/inicio");
    await expect(page.getByRole("link", { name: /Gerenciar: mudar horário/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Outras distribuidoras/ })).toBeVisible();

    await page.goto("/catalogo");
    await expect(page.getByText(`Seu plano mensal é com a ${LOJA.nome}`)).toBeVisible();
    const loja = page.locator("section", { hasText: LOJA.nome });
    await expect(loja.getByText("Seu plano")).toBeVisible();
    // Na loja do plano, o pedido vira compra adicional (galão pelo preço do plano).
    await expect(loja.getByRole("link", { name: "Compra adicional" })).toHaveAttribute("href", /assinatura=/);

    // Página da loja: mostra o plano dele, não a lista de planos para assinar.
    await page.goto(`/lojas/${ler("lojaId")}`);
    await expect(page.getByRole("link", { name: /Seu plano.*galões\/mês/ })).toHaveAttribute("href", "/assinatura");
    await expect(page.getByRole("heading", { name: "Planos mensais" })).toHaveCount(0);
    await expect(page.getByText("Sugerido")).toHaveCount(0);
  });

  test("assinante não recebe sugestão de planos: nem na loja, nem no site dela, nem no simulador", async ({ page }) => {
    await entrar(page, TEL.cliente);
    // Não dá para assinar de novo (o link direto também não oferece).
    await page.goto(`/lojas/${ler("lojaId")}`);
    await expect(page.locator(`a[href^="/assinar/"]`)).toHaveCount(0);

    // Simulador → distribuidoras: mostra o plano dele, sem "Plano para sua família" nas lojas.
    // (Antes do site da loja: abrir o site liga o modo "app próprio", que vai direto para a loja.)
    await page.goto("/lojas");
    if (page.url().includes("/simulador")) {
      await page.getByRole("button", { name: /Ver distribuidoras/ }).click();
    }
    await expect(page).toHaveURL(/\/lojas$/);
    await expect(page.getByRole("link", { name: /Seu plano · .*galões\/mês/ })).toBeVisible();
    await expect(page.getByText("Plano para sua família")).toHaveCount(0);

    // Site próprio da loja (logado): "Seu plano" e compra adicional, sem "Assinar um plano".
    await page.goto(`/l/${ler("slug")}`);
    await expect(page.getByRole("link", { name: /Seu plano.*Gerenciar meu plano/ })).toBeVisible();
    await expect(page.getByRole("link", { name: "Compra adicional (galão extra ou bebidas)" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Assinar um plano" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Planos mensais" })).toHaveCount(0);
    // A compra adicional sai pelo preço do plano.
    await page.getByRole("link", { name: "Compra adicional (galão extra ou bebidas)" }).click();
    await expect(page).toHaveURL(/\/pedir\/[0-9a-f-]{36}\?assinatura=/);
    await expect(page.getByText("preço do seu plano")).toBeVisible();
  });

  test("loja deixa cascos no local do plano (empresa), sem aluguel", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja/cascos");
    const caixa = page.getByRole("region", { name: "Deixar cascos num local" });
    await escolherOpcao(caixa.getByLabel("Cliente (empresa)"), /Maria Teste.*plano/);
    await caixa.getByLabel("Onde ficam").fill("Recepção, bebedouro do 2º andar");
    await caixa.getByLabel("Cascos", { exact: true }).fill("2");
    await caixa.getByLabel("O entregador coloca o galão no bebedouro").check();
    await caixa.getByRole("button", { name: "Cadastrar local" }).click();
    await expect(caixa.getByRole("status")).toContainText("Local cadastrado.");
    const local = page.locator("li").filter({ hasText: "Recepção, bebedouro do 2º andar" }).filter({ has: page.getByRole("button", { name: "Recolhi os cascos" }) });
    await expect(local).toContainText("Maria Teste");
    await expect(local).toContainText("2 casco(s) · Recepção, bebedouro do 2º andar · coloca no bebedouro");
    await expect(page.getByText("Em locais (empresas)", { exact: true }).locator("..")).toContainText("2");
  });

  test("cliente cancela o plano (com confirmação)", async ({ page }) => {
    await entrar(page, TEL.cliente);
    await page.goto("/assinatura");
    await page.getByText("Cancelar plano", { exact: true }).first().click();
    await page.getByRole("button", { name: "Cancelar plano" }).click();
    await expect(page.locator(ALERTA)).toContainText("Marque a confirmação");
    await page.locator("label", { hasText: "Quero cancelar meu plano." }).locator("input").check();
    await page.getByRole("button", { name: "Cancelar plano" }).click();
    await expect(page.getByText(/cancelad/i).first()).toBeVisible();
  });

  test("plano cancelado: os cascos do local ficam para recolher", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja/cascos");
    const local = page.locator("li").filter({ hasText: "Recepção, bebedouro do 2º andar" }).filter({ has: page.getByRole("button", { name: "Recolhi os cascos" }) });
    await expect(local.getByText(/Plano cancelado: recolher até \d{2}\/\d{2}\/\d{2}/)).toBeVisible();
    await local.getByRole("button", { name: "Recolhi os cascos" }).click();
    await expect(local).toHaveCount(0);
    await expect(page.getByText("Recolheu 2 casco(s) do local: Recepção, bebedouro do 2º andar")).toBeVisible();
  });

  test("loja vê o assinante na agenda (entregas do plano)", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja/planos");
    await expect(page.getByText(/assinante/i).first()).toBeVisible();
  });

  test("site próprio da loja (plano Completo) abre com os produtos e o botão de instalar", async ({ page }) => {
    await page.goto(`/l/${ler("slug")}`);
    await expect(page.getByText(LOJA.nome).first()).toBeVisible();
    await expect(page.getByText("Refrigerante 2 L vidro")).toBeVisible();
    // Sem o pedido automático do navegador, o botão mostra o passo a passo do aparelho (aqui, Android).
    const instalar = page.getByRole("button", { name: /Instalar o app .* no celular/ });
    await expect(instalar).toBeVisible();
    await instalar.click();
    await expect(page.getByText(/Instalar app/).first()).toBeVisible();
    const manifesto = await page.request.get(`/l/${ler("slug")}/manifest.webmanifest`);
    expect(manifesto.status()).toBe(200);
  });

  test("sem o plano Completo, o site próprio fica fechado para o público", async ({ page, browser }) => {
    // Admin tira o plano da loja.
    await entrar(page, TEL.admin);
    await page.goto("/admin/lojas");
    const cartao = page.locator("article", { hasText: LOJA.nome });
    await cartao.getByRole("button", { name: "Editar plano" }).click();
    await escolherOpcao(cartao.locator("select[name=planoId]"), /^Essencial/);
    await cartao.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(cartao.getByText(/Salvo|salvo/)).toBeVisible();

    // O cartão mostra que o app próprio desligou.
    await expect(cartao.getByText("App próprio:")).toBeVisible();
    await expect(cartao.locator(".selo", { hasText: "desligado" })).toBeVisible();

    const anonimo = await browser.newPage();
    await anonimo.goto(`/l/${ler("slug")}`);
    await expect(anonimo).not.toHaveURL(new RegExp(`/l/${ler("slug")}`));
    await anonimo.close();

    // Um toque: volta para o Completo por 30 dias (os próximos testes dependem).
    await cartao.getByRole("button", { name: "Ativar Completo por 30 dias (com app próprio)" }).click();
    await expect(cartao.locator(".selo", { hasText: "ligado" })).toBeVisible();
    await expect(cartao.getByRole("link", { name: `/l/${ler("slug")}` })).toBeVisible();
    // O botão do plano atual some (para estender, é o "Recebi a mensalidade").
    await expect(cartao.getByRole("button", { name: /Ativar Completo/ })).toHaveCount(0);
  });

  test("admin: 'Recebi a mensalidade' marca a loja como paga por mais 1 mês", async ({ page }) => {
    await entrar(page, TEL.admin);
    await page.goto("/admin/lojas");
    const cartao = page.locator("article", { hasText: LOJA.nome });
    // Encerra o teste grátis da aprovação (senão a loja não fica devendo).
    if (await cartao.getByLabel("Não cobrar até (grátis)").inputValue()) {
      await cartao.getByRole("button", { name: "Editar benefício" }).click();
      await cartao.getByLabel("Não cobrar até (grátis)").fill("");
      await cartao.getByRole("button", { name: "Salvar benefício" }).click();
      await expect(cartao.getByText("Benefícios removidos.")).toBeVisible();
    }
    // Essencial sem pagamento: fica aguardando.
    await cartao.getByRole("button", { name: "Editar plano" }).click();
    await escolherOpcao(cartao.locator("select[name=planoId]"), /^Essencial/);
    await cartao.getByLabel("Pago até").fill("");
    await cartao.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(cartao.getByText(/aguardando pagamento/)).toBeVisible();
    await expect(cartao.locator(".selo", { hasText: "Mensalidade em aberto" })).toBeVisible();

    await cartao.getByRole("button", { name: /Recebi a mensalidade/ }).click();
    await expect(cartao.getByRole("status").filter({ hasText: "Mensalidade registrada" })).toContainText(/Mensalidade registrada\. Pago até \d{2}\/\d{2}\/\d{4}/);
    await expect(cartao.getByText(/aguardando pagamento/)).toHaveCount(0);
    await expect(cartao.locator(".selo", { hasText: "Mensalidade paga" })).toBeVisible();
    await expect(cartao.getByText(/Essencial · pago até \d{2}\/\d{2}\/\d{4}/)).toBeVisible();
    // O campo "Pago até" do formulário também mostra a data nova (não a de antes).
    await expect(cartao.getByLabel("Pago até")).not.toHaveValue("");

    // Volta para o Completo (os próximos testes dependem).
    await cartao.getByRole("button", { name: "Ativar Completo por 30 dias (com app próprio)" }).click();
    await expect(cartao.locator(".selo", { hasText: "ligado" })).toBeVisible();
  });

  test("sem plano pago (e sem teste grátis), a loja sai do ar para os clientes; ao pagar, volta", async ({ page, browser }) => {
    await entrar(page, TEL.admin);
    await page.goto("/admin/lojas");
    const cartao = page.locator("article", { hasText: LOJA.nome });
    await cartao.getByRole("button", { name: "Editar plano" }).click();
    await cartao.locator("select[name=planoId]").selectOption("");
    await cartao.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(cartao.getByText("Sem plano · fora do ar")).toBeVisible();

    const visitante = await browser.newPage();
    await visitante.goto("/");
    await expect(visitante.locator("li", { hasText: LOJA.nome })).toHaveCount(0);

    // A loja vê o aviso no painel.
    const lojaPage = await browser.newPage();
    await entrar(lojaPage, TEL.loja);
    await expect(lojaPage.getByText("Sua loja está fora do ar para os clientes.")).toBeVisible();

    // Pagou: volta ao ar.
    await cartao.getByRole("button", { name: "Ativar Completo por 30 dias (com app próprio)" }).click();
    await expect(cartao.locator(".selo", { hasText: "ligado" })).toBeVisible();
    await visitante.goto("/");
    await expect(visitante.locator("li", { hasText: LOJA.nome })).toHaveCount(1);
    await lojaPage.goto("/loja");
    await expect(lojaPage.getByText("Sua loja está fora do ar para os clientes.")).toHaveCount(0);
    await visitante.close();
    await lojaPage.close();
  });

  test("site da loja: dá para voltar à AJTech (e quem vem da vitrine não fica preso na loja)", async ({ browser }) => {
    const slug = ler("slug");
    const visitante = await browser.newPage();
    // Pelo link da própria loja: liga o app da loja; a página inicial passa a ser a da loja.
    await visitante.goto(`/l/${slug}/abrir`);
    await visitante.goto("/");
    await expect(visitante).toHaveURL(new RegExp(`/l/${slug}$`));
    // O "AJTech" do rodapé leva de volta para o site da AJTech.
    await visitante.getByRole("link", { name: "AJTech", exact: true }).click();
    await expect(visitante).toHaveURL(/\/$/);
    await visitante.goto("/");
    await expect(visitante).toHaveURL(/\/$/);

    // Pela vitrine da AJTech: tem "Voltar à AJTech" e o "Entrar" não prende na loja.
    await visitante.goto(`/l/${slug}?de=aguapraja`);
    await expect(visitante.getByRole("link", { name: "← Voltar à AJTech" })).toBeVisible();
    await visitante.getByRole("link", { name: /Já sou cliente|Entrar/ }).first().click();
    await expect(visitante).toHaveURL(/\/entrar/);
    await visitante.goto("/");
    await expect(visitante).toHaveURL(/\/$/);
    await visitante.close();
  });

  test("taxa de entrega aparece no avulso e nos planos (site da AJTech e site da loja)", async ({ browser }) => {
    const visitante = await browser.newPage();
    // Tela inicial, abaixo da calculadora: a loja de teste cobra R$ 3,00 por entrega.
    await visitante.goto("/");
    const cartao = visitante.locator("li", { hasText: LOJA.nome });
    await expect(cartao.getByText("Entrega R$ 3,00", { exact: true })).toBeVisible();
    await expect(cartao.getByText("+ entrega R$ 3,00", { exact: true })).toBeVisible();
    await expect(cartao.getByText("+ R$ 3,00 por entrega")).toBeVisible();
    // Site próprio da loja: no galão e em cada plano.
    await visitante.goto(`/l/${ler("slug")}`);
    await expect(visitante.getByText(/Galão 20 L: .* · \+ entrega R\$\s3,00/)).toBeVisible();
    await expect(visitante.getByText("+ R$ 3,00 por entrega").first()).toBeVisible();
    await visitante.close();
  });

  test("com app próprio: a loja vê 'Seu app está no ar' e o cliente vê o convite para instalar", async ({ page, context }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja/marca");
    await expect(page.getByText("✓ Seu app está no ar (plano Completo)")).toBeVisible();
    await expect(page.getByRole("link", { name: "Abrir meu app" })).toHaveAttribute("href", `/l/${ler("slug")}`);

    // QR code do app: na tela, para baixar (PNG) e no cartaz para imprimir.
    await expect(page.getByRole("img", { name: /QR code do app/ })).toBeVisible();
    const png = await page.request.get("/loja/marca/qr");
    expect(png.status()).toBe(200);
    expect(png.headers()["content-type"]).toBe("image/png");
    await page.goto("/loja/marca/cartaz");
    await expect(page.getByRole("heading", { name: LOJA.nome })).toBeVisible();
    await expect(page.getByText("Peça pelo nosso app, a qualquer hora.")).toBeVisible();
    // Até 3 planos, com o preço, e tudo numa folha só.
    await expect(page.getByRole("heading", { name: "Assine e nunca mais fique sem água" })).toBeVisible();
    const planosNoCartaz = await page.getByText(/^\d+ gal(ão|ões)\/mês$/).count();
    expect(planosNoCartaz).toBeGreaterThan(0);
    expect(planosNoCartaz).toBeLessThanOrEqual(3);
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
    // Nada pode ficar cortado no fim da folha.
    const sobra = await page.locator("[style*='aspect-ratio']").evaluate((e) => e.scrollHeight - e.clientHeight);
    expect(sobra).toBeLessThanOrEqual(1);
    await expect(page.getByRole("img", { name: /QR code do app/ }).locator("svg")).toBeVisible();
    await expect(page.getByText(new RegExp(`/l/${ler("slug")}$`))).toBeVisible();
    await expect(page.getByRole("button", { name: "Imprimir" })).toBeVisible();

    await context.clearCookies();
    await entrar(page, TEL.cliente);
    await page.goto(`/lojas/${ler("lojaId")}`);
    await expect(page.getByText(`${LOJA.nome} tem app próprio`)).toBeVisible();
    await expect(page.getByRole("link", { name: /tem app próprio/ })).toHaveAttribute("href", `/l/${ler("slug")}`);
  });

  test("admin dá desconto e período grátis na mensalidade; a loja vê em Meu plano", async ({ page, browser }) => {
    await entrar(page, TEL.admin);
    await page.goto("/admin/lojas");
    const cartao = page.locator("article", { hasText: LOJA.nome });
    await cartao.getByText(/Desconto ou período grátis/).click();
    await cartao.getByLabel("Desconto (%)").fill("50");
    await expect(cartao.getByText(/Mensalidade: .*R\$\s49,95/)).toBeVisible();
    await cartao.getByRole("button", { name: "Salvar benefício" }).click();
    await expect(cartao.getByRole("status").filter({ hasText: "desconto de 50%" })).toBeVisible();
    await expect(cartao.getByText(/−50% · R\$\s49,95\/mês/)).toBeVisible();

    const loja = await browser.newPage();
    await entrar(loja, TEL.loja);
    await loja.goto("/loja/plano");
    await expect(loja.getByText("−50%")).toBeVisible();
    await expect(loja.getByText(/Sua mensalidade: R\$\s99,90 R\$\s49,95/)).toBeVisible();

    // Período grátis (benefício salvo fica bloqueado: "Editar benefício" libera).
    await cartao.getByRole("button", { name: "Editar benefício" }).click();
    const daqui10 = new Date(Date.now() + 10 * 86400_000).toISOString().slice(0, 10);
    await cartao.getByLabel("Não cobrar até (grátis)").fill(daqui10);
    await cartao.getByRole("button", { name: "Salvar benefício" }).click();
    await expect(cartao.getByText(/Grátis até/).first()).toBeVisible();
    await loja.reload();
    await expect(loja.getByText("Período grátis")).toBeVisible();

    // Data no passado é recusada.
    await cartao.getByRole("button", { name: "Editar benefício" }).click();
    await cartao.getByLabel("Não cobrar até (grátis)").fill("2020-01-01");
    await cartao.getByRole("button", { name: "Salvar benefício" }).click();
    await expect(cartao.locator(ALERTA)).toContainText("já passou");

    // Tira tudo: volta ao normal (depois do erro continua editando).
    await cartao.getByLabel("Desconto (%)").fill("");
    await cartao.getByLabel("Não cobrar até (grátis)").fill("");
    await cartao.getByRole("button", { name: "Salvar benefício" }).click();
    await expect(cartao.getByRole("status").filter({ hasText: "Benefícios removidos" })).toBeVisible();
    await loja.reload();
    await expect(loja.getByText("Período grátis")).toHaveCount(0);
    await loja.close();
  });
});
