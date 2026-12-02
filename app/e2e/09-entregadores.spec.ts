import { expect, test } from "@playwright/test";
import { entrar, FOTO_PNG, horarioAmanha, ler, TEL } from "./ajuda";

/**
 * 09 · Entregadores
 * A loja cadastra um entregador, passa uma entrega para ele na agenda e ele recebe o aviso.
 * Com um entregador só, a entrega confirmada vai direto para ele. A loja pode confirmar os pedidos sozinha.
 * O entregador entra com o celular dele e vê a tela de entregas, a rota e as entregas feitas.
 * Usa a loja e o cliente criados nos arquivos 02 e 03.
 */
const ENTREGADOR = { nome: "Beto Entregador", telefone: "94966660000", cpf: "529.982.247-25", senha: "entrega-123" };

test.describe.serial("Entregadores", () => {
  let numero = "";

  test("loja cadastra o entregador", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja/equipe");
    const form = page.locator("form", { hasText: "Cadastrar entregador" });
    await form.getByLabel("Nome").fill(ENTREGADOR.nome);
    await form.getByLabel("Celular (WhatsApp)").fill(ENTREGADOR.telefone);
    await form.getByLabel("Senha de acesso").fill(ENTREGADOR.senha);
    await form.getByLabel("Repita a senha").fill(ENTREGADOR.senha);
    // CPF inválido e sem foto: o app avisa.
    await form.getByLabel("CPF").fill("111.111.111-11");
    await form.getByRole("button", { name: "Cadastrar" }).click();
    await expect(form.getByRole("alert")).toContainText("CPF inválido");
    await form.getByLabel("CPF").fill(ENTREGADOR.cpf);
    await form.getByRole("button", { name: "Cadastrar" }).click();
    await expect(form.getByRole("alert")).toContainText("foto do entregador");
    await form.locator("input[type=file]").setInputFiles(FOTO_PNG);
    await expect(form.getByRole("img", { name: "Foto do entregador" })).toBeVisible();
    await form.getByRole("button", { name: "Cadastrar" }).click();
    await expect(page.getByRole("status")).toContainText(`${ENTREGADOR.nome} cadastrado`);
    // Na lista: foto, CPF mascarado e cadastro completo.
    const item = page.locator("li", { hasText: ENTREGADOR.nome });
    await expect(item.getByRole("img", { name: `Foto de ${ENTREGADOR.nome}` })).toBeVisible();
    await expect(item.getByText("CPF ***.982.247-**")).toBeVisible();
    await expect(item.getByText("Cadastro incompleto")).toHaveCount(0);
  });

  test("cliente faz um pedido com entrega", async ({ page }) => {
    await entrar(page, TEL.cliente);
    await page.goto(`/pedir/${ler("lojaId")}`);
    await horarioAmanha(page); // mesmo dia do pedido do arquivo 03 (dataPedido)
    await page.locator("label", { hasText: "Na entrega" }).click();
    await page.getByRole("group", { name: "Como vai pagar?" }).locator("label", { hasText: "Dinheiro" }).click();
    await page.getByRole("button", { name: /Confirmar pedido/ }).click();
    await expect(page).toHaveURL(/\/pedidos\//);
    numero = (await page.getByRole("heading", { level: 1 }).innerText()).replace(/\D/g, "");
    expect(numero).not.toBe("");
  });

  test("loja passa a entrega para o entregador", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto(`/loja?data=${ler("dataPedido")}`);
    const cartao = page.locator("article", { hasText: `#${numero} ·` });
    await expect(cartao.locator(".selo", { hasText: "Sem entregador" })).toBeVisible();
    await cartao.getByLabel(`Entregador do pedido ${numero}`).selectOption({ label: `🛵 ${ENTREGADOR.nome}` });
    await expect(cartao.locator(".selo", { hasText: `🛵 ${ENTREGADOR.nome}` })).toBeVisible();
    // Continua escolhido depois de recarregar.
    await page.reload();
    await expect(page.locator("article", { hasText: `#${numero} ·` }).getByLabel(`Entregador do pedido ${numero}`)).toHaveValue(/^[0-9a-f-]{36}$/);
  });

  test("entregador entra, vê a tela de entregas e o aviso da entrega nova", async ({ page }) => {
    // Entra com o celular e a senha que a loja criou (sem precisar de código por WhatsApp).
    await entrar(page, ENTREGADOR.telefone, { senha: ENTREGADOR.senha });
    await expect(page).toHaveURL(/\/entregas$/);
    await expect(page.getByRole("heading", { name: "Suas entregas" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sem entregador" })).toBeVisible();
    await page.goto("/avisos");
    await expect(page.getByText("Nova entrega para você").first()).toBeVisible();
    await expect(page.getByText(new RegExp(`entrega\\(s\\) para você\\. #${numero} `)).first()).toBeVisible();
  });

  test("loja tira o entregador da entrega", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto(`/loja?data=${ler("dataPedido")}`);
    const cartao = page.locator("article", { hasText: `#${numero} ·` });
    await cartao.getByLabel(`Entregador do pedido ${numero}`).selectOption({ label: "Sem entregador" });
    await expect(cartao.locator(".selo", { hasText: "Sem entregador" })).toBeVisible();
  });

  test("com um entregador só, a entrega confirmada vai direto para ele", async ({ page }) => {
    // Pedido ainda sem confirmar: volta para "recebido" não dá, então usa um pedido novo.
    await entrar(page, TEL.cliente);
    await page.goto(`/pedir/${ler("lojaId")}`);
    await horarioAmanha(page);
    await page.locator("label", { hasText: "Na entrega" }).click();
    await page.getByRole("group", { name: "Como vai pagar?" }).locator("label", { hasText: "Dinheiro" }).click();
    await page.getByRole("button", { name: /Confirmar pedido/ }).click();
    await expect(page).toHaveURL(/\/pedidos\//);
    const novo = (await page.getByRole("heading", { level: 1 }).innerText()).replace(/\D/g, "");
    const urlPedido = new URL(page.url()).pathname;

    await page.context().clearCookies();
    await entrar(page, TEL.loja);
    await page.goto(`/loja?data=${ler("dataPedido")}`);
    const cartao = page.locator("article", { hasText: `#${novo} ·` });
    await expect(cartao.locator(".selo", { hasText: "Sem entregador" })).toBeVisible();
    await cartao.getByRole("button", { name: "Confirmar", exact: true }).click();
    await expect(cartao.locator(".selo", { hasText: `🛵 ${ENTREGADOR.nome}` })).toBeVisible();

    // O cliente vê quem vai entregar: foto e nome (sem CPF nem celular).
    await page.context().clearCookies();
    await entrar(page, TEL.cliente);
    await page.goto(urlPedido);
    const quem = page.getByRole("region", { name: "Seu entregador" });
    await expect(quem.getByText(ENTREGADOR.nome)).toBeVisible();
    await expect(quem.getByRole("img", { name: `Foto de ${ENTREGADOR.nome}` })).toBeVisible();
    await expect(quem.getByText(/982|6666/)).toHaveCount(0);
  });

  test("confirmação automática: pedido novo já chega confirmado e com o entregador", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja/ajustes");
    await page.getByRole("button", { name: "Editar ajustes" }).click();
    await page.getByLabel("Confirmar os pedidos automaticamente").check();
    await page.getByRole("button", { name: "Salvar ajustes" }).click();
    await expect(page.getByRole("status")).toContainText("Ajustes salvos.");

    await page.context().clearCookies();
    await entrar(page, TEL.cliente);
    await page.goto(`/pedir/${ler("lojaId")}`);
    await horarioAmanha(page);
    await page.locator("label", { hasText: "Na entrega" }).click();
    await page.getByRole("group", { name: "Como vai pagar?" }).locator("label", { hasText: "Dinheiro" }).click();
    await page.getByRole("button", { name: /Confirmar pedido/ }).click();
    await expect(page).toHaveURL(/\/pedidos\//);
    const auto = (await page.getByRole("heading", { level: 1 }).innerText()).replace(/\D/g, "");
    await expect(page.locator(".selo", { hasText: "Confirmado" }).first()).toBeVisible();

    await page.context().clearCookies();
    await entrar(page, TEL.loja);
    await page.goto(`/loja?data=${ler("dataPedido")}`);
    const cartao = page.locator("article", { hasText: `#${auto} ·` });
    await expect(cartao.locator(".selo", { hasText: "Confirmado" })).toBeVisible();
    await expect(cartao.locator(".selo", { hasText: `🛵 ${ENTREGADOR.nome}` })).toBeVisible();

    // Desliga de novo (volta ao normal).
    await page.goto("/loja/ajustes");
    await page.getByRole("button", { name: "Editar ajustes" }).click();
    await page.getByLabel("Confirmar os pedidos automaticamente").uncheck();
    await page.getByRole("button", { name: "Salvar ajustes" }).click();
    await expect(page.getByRole("status")).toContainText("Ajustes salvos.");
  });

  test("entregador vê a rota e as entregas feitas", async ({ page }) => {
    await entrar(page, ENTREGADOR.telefone, { senha: ENTREGADOR.senha });
    await expect(page.getByRole("region", { name: "Rota de entregas" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Atualizar rota" })).toBeVisible();
    await page.getByRole("link", { name: "Entregas feitas" }).click();
    await expect(page).toHaveURL(/\/entregas\/feitas$/);
    await expect(page.getByRole("heading", { name: "Entregas feitas" })).toBeVisible();
  });

  test("loja redefine a senha do entregador e ele altera a própria senha", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja/equipe");
    const item = page.locator("li", { hasText: ENTREGADOR.nome });
    await item.getByText("Editar ou redefinir a senha").click();
    await item.getByLabel("Nova senha (deixe em branco para não mudar)").fill("nova-senha-1");
    await item.getByLabel("Repita a senha").fill("nova-senha-1");
    await item.getByRole("button", { name: "Salvar" }).click();
    await expect(item.getByRole("status")).toContainText("senha redefinida");

    await page.context().clearCookies();
    await entrar(page, ENTREGADOR.telefone, { senha: "nova-senha-1" });
    await expect(page).toHaveURL(/\/entregas$/);
    await page.getByRole("link", { name: "Alterar senha" }).click();
    await expect(page).toHaveURL(/\/conta\/senha$/);
    await page.getByLabel("Senha atual").fill("errada-000");
    await page.getByLabel("Nova senha (mínimo 6)").fill("minha-senha-2");
    await page.getByLabel("Repita a nova senha").fill("minha-senha-2");
    await page.getByRole("button", { name: "Alterar senha" }).click();
    await expect(page.locator("main").getByRole("alert")).toContainText("A senha atual não confere");
    await page.getByLabel("Senha atual").fill("nova-senha-1");
    await page.getByLabel("Nova senha (mínimo 6)").fill("minha-senha-2");
    await page.getByLabel("Repita a nova senha").fill("minha-senha-2");
    await page.getByRole("button", { name: "Alterar senha" }).click();
    await expect(page.locator("main").getByRole("status")).toContainText("Senha alterada");

    await page.context().clearCookies();
    await entrar(page, ENTREGADOR.telefone, { senha: "minha-senha-2" });
    await expect(page).toHaveURL(/\/entregas$/);
  });

  test("loja remove o entregador: ele não entra mais com senha", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja/equipe");
    await page.locator("li", { hasText: ENTREGADOR.nome }).getByRole("button", { name: "Remover" }).click();
    await expect(page.locator("li", { hasText: ENTREGADOR.nome })).toHaveCount(0);
    await page.context().clearCookies();
    await page.goto("/entrar");
    await page.getByLabel("Seu celular").fill(ENTREGADOR.telefone);
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect(page.getByLabel("Senha", { exact: true })).toHaveCount(0);
  });
});
