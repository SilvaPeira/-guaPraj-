import { expect, test } from "@playwright/test";
import { LOJA, TEL, entrar } from "./ajuda";

/**
 * 12 · Loja de teste oculta: o admin esconde a loja; clientes deixam de vê-la (site, catálogo, site da loja);
 * o admin continua vendo. Depois mostra de novo (os outros testes usam esta loja).
 */
test.describe.serial("Loja oculta (teste)", () => {
  test("admin oculta a loja e continua vendo no painel", async ({ page }) => {
    await entrar(page, TEL.admin);
    await page.goto("/admin/lojas");
    const cartao = page.locator("article", { hasText: LOJA.nome });
    await cartao.getByRole("button", { name: "Ocultar dos clientes (teste)" }).click();
    await expect(cartao.getByText("Oculta (teste)")).toBeVisible();
    await expect(cartao.getByText("Só você (admin) vê esta loja.")).toBeVisible();
    // O admin ainda abre o site da loja.
    const r = await page.goto(`/l/${LOJA.slug}`);
    expect(r?.status()).toBe(200);
  });

  test("cliente e visitante não veem a loja oculta", async ({ page }) => {
    await entrar(page, TEL.cliente);
    await page.goto("/catalogo");
    // A barra do pedido em andamento (pedido do plano já feito) pode citar a loja; o catálogo não.
    await expect(page.getByRole("main").getByText(LOJA.nome)).toHaveCount(0);
    const r = await page.goto(`/l/${LOJA.slug}`);
    expect(r?.status()).toBe(404);
    await page.goto("/sobre");
    await expect(page.getByText(LOJA.nome)).toHaveCount(0);
  });

  test("admin mostra de novo e o cliente volta a ver", async ({ page, browser }) => {
    await entrar(page, TEL.admin);
    await page.goto("/admin/lojas");
    const cartao = page.locator("article", { hasText: LOJA.nome });
    await cartao.getByRole("button", { name: "Mostrar para os clientes" }).click();
    await expect(cartao.getByText("Oculta (teste)")).toHaveCount(0);

    const ctx = await browser.newContext();
    const cliente = await ctx.newPage();
    await entrar(cliente, TEL.cliente);
    await cliente.goto("/catalogo");
    await expect(cliente.locator("section", { hasText: LOJA.nome })).toBeVisible();
    await ctx.close();
  });
});
