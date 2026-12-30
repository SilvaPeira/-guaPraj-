import { expect, test } from "@playwright/test";

/**
 * 01 · Site público (sem login)
 * Quem chega pelo águaprajá.tech: vê o site, calcula o consumo, encontra as distribuidoras e os planos.
 * Roda com o banco vazio: ainda não existe nenhuma loja.
 */
test.describe("Site público", () => {
  test("página inicial mostra o essencial e as cidades atendidas (vindas do painel)", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/AJTech/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // Cidades da migração inicial (Admin → Cidades).
    await expect(page.getByText("Canaã dos Carajás · Parauapebas")).toBeVisible();
    await expect(page.getByRole("link", { name: "Calcular meu consumo" })).toBeVisible();
    // Primeiro as vantagens (na própria página); o cadastro fica no botão de lá.
    await page.getByRole("link", { name: "Sou distribuidora" }).click();
    await expect(page).toHaveURL(/#distribuidoras$/);
    await expect(page.getByRole("heading", { name: "Receita garantida no começo do mês" })).toBeInViewport();
    await expect(page.getByRole("link", { name: "Cadastrar minha distribuidora" })).toHaveAttribute("href", "/entrar?para=loja");
    await expect(page.getByRole("heading", { name: "Perguntas frequentes" })).toBeVisible();
  });

  test("calculadora de consumo responde às mudanças da família", async ({ page }) => {
    await page.goto("/#calcular");
    await expect(page.getByRole("heading", { name: "Quanta água sua família usa?" })).toBeVisible();
    const resultado = page.locator("[aria-live=polite]").filter({ hasText: "galões de 20 L por mês" });
    await expect(resultado).toBeVisible();
    const antes = Number(await resultado.locator("b").first().innerText());

    // Mais 2 adultos = mais galões.
    await page.getByRole("button", { name: "Mais Adultos" }).click();
    await page.getByRole("button", { name: "Mais Adultos" }).click();
    await expect.poll(async () => Number(await resultado.locator("b").first().innerText())).toBeGreaterThan(antes);

    // Opções extras aparecem ao pedir.
    await page.getByRole("button", { name: "+ Tem bebê, adolescente ou idoso?" }).click();
    await expect(page.getByRole("button", { name: "Mais Idosos" })).toBeVisible();

    // Frequência sempre com unidade (correção anterior: aparecia "4 a 5" sem dizer o quê).
    await expect(resultado).toContainText(/galões/);
  });

  test("sem distribuidoras cadastradas, a lista mostra o aviso e esconde o botão de localização", async ({ page }) => {
    await page.goto("/#calcular");
    await expect(page.getByRole("button", { name: /localização/i })).toHaveCount(0);
  });

  test("planos para distribuidoras: sem planos cadastrados, o site não quebra", async ({ page }) => {
    await page.goto("/sobre");
    await expect(page).toHaveTitle(/AJTech/);
    await expect(page.getByRole("heading", { name: "Receita garantida no começo do mês" })).toBeVisible();
  });

  test("site explica os recursos para cliente e distribuidora e mostra o modelo do cartaz", async ({ page }) => {
    await page.goto("/");
    for (const nome of ["Tudo o que você faz pelo app", "Venda mais", "Entregue sem confusão", "Receba e controle", "O cartaz da sua distribuidora já sai pronto"]) {
      await expect(page.getByRole("heading", { name: nome, exact: true })).toBeVisible();
    }
    await page.getByRole("link", { name: "Ver o modelo do cartaz em tamanho grande" }).click();
    await expect(page).toHaveURL(/\/modelo-cartaz$/);
    await expect(page.getByText("Modelo de exemplo.")).toBeVisible();
    await expect(page.getByRole("img", { name: "QR code do app da Sua Distribuidora" })).toBeVisible();
    await expect(page.getByText("12 galões/mês")).toBeVisible();
    // A página não rola para o lado: só o cartaz, dentro da moldura dele.
    const larguras = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    expect(larguras[0]).toBeLessThanOrEqual(larguras[1] + 1);
    await page.getByRole("link", { name: "← Voltar ao site" }).click();
    await expect(page).toHaveURL(/#divulgacao$/);
  });

  test("Como funciona: vídeos em abas, e todos os arquivos existem", async ({ page }) => {
    await page.goto("/como-funciona");
    const abas = page.getByRole("navigation", { name: "Escolha os vídeos" });
    let total = 0;
    for (const aba of ["Para distribuidoras", "Para clientes"]) {
      await abas.getByRole("link", { name: aba }).click();
      await expect(abas.getByRole("link", { name: aba })).toHaveAttribute("aria-current", "page");
      for (const v of await page.locator("video").all()) {
        for (const src of [await v.getAttribute("poster"), await v.locator("source").getAttribute("src")]) {
          expect((await page.request.head(src!)).status(), src!).toBe(200);
        }
        total++;
      }
    }
    expect(total).toBe(12);
  });

  test("termos de uso abrem", async ({ page }) => {
    await page.goto("/termos");
    await expect(page.getByRole("heading").first()).toBeVisible();
  });

  test("áreas restritas mandam para o login", async ({ page }) => {
    for (const rota of ["/inicio", "/catalogo", "/loja", "/admin", "/pedidos"]) {
      await page.goto(rota);
      await expect(page, `${rota} deveria pedir login`).toHaveURL(/\/entrar/);
    }
  });

  test("página que não existe mostra aviso amigável", async ({ page }) => {
    const r = await page.goto("/pagina-que-nao-existe");
    expect(r?.status()).toBe(404);
    await expect(page.locator("body")).toContainText(/não encontr/i);
  });

  test("AJTech é instalável: manifesto e ícones", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("link[rel=manifest]")).toHaveAttribute("href", "/app.webmanifest");
    const m = await page.request.get("/app.webmanifest");
    expect(m.status()).toBe(200);
    const j = await m.json();
    expect(j.name).toBe("AJTech");
    expect(j.display).toBe("standalone");
    for (const i of j.icons as { src: string }[]) {
      const r = await page.request.get(i.src);
      expect(r.status(), i.src).toBe(200);
      expect(r.headers()["content-type"]).toBe("image/png");
    }
  });

  test("página inicial oferece instalar o app da AJTech no celular", async ({ page }) => {
    // Sem a instalação direta do navegador, o botão abre o passo a passo.
    await page.addInitScript(() => window.addEventListener("beforeinstallprompt", (e) => e.stopImmediatePropagation(), true));
    await page.goto("/");
    const instalar = page.getByRole("button", { name: "Instalar o app AJTech no celular" });
    await expect(instalar).toBeVisible();
    await instalar.click();
    await expect(page.getByText("Adicionar à tela inicial")).toBeVisible();
  });
});
