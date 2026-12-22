import { expect, test, type Page } from "@playwright/test";
import { ALERTA, LOJA, SENHA, TEL, entrar } from "./ajuda";
import { SENHA_ADMIN0 } from "../playwright.config";

/**
 * 15 · Admin de suporte ("usuário 0"): entra com "admin" + senha (sem celular),
 * abre o painel de qualquer loja e mexe em tudo como o dono; depois sai do modo suporte.
 * Sem o modo suporte, o admin não cai no painel de loja nenhuma.
 */
async function entrarAdmin0(page: Page, senha: string) {
  await page.goto("/entrar");
  await page.getByLabel("Seu celular").fill("admin");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText("Administrador (suporte)")).toBeVisible();
  await page.getByLabel("Senha", { exact: true }).fill(senha);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
}

test.describe.serial("Admin de suporte", () => {
  test("senha errada é recusada", async ({ page }) => {
    await entrarAdmin0(page, "senha-errada");
    await expect(page.locator(ALERTA)).toContainText("Senha errada");
  });

  test("entra, abre o painel da loja, navega pelas telas e sai do modo suporte", async ({ page }) => {
    await entrarAdmin0(page, SENHA_ADMIN0);
    await expect(page).toHaveURL(/\/admin/);

    // Sem escolher loja, /loja volta para a lista de distribuidoras.
    await page.goto("/loja");
    await expect(page).toHaveURL(/\/admin\/lojas/);

    const cartao = page.locator("article", { hasText: LOJA.nome });
    await cartao.getByRole("button", { name: /Abrir o painel da loja/ }).click();
    await expect(page).toHaveURL(/\/loja$/);
    await expect(page.getByText(`Modo suporte: você está no painel de “${LOJA.nome}”`)).toBeVisible();

    // Qualquer tela da loja abre, inclusive as de gestão.
    for (const tela of ["/loja/produtos", "/loja/ajustes", "/loja/cascos", "/loja/financeiro", "/loja/equipe"]) {
      await page.goto(tela);
      await expect(page).toHaveURL(new RegExp(`${tela}$`));
      await expect(page.getByText(/^🛠 Modo suporte/)).toBeVisible();
    }

    await page.getByRole("button", { name: "Sair do modo suporte" }).click();
    await expect(page).toHaveURL(/\/admin\/lojas\?ver=/);
    await page.goto("/loja");
    await expect(page).toHaveURL(/\/admin\/lojas/);
  });

  test("o dono da loja continua no próprio painel, sem faixa de suporte", async ({ page }) => {
    await entrar(page, TEL.loja, { senha: SENHA });
    await page.goto("/loja");
    await expect(page).toHaveURL(/\/loja$/);
    await expect(page.getByText(/^🛠 Modo suporte/)).toHaveCount(0);
  });
});
