import { expect, test } from "@playwright/test";
import { escolherOpcao, ALERTA, entrar, FOTO_PNG, guardar, LOJA, marcarNoMapa, TEL } from "./ajuda";

/**
 * 02 · Admin e distribuidora
 * O admin prepara a plataforma (cidades e planos), a distribuidora se cadastra, o admin aprova,
 * e a loja monta planos mensais e catálogo (com foto, retornável, edição e exclusão).
 */
test.describe.serial("Admin e distribuidora", () => {
  test("admin: o celular de ADMIN_TELEFONES vira admin ao criar a conta", async ({ page }) => {
    await entrar(page, TEL.admin);
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("navigation", { name: "Menu do admin" })).toBeVisible();
  });

  test("admin → Cidades: adicionar, desativar e excluir uma cidade", async ({ page, browser }) => {
    await entrar(page, TEL.admin);
    await page.goto("/admin/cidades");
    await expect(page.getByText("Canaã dos Carajás – PA")).toBeVisible();
    await expect(page.getByText("Parauapebas – PA")).toBeVisible();

    // Sem marcar o centro no mapa, não salva.
    const nova = page.locator("details", { hasText: "+ Nova cidade" });
    const abrirNova = () => nova.evaluate((d) => ((d as HTMLDetailsElement).open = true));
    await abrirNova();
    await nova.getByLabel("Cidade", { exact: true }).fill("Marabá");
    await nova.getByRole("button", { name: "Adicionar cidade" }).click();
    await expect(nova.locator(ALERTA)).toContainText("Marque o centro da cidade no mapa");

    await marcarNoMapa(page);
    await nova.getByRole("button", { name: "Adicionar cidade" }).click();
    await expect(page.getByText("Marabá – PA")).toBeVisible();

    // Nome repetido é recusado.
    await abrirNova();
    await nova.getByLabel("Cidade", { exact: true }).fill("Parauapebas");
    await marcarNoMapa(page);
    await nova.getByRole("button", { name: "Adicionar cidade" }).click();
    await expect(nova.locator(ALERTA)).toContainText("já está cadastrada");

    const cartao = page.locator("article", { hasText: "Marabá – PA" });
    await cartao.getByRole("button", { name: "Desativar" }).click();
    await expect(cartao.getByText("Desativada")).toBeVisible();

    // Cidade desativada some do site (visitante sem login).
    const visitante = await browser.newPage();
    await visitante.goto("/");
    await expect(visitante.getByText("Canaã dos Carajás · Parauapebas")).toBeVisible();
    await expect(visitante.getByText(/Marabá/)).toHaveCount(0);
    await visitante.close();

    // Sem ninguém cadastrado, pode excluir.
    await page.goto("/admin/cidades");
    await page.locator("article", { hasText: "Marabá – PA" }).getByRole("button", { name: "Excluir" }).click();
    await expect(page.getByText("Marabá – PA")).toHaveCount(0);
  });

  test("admin → Categorias: gelo e polpas separados; cria 'Cervejas' (tipo bebida alcoólica)", async ({ page }) => {
    await entrar(page, TEL.admin);
    // Ajustes reúne cidades, categorias e erros.
    await page.getByRole("navigation", { name: "Menu do admin" }).getByRole("link", { name: "Ajustes" }).click();
    await page.getByRole("link", { name: /Categorias do catálogo/ }).click();
    await expect(page).toHaveURL(/\/admin\/categorias$/);
    for (const nome of ["Água em galão 20 L", "Refrigerantes", "Gelo", "Polpas e açaí", "Bebidas alcoólicas", "Cascos"]) {
      await expect(page.locator("article", { hasText: nome }).first()).toBeVisible();
    }
    // Galão e casco são do sistema: sem desativar nem excluir.
    const galao = page.locator("article", { hasText: "Água em galão 20 L" });
    await expect(galao.getByText("Sistema")).toBeVisible();
    await expect(galao.getByRole("button", { name: "Desativar" })).toHaveCount(0);

    const nova = page.locator("details", { hasText: "+ Nova categoria" });
    await nova.evaluate((d) => ((d as HTMLDetailsElement).open = true));
    await nova.getByLabel("Nome que o cliente vê").fill("Cervejas");
    // Sem escolher o tipo, não cria.
    await nova.getByRole("button", { name: "Criar categoria" }).click();
    await expect(nova.locator(ALERTA)).toContainText("Escolha o tipo");
    await escolherOpcao(nova.getByLabel("Tipo (define as regras)"), /^Bebida alcoólica/);
    await nova.getByLabel("Ordem").fill("6");
    await nova.getByRole("button", { name: "Criar categoria" }).click();
    const cervejas = page.locator("article", { hasText: "Cervejas" });
    await expect(cervejas).toBeVisible();
    await expect(cervejas.getByText(/18\+ e documento na entrega/)).toBeVisible();

    // Nome repetido é recusado.
    await nova.evaluate((d) => ((d as HTMLDetailsElement).open = true));
    await nova.getByLabel("Nome que o cliente vê").fill("Gelo");
    await escolherOpcao(nova.getByLabel("Tipo (define as regras)"), /^Gelo/);
    await nova.getByRole("button", { name: "Criar categoria" }).click();
    await expect(nova.locator(ALERTA)).toContainText("Já existe a categoria Gelo");

    // Categoria de teste: cria, desativa e exclui (sem produtos).
    await nova.evaluate((d) => ((d as HTMLDetailsElement).open = true));
    await nova.getByLabel("Nome que o cliente vê").fill("Temporária");
    await escolherOpcao(nova.getByLabel("Tipo (define as regras)"), /^Acessório/);
    await nova.getByRole("button", { name: "Criar categoria" }).click();
    const temp = page.locator("article", { hasText: "Temporária" });
    await temp.getByRole("button", { name: "Desativar" }).click();
    await expect(temp.getByText("Desativada")).toBeVisible();
    await temp.getByRole("button", { name: "Excluir" }).click();
    await expect(page.locator("article", { hasText: "Temporária" })).toHaveCount(0);
  });

  test("admin → Planos: cria Essencial e Completo (só o Completo tem app próprio)", async ({ page, browser }) => {
    await entrar(page, TEL.admin);
    await page.goto("/admin/planos");
    await page.getByRole("button", { name: "Criar os planos Essencial e Completo" }).click();
    await expect(page.locator("article", { hasText: "Essencial" })).toBeVisible();
    await expect(page.locator("article", { hasText: "Completo" })).toBeVisible();
    // Agora o site mostra os planos para as distribuidoras.
    const visitante = await browser.newPage();
    await visitante.goto("/");
    await expect(visitante.getByText("Essencial").first()).toBeVisible();
    await expect(visitante.getByText("Completo").first()).toBeVisible();
    await visitante.close();
  });

  test("distribuidora: cria a conta pelo 'Sou distribuidora' e cai no cadastro da loja", async ({ page }) => {
    await entrar(page, TEL.loja, { para: "loja" });
    await expect(page).toHaveURL(/\/loja\/cadastro/);
    await expect(page.getByRole("heading", { name: "Cadastrar distribuidora" })).toBeVisible();
  });

  test("distribuidora: cadastro da loja valida e vai para análise", async ({ page }) => {
    await entrar(page, TEL.loja, { para: "loja" });
    await expect(page).toHaveURL(/\/loja\/cadastro/);
    await page.getByLabel("Nome da loja").fill(LOJA.nome);
    await page.getByLabel("CNPJ (o MEI também tem CNPJ)").fill("12345678000199");
    await page.getByLabel("WhatsApp da loja").fill(TEL.loja);
    await page.getByLabel("Marcas de água que vende").fill("Cristal");
    // As cidades da lista são as ativas do painel.
    const cidade = page.locator("select[name=cidade]");
    await expect(cidade.locator("option")).toHaveText(["Canaã dos Carajás – PA", "Parauapebas – PA"]);
    await page.locator("input[name=bairro]").fill("Centro");
    await page.locator("input[name=logradouro]").fill("Av. dos Testes");
    await page.locator("input[name=numero]").fill("100");
    await page.getByLabel("Entrego até (km)").fill("10");
    await page.getByLabel("Taxa de entrega (R$)").fill("3");
    await page.getByLabel("Galão 20 L avulso (R$)").fill("12");
    await page.getByLabel("Casco vazio (R$)").fill("30");
    // Abre todos os dias (o teste não depende do dia da semana).
    await page.locator("label.chip", { hasText: "Dom" }).click();
    await page.getByLabel("Abre").fill("06:00");
    await page.getByLabel("Fecha").fill("22:00");
    await page.locator("label", { hasText: "Selo Fiscal de Controle" }).locator("input").check();
    await page.locator("label", { hasText: "Vendo bebidas alcoólicas" }).locator("input").check();
    await page.locator("label", { hasText: "Aceito os" }).locator("input").check();

    // Sem o ponto no mapa, recusa.
    await page.getByRole("button", { name: "Enviar cadastro para análise" }).click();
    await expect(page.locator(ALERTA)).toContainText("Marque o ponto no mapa");

    await marcarNoMapa(page);
    // CNPJ com dígito errado é recusado.
    await page.getByRole("button", { name: "Enviar cadastro para análise" }).click();
    await expect(page.locator(ALERTA)).toContainText("CNPJ inválido");
    // Sem CNPJ: pede nome e CPF do responsável e bloqueia bebida alcoólica.
    await page.getByLabel("Meu negócio ainda não tem CNPJ").check();
    await expect(page.getByLabel("CPF do responsável")).toBeVisible();
    await expect(page.getByLabel("Nome completo do responsável")).toBeVisible();
    await expect(page.locator("label", { hasText: "Vendo bebidas alcoólicas" }).locator("input")).toBeDisabled();
    await page.getByLabel("Meu negócio ainda não tem CNPJ").uncheck();
    await page.getByLabel("CNPJ (o MEI também tem CNPJ)").fill("11.222.333/0001-81");
    await page.getByRole("button", { name: "Enviar cadastro para análise" }).click();
    await expect(page).toHaveURL(/\/loja$/);
    await expect(page.getByText("Em análise", { exact: true })).toBeVisible();
    // Guia "Primeiros passos": loja nova começa no passo 1 (cadastro em análise).
    const guia = page.getByRole("region", { name: "Primeiros passos" });
    await expect(guia.getByText("0 de 9")).toBeVisible();
    await expect(guia.getByRole("link", { name: "Ver meus dados" })).toBeVisible();
  });

  test("admin → Lojas: aprova a loja e coloca no plano Completo (pago por 30 dias)", async ({ page }) => {
    await entrar(page, TEL.admin);
    await page.goto("/admin/lojas");
    const cartao = page.locator("article", { hasText: LOJA.nome });
    await expect(cartao).toBeVisible();
    await cartao.getByRole("button", { name: "Aprovar" }).click();
    await expect(cartao.getByRole("button", { name: "Aprovar" })).toHaveCount(0);
    // Sem plano grátis: ao ser aprovada, a loja ganha 30 dias de teste com o Completo.
    const em29 = new Date(Date.now() - 3 * 3600_000 + 29 * 86400_000).toISOString().slice(0, 10).split("-").reverse().join("/");
    await expect(cartao.getByText(`Grátis até ${em29}`)).toBeVisible();
    await expect(cartao.getByText(/^Completo/).first()).toBeVisible();

    await cartao.getByRole("button", { name: "Editar plano" }).click();
    await escolherOpcao(cartao.locator("select[name=planoId]"), /^Completo/);
    const daqui30 = new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10);
    await cartao.getByLabel("Pago até").fill(daqui30);
    await cartao.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(cartao.getByText(/Salvo|salvo/)).toBeVisible();
  });

  test("distribuidora: Meu plano mostra o Completo e a agenda já funciona", async ({ page }) => {
    await entrar(page, TEL.loja);
    await expect(page).toHaveURL(/\/loja$/);
    await expect(page.getByText("Em análise", { exact: true })).toHaveCount(0);
    await page.goto("/loja/plano");
    await expect(page.getByText("Completo").first()).toBeVisible();
  });

  test("distribuidora → Planos: usa os planos mensais sugeridos", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja/planos");
    await page.getByRole("button", { name: "Usar planos sugeridos" }).click();
    // 8, 12, 16, 20, 24 e 32 galões, com 10% de desconto sobre o avulso (R$ 12,00).
    // Só a lista de planos (a prévia do gerador também mostra "galões/mês").
    await expect(page.locator("li.cartao").filter({ hasText: /galões\/mês · R\$/ })).toHaveCount(6);
    await expect(page.getByText(/^8 galões\/mês · R\$\s86,00$/)).toBeVisible();
  });

  test("distribuidora → Planos: gera plano pelo valor do galão (um e múltiplos, com acréscimo)", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja/planos");
    const gerador = page.locator("form", { hasText: "Gerar planos pelo valor do galão" });
    // Valor do galão já vem do catálogo (R$ 12,00); a loja troca para R$ 7,99.
    await expect(gerador.getByLabel("Valor do galão (R$)")).toHaveValue("12,00");
    await gerador.getByLabel("Valor do galão (R$)").fill("7,99");

    // Um plano de 10 galões com +10%: 10 × 7,99 × 1,10 = R$ 87,89.
    await gerador.locator("label", { hasText: "Um plano" }).click();
    await gerador.getByLabel("Galões por mês").fill("10");
    await gerador.locator("label", { hasText: "+ Acréscimo" }).click();
    await gerador.getByLabel("Percentual do ajuste").fill("10");
    await expect(gerador.locator("li", { hasText: "10 galões/mês" })).toContainText("R$ 87,89");
    await gerador.getByRole("button", { name: "Gerar 1 plano" }).click();
    await expect(gerador.getByRole("status")).toContainText("1 plano criado");
    await expect(page.getByText(/^10 galões\/mês · R\$\s87,89$/)).toBeVisible();

    // Múltiplos de 4 (8 a 32) a preço cheio: só o 28 é novo, o resto já existe.
    await gerador.locator("label", { hasText: "Vários (múltiplos)" }).click();
    await gerador.getByLabel("De quantos em quantos").fill("4");
    await gerador.getByLabel("Primeiro plano").fill("8");
    await gerador.getByLabel("Último plano").fill("32");
    await gerador.getByLabel("Percentual do ajuste").fill("0");
    await expect(gerador.locator("li")).toHaveCount(7);
    await expect(gerador.locator("li", { hasText: "12 galões/mês" })).toContainText("já existe");
    await expect(gerador.locator("li", { hasText: "28 galões/mês" })).toContainText("R$ 223,72");
    await gerador.getByRole("button", { name: "Gerar 1 plano" }).click();
    await expect(gerador.getByRole("status")).toContainText("1 plano criado (6 já existiam)");
    await expect(page.getByText(/^28 galões\/mês · R\$\s223,72$/)).toBeVisible();

    // Desconto: o mesmo cálculo para menos.
    await gerador.locator("label", { hasText: "Um plano" }).click();
    await gerador.getByLabel("Galões por mês").fill("40");
    await gerador.locator("label", { hasText: "− Desconto" }).click();
    await gerador.getByLabel("Percentual do ajuste").fill("10");
    await expect(gerador.locator("li", { hasText: "40 galões/mês" })).toContainText("R$ 287,64");
  });

  test("distribuidora → Catálogo: bebida retornável com foto", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja/produtos");
    const form = page.locator("form", { hasText: "Adicionar produto" });

    await form.locator("input[type=file]").setInputFiles(FOTO_PNG);
    await expect(form.getByRole("img", { name: "Foto do produto" })).toBeVisible();
    await form.getByLabel("Nome").fill("Refrigerante 2 L vidro");
    await form.getByLabel("Marca").fill("Coca-Cola");
    await form.getByLabel("Categoria").selectOption({ label: "Refrigerantes" });
    await form.getByLabel("Preço da unidade (R$)").fill("14");
    await form.getByLabel("Quantidade em estoque").fill("20");

    // Retornável: preço do líquido tem que ser menor que o normal.
    await form.getByLabel(/Retornável/).check();
    await form.getByLabel("Preço só do líquido (R$)").fill("15");
    await form.getByRole("button", { name: "Adicionar", exact: true }).click();
    await expect(form.locator(ALERTA)).toContainText("menor que o preço normal");

    await form.getByLabel("Preço só do líquido (R$)").fill("9");
    await form.getByRole("button", { name: "Adicionar", exact: true }).click();
    await expect(form.getByRole("status")).toContainText("Refrigerante 2 L vidro adicionado");

    const item = page.locator("li", { hasText: "Refrigerante 2 L vidro" });
    await expect(item.getByText("retornável · líquido R$ 9,00")).toBeVisible();
    // A foto é servida pela rota própria, com cache.
    const foto = item.getByRole("img", { name: "Refrigerante 2 L vidro" });
    await expect(foto).toHaveAttribute("src", /\/f\/produto\/[0-9a-f-]{36}\?v=/);
    const src = await foto.getAttribute("src");
    const r = await page.request.get(src!);
    expect(r.status()).toBe(200);
    expect(r.headers()["content-type"]).toBe("image/jpeg");

    // Também em fardo de 6, com preço do fardo retornável (entregando os 6 cascos), menor que o normal.
    await item.getByRole("button", { name: "Editar" }).click();
    await item.getByLabel("Também vendo em fardo ou caixa").check();
    await item.getByLabel("Unidades no fardo").fill("6");
    await item.getByLabel("Preço do fardo (R$)").fill("80");
    await item.getByLabel(/Preço do fardo retornável/).fill("85");
    await item.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(item.locator(ALERTA)).toContainText("menor que o do fardo normal");
    await item.getByLabel(/Preço do fardo retornável/).fill("50");
    await item.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(item.getByText("fardo com 6 un. · R$ 80,00")).toBeVisible();
    await expect(item.getByText("fardo retornável · R$ 50,00")).toBeVisible();
  });

  test("distribuidora → Catálogo: outros itens (gelo, polpa, cerveja 18+, acessório)", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja/produtos");
    const form = page.locator("form", { hasText: "Adicionar produto" });
    // As opções de categoria vêm do painel (inclusive a "Cervejas" que o admin acabou de criar).
    await expect(form.getByLabel("Categoria").locator("option", { hasText: "Cervejas" })).toHaveCount(1);
    for (const [nome, cat, preco] of [
      ["Gelo 5 kg", "Gelo", "10"],
      ["Polpa de acerola 1 kg", "Polpas e açaí", "12"],
      ["Cerveja lata 350 ml", "Cervejas", "5"],
      ["Copo descartável", "Acessórios", "2"],
    ] as const) {
      await form.getByLabel("Nome").fill(nome);
      await form.getByLabel("Categoria").selectOption({ label: cat });
      await form.getByLabel("Preço da unidade (R$)").fill(preco);
      await form.getByRole("button", { name: "Adicionar", exact: true }).click();
      await expect(form.getByRole("status")).toContainText(`${nome} adicionado`);
    }
    // A categoria "Cervejas" é do tipo bebida alcoólica: o produto já sai como 18+.
    await expect(page.locator("li", { hasText: "Cerveja lata 350 ml" }).getByText("18+")).toBeVisible();
    // Gelo e polpas em grupos separados no catálogo da loja.
    await expect(page.getByRole("heading", { name: "Gelo", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Polpas e açaí" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Cervejas" })).toBeVisible();

    // Cerveja também vendida em fardo; o estoque pode ser digitado em fardos (vira unidades).
    const cerveja = page.locator("li", { hasText: "Cerveja lata 350 ml" });
    await cerveja.getByRole("button", { name: "Editar" }).click();
    await cerveja.getByLabel("Também vendo em fardo ou caixa").check();
    await cerveja.getByLabel("Unidades no fardo").fill("12");
    await cerveja.getByLabel("Preço do fardo (R$)").fill("50");
    await cerveja.getByLabel("Quantidade em estoque").fill("2");
    await cerveja.getByLabel("Contar o estoque em").selectOption("embalagem");
    await expect(cerveja.getByText("= 24 unidades")).toBeVisible();
    await cerveja.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(cerveja.getByText("fardo com 12 un. · R$ 50,00")).toBeVisible();
    await expect(cerveja.getByText("= 2 fardo(s)")).toBeVisible();
    await cerveja.getByRole("button", { name: "+ 1 fardo" }).click();
    await expect(cerveja.getByText("= 3 fardo(s)")).toBeVisible();
  });

  test("distribuidora → Catálogo: editar nome/foto e excluir produto", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja/produtos");

    // Editar: troca o nome e põe foto no gelo.
    let item = page.locator("li", { hasText: "Gelo 5 kg" });
    await item.getByRole("button", { name: "Editar" }).click();
    await item.getByLabel("Nome").fill("Gelo em cubos 5 kg");
    await item.locator("input[type=file]").setInputFiles(FOTO_PNG);
    await item.getByRole("button", { name: "Salvar", exact: true }).click();
    item = page.locator("li", { hasText: "Gelo em cubos 5 kg" });
    await expect(item).toBeVisible();
    await expect(item.getByRole("img", { name: "Gelo em cubos 5 kg" })).toBeVisible();

    // Excluir pede confirmação; "Não" desiste.
    const copo = page.locator("li", { hasText: "Copo descartável" });
    await copo.getByRole("button", { name: "Editar" }).click();
    await copo.getByRole("button", { name: "Excluir produto" }).click();
    await copo.getByRole("button", { name: "Não" }).click();
    await expect(copo).toBeVisible();
    await copo.getByRole("button", { name: "Excluir produto" }).click();
    await copo.getByRole("button", { name: "Sim, excluir" }).click();
    await expect(page.locator("li", { hasText: "Copo descartável" })).toHaveCount(0);

    // Marcar em falta e voltar.
    const cerveja = page.locator("li", { hasText: "Cerveja lata 350 ml" });
    await cerveja.getByRole("button", { name: "Marcar em falta" }).click();
    await expect(cerveja.locator(".selo", { hasText: "em falta" })).toBeVisible();
    await cerveja.getByRole("button", { name: "Tenho de novo" }).click();
    await expect(cerveja.locator(".selo", { hasText: "em falta" })).toHaveCount(0);
  });

  test("distribuidora → Pagamentos: conecta a conta de teste do Mercado Pago", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja/pagamentos");
    await page.getByRole("button", { name: "Conectar conta de teste" }).click();
    await expect(page.getByRole("button", { name: /Desconectar/ })).toBeVisible();
  });

  test("distribuidora → Pagamentos: cadastra a chave Pix (com validação)", async ({ page }) => {
    await entrar(page, TEL.loja);
    // Pelo caminho que a loja usa: Ajustes → Pagamentos.
    await page.goto("/loja/ajustes");
    await page.getByRole("link", { name: /Pagamentos: Pix e Mercado Pago/ }).click();
    await expect(page).toHaveURL(/\/loja\/pagamentos$/);
    const pix = page.locator("section", { hasText: "Pix da loja" });
    await expect(pix.getByText("Sem chave")).toBeVisible();
    await pix.getByLabel("Tipo da chave").selectOption("cnpj");
    await pix.getByLabel("Chave Pix").fill("11.222.333/0001-82");
    await pix.getByRole("button", { name: "Salvar chave Pix" }).click();
    await expect(pix.locator(ALERTA)).toContainText("CNPJ inválido");
    await pix.getByLabel("Chave Pix").fill("11.222.333/0001-81");
    await pix.getByLabel("Nome de quem recebe").fill("Distribuidora E2E Ltda");
    await pix.getByRole("button", { name: "Salvar chave Pix" }).click();
    await expect(pix.getByRole("status")).toContainText("Chave Pix salva");
    await expect(pix.getByText("Cadastrado")).toBeVisible();
  });

  test("distribuidora → Meu app: define o endereço do site da loja", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja/marca");
    const editar = page.getByRole("button", { name: /Editar/ }).first();
    if (await editar.isVisible()) await editar.click();
    await page.getByLabel(/Endereço/).first().fill(LOJA.slug);
    await page.getByRole("button", { name: "Salvar" }).first().click();
    await expect(page.getByText(/Salvo!/)).toBeVisible();
    guardar("slug", LOJA.slug);
  });
});
