import { expect, test } from "@playwright/test";
import { entrar, horarioAmanha, ler, semServicosExternos, TEL } from "./ajuda";

/**
 * 09 · Entregadores
 * A loja cadastra um entregador, passa uma entrega para ele na agenda e ele recebe o aviso.
 * O entregador entra com o celular dele e vê só a tela de entregas.
 * Usa a loja e o cliente criados nos arquivos 02 e 03.
 */
const ENTREGADOR = { nome: "Beto Entregador", telefone: "94966660000" };

test.describe.serial("Entregadores", () => {
  let numero = "";

  test("loja cadastra o entregador", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja/equipe");
    await page.getByLabel("Nome").fill(ENTREGADOR.nome);
    await page.getByLabel("Celular (WhatsApp)").fill(ENTREGADOR.telefone);
    await page.getByRole("button", { name: "Cadastrar" }).click();
    await expect(page.getByRole("status")).toContainText(`${ENTREGADOR.nome} cadastrado`);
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
    // Cadastrado pela loja, sem senha: o 1º acesso é com o código do WhatsApp.
    await semServicosExternos(page);
    await page.goto("/entrar");
    await page.getByLabel("Seu celular").fill(ENTREGADOR.telefone);
    await page.getByRole("button", { name: "Continuar" }).click();
    const codigo = (await page.getByText(/Modo de teste: o código é \d{6}/).innerText()).replace(/\D/g, "");
    await page.getByLabel("Código").fill(codigo);
    await page.getByLabel("Senha nova (mínimo 6)").fill("entrega-123");
    await page.getByLabel("Repita a senha nova").fill("entrega-123");
    await page.getByRole("button", { name: "Salvar senha e entrar" }).click();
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
});
