import { expect, test } from "@playwright/test";
import { entrar, TEL } from "./ajuda";

/**
 * 10 · Mensalidade paga pela loja no app
 * A distribuidora paga a mensalidade do ÁguaPrajá (modo de teste, sem Mercado Pago) e a loja fica paga
 * por mais um mês sozinha, sem o admin registrar. Usa a loja criada no arquivo 02 (no teste grátis).
 */
test.describe.serial("Mensalidade pelo app", () => {
  test("recusado: avisa e deixa tentar de novo", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja/plano");
    const pagar = page.getByRole("region", { name: "Pagar mensalidade" });
    await expect(pagar.getByText(/Pague adiantado/)).toBeVisible();
    await pagar.getByRole("button", { name: /^Pagar R\$ .* com Pix ou cartão$/ }).click();
    await expect(page).toHaveURL(/\/loja\/plano\/pagar\//);
    await page.getByRole("button", { name: "Simular pagamento recusado" }).click();
    await expect(page.getByText("O pagamento não foi aprovado. Tente de novo.")).toBeVisible();
  });

  test("aprovado: a loja fica paga por mais um mês e recebe o aviso", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja/plano");
    const pagar = page.getByRole("region", { name: "Pagar mensalidade" });
    const ate = (await pagar.getByText(/fica pago até \d{2}\/\d{2}\/\d{4}/).first().innerText()).match(/\d{2}\/\d{2}\/\d{4}/)![0];
    await pagar.getByRole("button", { name: /com Pix ou cartão/ }).click();
    await page.getByRole("button", { name: "Simular Pix aprovado" }).click();
    await expect(page.getByText(`Pagamento confirmado! Sua loja está paga até ${ate}.`)).toBeVisible();
    await page.goto("/avisos");
    await expect(page.getByText("Mensalidade paga").first()).toBeVisible();
  });

  test("admin vê a mensalidade como paga e recebe o aviso", async ({ page }) => {
    await entrar(page, TEL.admin);
    await page.goto("/avisos");
    await expect(page.getByText(/pagou a mensalidade pelo app/).first()).toBeVisible();
  });
});
