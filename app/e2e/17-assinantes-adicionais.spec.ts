import { expect, test } from "@playwright/test";
import { ALERTA, TEL, entrar } from "./ajuda";

/**
 * 17 · Assinantes além do limite do plano
 * O admin define o percentual no plano com limite; a loja aceita e liga em "Meu plano"; o site mostra a regra.
 * As contas (o que é cobrado e quando) estão em scripts/testar-adicionais.ts.
 */
test.describe.serial("Assinantes além do limite", () => {
  test("admin: campo só aparece em plano com limite, valida e salva", async ({ page }) => {
    await entrar(page, TEL.admin);
    await page.goto("/admin/planos");
    const campo = /^Assinante adicional/;
    const completo = page.locator("article", { has: page.locator("input[name=nome][value=Completo]") });
    await expect(completo.getByLabel("Máx. assinantes")).toHaveValue("");
    await expect(completo.getByLabel(campo)).toHaveCount(0);

    const essencial = page.locator("article", { has: page.locator("input[name=nome][value=Essencial]") });
    await expect(essencial.getByLabel(campo)).toHaveValue("5");
    await essencial.getByRole("button", { name: "Editar" }).click();
    // Sem limite, o campo some; ao cancelar, tudo volta.
    await essencial.getByLabel("Máx. assinantes").fill("");
    await expect(essencial.getByLabel(campo)).toHaveCount(0);
    await essencial.getByRole("button", { name: "Cancelar" }).click();
    await expect(essencial.getByLabel(campo)).toHaveValue("5");

    await essencial.getByRole("button", { name: "Editar" }).click();
    await essencial.getByLabel("Máx. assinantes").fill("100");
    await essencial.getByLabel(campo).fill("150");
    await essencial.getByRole("button", { name: "Salvar" }).click();
    await expect(essencial.locator(ALERTA)).toContainText("de 0,01 a 100%");
    await essencial.getByLabel(campo).fill("7,5");
    await essencial.getByRole("button", { name: "Salvar" }).click();
    await expect(essencial.getByRole("button", { name: "Editar" })).toBeVisible();
    await page.reload();
    await expect(essencial.getByLabel("Máx. assinantes")).toHaveValue("100");
    await expect(essencial.getByLabel(campo)).toHaveValue("7,5");
  });

  test("site mostra a regra na descrição do plano", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("Passou de 100? Continue recebendo por 7,5% do plano de cada assinante adicional, por mês").first()).toBeAttached();
  });

  test("loja: no Completo não aparece; no Essencial liga e desliga", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja/plano");
    const opcao = page.getByRole("region", { name: "Assinantes além do limite" });
    await expect(page.getByRole("button", { name: "Escolher Essencial" })).toBeVisible();
    await expect(opcao).toHaveCount(0);

    await page.getByRole("button", { name: "Escolher Essencial" }).click();
    await expect(opcao.getByText("Desligado", { exact: true })).toBeVisible();
    // 7,5% de R$ 108,00 = R$ 8,10.
    await expect(opcao.getByText(/R\$\s8,10 por mês/)).toBeVisible();
    await opcao.getByRole("button", { name: "Aceitar 7,5% e ligar" }).click();
    await expect(opcao.getByText("Ligado", { exact: true })).toBeVisible();
    await expect(opcao.getByText(/\d+ de 100: nenhum adicional, nada a mais para pagar/)).toBeVisible();

    await opcao.getByRole("button", { name: "Desligar" }).click();
    await expect(opcao.getByText("Desligado", { exact: true })).toBeVisible();
  });

  test("percentual mudou com a tela aberta: não liga e mostra o novo", async ({ page, browser }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja/plano");
    const opcao = page.getByRole("region", { name: "Assinantes além do limite" });
    await expect(opcao.getByRole("button", { name: "Aceitar 7,5% e ligar" })).toBeVisible();

    const admin = await browser.newPage();
    await entrar(admin, TEL.admin);
    await admin.goto("/admin/planos");
    const essencial = admin.locator("article", { has: admin.locator("input[name=nome][value=Essencial]") });
    await essencial.getByRole("button", { name: "Editar" }).click();
    await essencial.getByLabel(/^Assinante adicional/).fill("6");
    await essencial.getByRole("button", { name: "Salvar" }).click();
    await expect(essencial.getByRole("button", { name: "Editar" })).toBeVisible();
    await admin.close();

    await opcao.getByRole("button", { name: "Aceitar 7,5% e ligar" }).click();
    await expect(page.getByText("O percentual mudou. Confira o novo valor e ligue de novo.")).toBeVisible();
    await expect(opcao.getByText("Desligado", { exact: true })).toBeVisible();
    await expect(opcao.getByRole("button", { name: "Aceitar 6% e ligar" })).toBeVisible();
    // O texto acompanha o botão: 6% de R$ 108,00 = R$ 6,48.
    await expect(opcao.getByText(/R\$\s6,48 por mês/)).toBeVisible();
  });
});
