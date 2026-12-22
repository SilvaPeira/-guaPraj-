import { expect, test } from "@playwright/test";
import { ALERTA, LOJA, TEL, entrar, escolherOpcao } from "./ajuda";

/**
 * 16 · Gás de cozinha (GLP): o admin cria a categoria "Gás"; a loja só vende depois de declarar
 * a autorização da ANP em Ajustes (o número é opcional); o botijão tem preço completo e de troca;
 * o cliente vê "troca" no catálogo e escolhe Troca ou Completo.
 */
test.describe.serial("Gás de cozinha", () => {
  test("admin cria a categoria Gás", async ({ page }) => {
    await entrar(page, TEL.admin);
    await page.goto("/admin/categorias");
    const nova = page.locator("details", { hasText: "+ Nova categoria" });
    await nova.evaluate((d) => ((d as HTMLDetailsElement).open = true));
    await nova.getByLabel("Nome que o cliente vê").fill("Gás");
    await escolherOpcao(nova.getByLabel("Tipo (define as regras)"), /^Gás de cozinha/);
    await nova.getByRole("button", { name: "Criar categoria" }).click();
    await expect(page.locator("article", { hasText: "Gás" }).getByText(/declara autorização da ANP/)).toBeVisible();
  });

  test("loja sem a declaração da ANP não vê a categoria Gás", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja/produtos");
    const form = page.locator("form", { hasText: "Adicionar produto" });
    await expect(form.getByLabel("Categoria").locator("option", { hasText: "Gás" })).toHaveCount(0);
  });

  test("loja declara a ANP (com número) e cadastra o botijão com troca", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja/ajustes");
    await page.getByRole("button", { name: "Editar ajustes" }).click();
    await page.getByLabel("Vendo gás de cozinha").check();
    await page.getByLabel("Nº da autorização da ANP (opcional)").fill("123456");
    // Sem a declaração, o navegador barra (required); força o envio para ver a regra do servidor.
    await page.locator("form", { hasText: "Salvar ajustes" }).evaluate((f: HTMLFormElement) => f.setAttribute("novalidate", ""));
    await page.getByRole("button", { name: "Salvar ajustes" }).click();
    await expect(page.locator(ALERTA)).toContainText("autorização da ANP");
    await page.locator("label", { hasText: "Declaro que a loja tem autorização da ANP" }).locator("input").check();
    await page.getByRole("button", { name: "Salvar ajustes" }).click();
    await expect(page.getByRole("status")).toContainText("Ajustes salvos.");

    await page.goto("/loja/produtos");
    const form = page.locator("form", { hasText: "Adicionar produto" });
    await form.getByLabel("Nome").fill("Botijão P13");
    await form.getByLabel("Categoria").selectOption({ label: "Gás" });
    await form.getByLabel("Preço do botijão completo, gás + vasilhame (R$)").fill("330");
    await form.getByLabel(/Vendo na troca/).check();
    await form.getByLabel("Preço da troca, só o gás (R$)").fill("115");
    // Botijão é sempre por unidade: sem opção de fardo/caixa.
    await expect(form.getByText(/fardo/i)).toHaveCount(0);
    await form.getByRole("button", { name: "Adicionar", exact: true }).click();
    await expect(form.getByRole("status")).toContainText("Botijão P13 adicionado");
    await expect(page.locator("li", { hasText: "Botijão P13" }).getByText("troca R$ 115,00")).toBeVisible();
  });

  test("admin vê a ANP da loja; cliente vê o gás com Troca e Completo", async ({ page }) => {
    await entrar(page, TEL.admin);
    await page.goto("/admin/lojas");
    await expect(page.locator("article", { hasText: LOJA.nome }).getByText("Vende gás · ANP nº 123456")).toBeVisible();

    await page.context().clearCookies();
    await entrar(page, TEL.cliente);
    await page.goto("/catalogo");
    const item = page.locator("li, article", { hasText: "Botijão P13" }).first();
    await expect(item.getByText("troca R$ 115,00")).toBeVisible();
    await item.getByRole("button", { name: /Adicionar/ }).first().click();
    const janela = page.getByRole("dialog");
    await expect(janela.getByRole("radio", { name: /^Completo · R\$\s330,00 gás \+ botijão/ })).toBeChecked();
    await janela.getByRole("radio", { name: /^Troca · R\$\s115,00 entrego o botijão vazio/ }).check({ force: true });
    await expect(janela.getByRole("radio", { name: /^Troca/ })).toBeChecked();
  });
});
