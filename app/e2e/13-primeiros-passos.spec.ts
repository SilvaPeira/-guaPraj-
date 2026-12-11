import { expect, test } from "@playwright/test";
import { TEL, entrar } from "./ajuda";

/**
 * 13 · Guia "Primeiros passos" da distribuidora e página Divulgar (mensagens prontas para trazer os clientes do WhatsApp).
 * A loja do E2E já foi aprovada, tem catálogo, Pix, planos, pedidos e assinatura (testes 02 a 04).
 */
test.describe.serial("Primeiros passos da distribuidora", () => {
  test("guia no Início marca sozinho o que a loja já fez", async ({ page }) => {
    await entrar(page, TEL.loja, { para: "loja" });
    await page.goto("/loja");
    const guia = page.getByRole("region", { name: "Primeiros passos" });
    await expect(guia).toBeVisible();
    for (const feito of ["Cadastro aprovado", "Monte seu catálogo", "Como você recebe", "Crie seu plano de assinatura", "Primeiro pedido pelo app", "Primeira assinatura vendida"]) {
      await expect(guia.locator("li", { hasText: feito }).getByLabel("Concluído")).toBeVisible();
    }
    await expect(guia.locator("li", { hasText: "Chame seus clientes para o app" }).getByLabel("Concluído")).toHaveCount(0);
  });

  test("Divulgar: mensagens prontas com o link; copiar marca o passo", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await entrar(page, TEL.loja, { para: "loja" });
    await page.goto("/loja");
    await page.getByRole("link", { name: /Divulgar/ }).first().click();
    await expect(page).toHaveURL(/\/loja\/divulgar$/);
    await expect(page.getByRole("heading", { name: "Mensagens prontas" })).toBeVisible();
    const convite = page.locator("article", { hasText: "Convite para pedir pelo app" });
    await expect(convite).toContainText("Distribuidora E2E");
    await expect(convite.getByRole("link", { name: "Mandar no WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/\?text=/);
    await expect(page.getByText("Como vender o primeiro plano")).toBeVisible();
    await convite.getByRole("button", { name: "Copiar texto" }).click();
    await expect(convite.getByRole("button", { name: "Copiado!" })).toBeVisible();

    await page.goto("/loja");
    const guia = page.getByRole("region", { name: "Primeiros passos" });
    await expect(guia.locator("li", { hasText: "Chame seus clientes para o app" }).getByLabel("Concluído")).toBeVisible();
  });

  test("esconder o guia e mostrar de novo em Ajustes", async ({ page }) => {
    await entrar(page, TEL.loja, { para: "loja" });
    await page.goto("/loja");
    const guia = page.getByRole("region", { name: "Primeiros passos" });
    await guia.getByRole("button", { name: /Esconder guia|Fechar guia/ }).click();
    await expect(guia).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("region", { name: "Primeiros passos" })).toHaveCount(0);

    await page.goto("/loja/ajustes");
    await page.getByRole("button", { name: /Primeiros passos/ }).click();
    await expect(page).toHaveURL(/\/loja#primeiros-passos$/);
    await expect(page.getByRole("region", { name: "Primeiros passos" })).toBeVisible();
  });

  test("Aprenda a usar: '?' da tela abre o tutorial dela; central lista tudo", async ({ page }) => {
    await entrar(page, TEL.loja, { para: "loja" });
    await page.goto("/loja/produtos");
    await page.getByRole("link", { name: "Ajuda: Cadastrar produtos e preços" }).click();
    await expect(page).toHaveURL(/\/loja\/ajuda\/catalogo$/);
    await expect(page.getByRole("heading", { name: "Cadastrar produtos e preços" })).toBeVisible();
    await expect(page.getByText("Marcar em falta")).toBeVisible();
    await page.getByRole("link", { name: "Abrir Catálogo" }).click();
    await expect(page).toHaveURL(/\/loja\/produtos$/);

    await page.goto("/loja");
    await page.getByRole("link", { name: "Aprenda a usar" }).first().click();
    await expect(page).toHaveURL(/\/loja\/ajuda$/);
    for (const g of ["Começando", "Dia a dia", "Vendendo mais"]) await expect(page.getByRole("heading", { name: g })).toBeVisible();
    await page.getByRole("link", { name: /Agenda: confirmar e entregar pedidos/ }).click();
    await expect(page.getByText("Saiu para entrega", { exact: false }).first()).toBeVisible();
    const r = await page.goto("/loja/ajuda/nao-existe");
    expect(r?.status()).toBe(404);
  });

  test("resultado do mês no Início e no Divulgar", async ({ page }) => {
    await entrar(page, TEL.loja, { para: "loja" });
    await page.goto("/loja");
    await expect(page.getByRole("link", { name: /Este mês pelo app: \d+ pedido\(s\) de \d+ cliente\(s\) · \d+ assinante\(s\)/ })).toBeVisible();
    await page.goto("/loja/divulgar");
    const resultado = page.getByRole("region", { name: "Seu resultado este mês" });
    await expect(resultado.getByText("pedidos pelo app")).toBeVisible();
    await expect(resultado.getByText("assinantes")).toBeVisible();
  });

  test("admin vê em que passo cada loja parou", async ({ page }) => {
    await entrar(page, TEL.admin);
    await page.goto("/admin/lojas");
    const cartao = page.locator("article", { hasText: "Distribuidora E2E" });
    await expect(cartao.getByText(/Primeiros passos: \d de 9/)).toBeVisible();
  });
});
