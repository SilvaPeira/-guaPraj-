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
});
