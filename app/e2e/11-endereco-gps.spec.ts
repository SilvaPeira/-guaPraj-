import { expect, test, type Page } from "@playwright/test";
import { entrar } from "./ajuda";

/**
 * 11 · "Usar minha localização" no cadastro do endereço: preenche cidade, bairro, rua, número e CEP
 * com o endereço daquela coordenada (Nominatim, simulado aqui) e avisa o que não achou.
 */

const CANAA = { latitude: -6.4966, longitude: -49.8783 };
test.use({ geolocation: CANAA, permissions: ["geolocation"] });

/** Responde a busca reversa do Nominatim com o endereço dado (o resto dos serviços externos segue desligado). */
async function nominatimResponde(page: Page, address: Record<string, string>) {
  await page.route(/nominatim\.openstreetmap\.org\/reverse/, (r) => r.fulfill({ json: { address } }));
}

async function abrirCadastro(page: Page, telefone: string) {
  await entrar(page, telefone);
  await expect(page).toHaveURL(/\/cadastro/);
}

const usarLocalizacao = (page: Page) => page.getByRole("button", { name: "Usar minha localização" }).click();

test.describe.serial("Endereço pela localização", () => {
  test("endereço completo: preenche tudo e salva o CEP", async ({ page }) => {
    await abrirCadastro(page, "94966660001");
    // Começa em outra cidade da lista: a localização troca para Canaã.
    await page.locator('select[name="cidade"]').selectOption({ label: "Parauapebas – PA" });
    await nominatimResponde(page, {
      house_number: "45",
      road: "Rua das Flores",
      suburb: "Centro",
      town: "Canaã dos Carajás",
      state: "Pará",
      "ISO3166-2-lvl4": "BR-PA",
      postcode: "68537-000",
      country: "Brasil",
    });
    await usarLocalizacao(page);

    await expect(page.getByRole("status")).toContainText("Preenchemos cidade, bairro, rua, número e CEP");
    await expect(page.locator('select[name="cidade"]')).toHaveValue("Canaã dos Carajás");
    await expect(page.getByText("PA · Brasil")).toBeVisible();
    await expect(page.getByLabel("Bairro", { exact: true })).toHaveValue("Centro");
    await expect(page.getByLabel("Rua", { exact: true })).toHaveValue("Rua das Flores");
    await expect(page.getByLabel("Número", { exact: true })).toHaveValue("45");
    await expect(page.getByLabel("CEP", { exact: true })).toHaveValue("68537-000");

    await page.getByLabel("Seu nome").fill("Gabi GPS");
    await page.locator("label", { hasText: "Li e aceito" }).locator("input").check();
    await page.getByRole("button", { name: "Salvar e continuar" }).click();
    await expect(page).toHaveURL(/\/inicio/);
    await page.goto("/cadastro");
    await expect(page.getByLabel("CEP", { exact: true })).toHaveValue("68537-000");
    await expect(page.getByLabel("Número", { exact: true })).toHaveValue("45");
  });

  test("sem número nem rua: preenche o que achou e avisa o que falta", async ({ page }) => {
    await abrirCadastro(page, "94966660002");
    await page.getByLabel("Rua", { exact: true }).fill("Rua digitada antes");
    // Resposta real do Nominatim para o centro de Canaã (sem rua e sem número).
    await nominatimResponde(page, {
      suburb: "Cidade Nova",
      city_district: "Canaã dos Carajás",
      town: "Canaã dos Carajás",
      state: "Pará",
      "ISO3166-2-lvl4": "BR-PA",
      postcode: "68354-495",
      country: "Brasil",
    });
    await usarLocalizacao(page);

    const aviso = page.getByRole("status");
    await expect(aviso).toContainText("Preenchemos cidade, bairro e CEP");
    await expect(aviso).toContainText("Não encontramos rua e número nesse ponto");
    await expect(aviso).toContainText("Digite o número da casa");
    await expect(page.getByLabel("Bairro", { exact: true })).toHaveValue("Cidade Nova");
    await expect(page.getByLabel("CEP", { exact: true })).toHaveValue("68354-495");
    // O que não veio não é apagado.
    await expect(page.getByLabel("Rua", { exact: true })).toHaveValue("Rua digitada antes");
    await expect(page.getByLabel("Número", { exact: true })).toHaveValue("");
  });

  test("cidade fora da lista: avisa que ainda não atendemos", async ({ page }) => {
    await abrirCadastro(page, "94966660003");
    await nominatimResponde(page, { road: "Rua A", suburb: "Nova Marabá", city: "Marabá", "ISO3166-2-lvl4": "BR-PA", postcode: "68500000", country: "Brasil" });
    await usarLocalizacao(page);
    await expect(page.getByRole("status")).toContainText("você está em Marabá, que ainda não atendemos");
    await expect(page.getByLabel("Rua", { exact: true })).toHaveValue("Rua A");
    await expect(page.getByLabel("CEP", { exact: true })).toHaveValue("68500-000");
  });

  test("busca do endereço falhou: avisa para preencher à mão", async ({ page }) => {
    await abrirCadastro(page, "94966660004");
    await page.route(/nominatim\.openstreetmap\.org\/reverse/, (r) => r.fulfill({ status: 503, body: "" }));
    await usarLocalizacao(page);
    await expect(page.getByText("não conseguimos buscar o endereço agora")).toBeVisible();
  });

  test("CEP inválido é recusado ao salvar", async ({ page }) => {
    await abrirCadastro(page, "94966660005");
    await nominatimResponde(page, { road: "Rua B", house_number: "10", suburb: "Centro", town: "Canaã dos Carajás", "ISO3166-2-lvl4": "BR-PA", country: "Brasil" });
    await usarLocalizacao(page);
    await expect(page.getByRole("status")).toContainText("Não encontramos CEP");
    await page.getByLabel("CEP", { exact: true }).fill("123");
    await page.getByLabel("Seu nome").fill("Cep Errado");
    await page.locator("label", { hasText: "Li e aceito" }).locator("input").check();
    await page.getByRole("button", { name: "Salvar e continuar" }).click();
    await expect(page.locator("[role=alert]:not(#__next-route-announcer__)")).toContainText("CEP com 8 números");
  });
});
