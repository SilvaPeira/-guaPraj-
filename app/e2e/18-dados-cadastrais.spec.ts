import { expect, test } from "@playwright/test";
import { ALERTA, LOJA, TEL, entrar, preencherEndereco, SENHA } from "./ajuda";

/**
 * 18 · Dados cadastrais: a loja edita os dela, o cliente edita nome, endereço e celular,
 * e o admin limpa uma loja de teste. Fica por último porque muda e zera a loja dos outros testes.
 */
const CLIENTE = "94966661111";
const NOVO = "94966662222";

test.describe.serial("Dados cadastrais", () => {
  test("loja edita nome, WhatsApp e endereço em Ajustes → Dados da loja", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja/ajustes");
    await page.getByRole("link", { name: /Dados da loja/ }).click();
    await expect(page).toHaveURL(/\/loja\/dados$/);
    const nome = page.getByLabel("Nome da loja");
    await expect(nome).toHaveValue(LOJA.nome);
    await expect(nome).toBeDisabled();

    // O mapa (e a trava por cima dele) passa por baixo do menu do rodapé, com os dados bloqueados ou não.
    const menuPorCima = () =>
      page.evaluate(() => {
        const mapa = document.querySelector(".leaflet-container")!;
        window.scrollBy(0, mapa.getBoundingClientRect().top - (window.innerHeight - 90));
        const link = [...document.querySelectorAll("nav a")].find((x) => x.textContent?.includes("Planos"))!;
        const r = link.getBoundingClientRect();
        return link.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
      });
    await expect(page.locator(".leaflet-container")).toBeVisible();
    expect(await menuPorCima()).toBe(true);
    await page.screenshot({ path: test.info().outputPath("menu-mapa.png") });

    // Cancelar desfaz.
    await page.getByRole("button", { name: "Editar dados da loja" }).click();
    await nome.fill("Outro nome");
    await page.getByRole("button", { name: "Cancelar" }).click();
    await expect(nome).toHaveValue(LOJA.nome);

    await page.getByRole("button", { name: "Editar dados da loja" }).click();
    await page.getByLabel("Nome do responsável").fill("Paula Responsável");
    await page.getByLabel("WhatsApp da loja").fill("123");
    await page.getByRole("button", { name: "Salvar dados" }).click();
    await expect(page.locator(ALERTA)).toContainText("WhatsApp da loja inválido");
    await page.getByLabel("WhatsApp da loja").fill("94922229999");
    // Várias marcas: uma por linha, e dá para tirar.
    await page.getByLabel("Marcas de água que vende").fill("Cristal");
    for (const marca of ["Fonte Viva", "Errada", "Nossa Água"]) {
      await page.getByRole("button", { name: "+ Adicionar outra marca" }).click();
      await page.locator("input:focus").fill(marca);
    }
    await page.getByRole("button", { name: "Tirar Errada" }).click();
    await page.getByLabel("Marca 3").scrollIntoViewIfNeeded();
    await page.screenshot({ path: test.info().outputPath("marcas.png") });
    await page.locator("input[name=logradouro]").fill("Avenida Nova");
    await page.locator("input[name=numero]").fill("77");
    await page.getByRole("button", { name: "Salvar dados" }).click();
    await expect(page.getByText("Dados da loja salvos.")).toBeVisible();

    await page.reload();
    await expect(page.getByLabel("Nome do responsável")).toHaveValue("Paula Responsável");
    await expect(page.getByLabel("WhatsApp da loja")).toHaveValue("(94) 9 2222-9999");
    await expect(page.getByLabel("Marcas de água que vende")).toHaveValue("Cristal");
    await expect(page.getByLabel("Marca 2")).toHaveValue("Fonte Viva");
    await expect(page.getByLabel("Marca 3")).toHaveValue("Nossa Água");
    await expect(page.getByLabel("Marca 4")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "+ Adicionar outra marca" })).toHaveCount(0);
    await expect(page.locator("input[name=logradouro]")).toHaveValue("Avenida Nova");
    await expect(page.locator("input[name=numero]")).toHaveValue("77");
    // Trocar o WhatsApp da loja não muda o celular de entrada.
    await expect(page.getByRole("link", { name: /Celular para entrar no app/ })).toContainText("(94) 9 2222-0000");
  });

  test("cliente edita nome e endereço e troca o celular de entrada", async ({ page, context }) => {
    await entrar(page, CLIENTE);
    await page.getByLabel("Seu nome").fill("Pessoa Muda");
    await preencherEndereco(page, { bairro: "Centro", rua: "Rua Antiga" });
    await page.locator("label", { hasText: "Li e aceito" }).locator("input").check();
    await page.getByRole("button", { name: "Salvar e continuar" }).click();
    await expect(page).toHaveURL(/\/inicio/);

    await page.goto("/cadastro");
    await page.getByRole("button", { name: "Editar meus dados" }).click();
    await page.getByLabel("Seu nome").fill("Pessoa Mudou");
    await page.locator("input[name=logradouro]").fill("Rua Nova");
    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page).toHaveURL(/\/inicio/);
    await page.goto("/cadastro");
    await expect(page.getByLabel("Seu nome")).toHaveValue("Pessoa Mudou");
    await expect(page.locator("input[name=logradouro]")).toHaveValue("Rua Nova");

    await page.getByRole("link", { name: /Trocar celular/ }).click();
    const trocar = async (numero: string, senha = SENHA) => {
      await page.getByLabel("Novo celular", { exact: true }).fill(numero);
      await page.getByLabel("Repita o novo celular").fill(numero);
      await page.getByLabel("Sua senha").fill(senha);
      await page.getByRole("button", { name: "Trocar celular" }).click();
    };
    await trocar(NOVO, "senha-errada");
    await expect(page.locator(ALERTA)).toContainText("Senha errada");
    await trocar(TEL.loja);
    await expect(page.locator(ALERTA)).toContainText("já tem conta");
    await trocar(TEL.admin);
    await expect(page.locator(ALERTA)).toContainText("já tem conta");
    await trocar(NOVO);
    await expect(page.getByText("Celular trocado.")).toBeVisible();

    // Entra com o número novo e continua com os mesmos dados.
    await context.clearCookies();
    await entrar(page, NOVO);
    await expect(page).toHaveURL(/\/inicio/);
    await page.goto("/cadastro");
    await expect(page.getByLabel("Seu nome")).toHaveValue("Pessoa Mudou");
  });

  test("admin limpa o faturamento e o plano só de loja de teste", async ({ page }) => {
    await entrar(page, TEL.admin);
    await page.goto("/admin/lojas");
    const cartao = page.locator("article", { hasText: LOJA.nome });
    await expect(cartao.getByText("Limpar dados de teste")).toHaveCount(0);
    await cartao.getByRole("button", { name: "Ocultar dos clientes (teste)" }).click();
    await cartao.getByText("Limpar dados de teste").click();
    await cartao.locator("label", { hasText: "Apagar também" }).locator("input").check();
    await cartao.screenshot({ path: test.info().outputPath("limpar-teste.png") });
    await cartao.getByRole("button", { name: "Limpar esta loja" }).click();
    await expect(cartao.locator(ALERTA)).toContainText("não dá para desfazer");
    await cartao.locator("label", { hasText: "Entendi" }).locator("input").check();
    await cartao.getByRole("button", { name: "Limpar esta loja" }).click();
    await expect(cartao.getByText("Faturamento, plano, pedidos e assinaturas apagados.")).toBeVisible();
    await expect(cartao.getByText("Sem plano · fora do ar")).toBeVisible();
    await expect(cartao.getByText("0 assinante(s)")).toBeVisible();
    await expect(cartao.getByText(/Apagar também 0 pedido\(s\) e 0 assinatura\(s\)/)).toBeVisible();
  });
});
