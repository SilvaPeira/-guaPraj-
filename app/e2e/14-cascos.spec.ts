import { expect, test } from "@playwright/test";
import { entrar, horarioAmanha, ler, TEL } from "./ajuda";

/**
 * 14 · Cascos da loja
 * A loja informa quantos cascos tem e liga o comodato (com limite, prazo e caução) e o aluguel.
 * O cliente sem casco pega emprestado no pedido e aceita o termo; na entrega vira empréstimo,
 * aparece para a loja (prazo) e para o cliente (Início); a loja registra a devolução.
 * Usa a loja e o cliente criados nos arquivos 02 e 03.
 */
test.describe.serial("Cascos da loja", () => {
  let numero = "";

  test("loja informa o total e liga comodato e aluguel", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja/cascos");
    await expect(page.getByRole("heading", { name: "Onde estão os cascos" })).toBeVisible();
    await page.getByLabel("Quantos cascos a loja tem ao todo?").fill("50");
    await page.getByRole("button", { name: "Salvar", exact: true }).first().click();
    await expect(page.getByText("Total salvo.")).toBeVisible();
    await expect(page.getByText("Total da loja", { exact: true }).locator("..")).toContainText("50");

    // Lançamento: comprou 10 cascos.
    const lanc = page.getByRole("region", { name: "Lançar entrada, baixa ou empréstimo" });
    await lanc.getByText("Comprei cascos").click();
    await lanc.getByLabel("Quantos").fill("10");
    await lanc.getByRole("button", { name: "Lançar" }).click();
    await expect(lanc.getByRole("status")).toContainText("Lançado.");
    await expect(page.getByText("Total da loja", { exact: true }).locator("..")).toContainText("60");
    await expect(page.getByText("Entraram 10 casco(s)")).toBeVisible();

    await page.getByRole("link", { name: /Regras de comodato, aluguel e validade/ }).click();
    await expect(page).toHaveURL(/\/loja\/cascos\/regras/);
    // Regras salvas ficam bloqueadas: "Editar regras" libera.
    await expect(page.getByLabel(/Comodato \(empréstimo grátis\)/)).toBeDisabled();
    await page.getByRole("button", { name: "Editar regras" }).click();
    await page.getByLabel(/Comodato \(empréstimo grátis\)/).check();
    await page.getByLabel("Limite por cliente").first().fill("2");
    await page.getByLabel("Prazo para devolver (dias)").fill("30");
    await page.getByLabel("Caução por casco (R$)").fill("20");
    await page.getByLabel(/Aluguel mensal/).check();
    await page.getByRole("button", { name: "Salvar regras" }).click();
    await expect(page.getByText("Informe o valor do aluguel por casco por mês.")).toBeVisible();
    await page.getByLabel("Valor por casco por mês (R$)").fill("5");
    await page.getByRole("button", { name: "Salvar regras" }).click();
    await expect(page.getByText("Regras salvas.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Editar regras" })).toBeVisible();
    await expect(page.getByLabel("Valor por casco por mês (R$)")).toBeDisabled();

    // O total salvo também fica bloqueado.
    await page.goto("/loja/cascos");
    await expect(page.getByLabel("Quantos cascos a loja tem ao todo?")).toBeDisabled();
  });

  test("empréstimo manual segue as regras (aluguel com o valor configurado)", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja/cascos");
    const lanc = page.getByRole("region", { name: "Lançar entrada, baixa ou empréstimo" });
    await lanc.getByText("Emprestei a um cliente").click();
    await lanc.locator("select[name=clienteId]").selectOption({ label: "Maria Teste" });
    await expect(lanc.getByText(/Empréstimo grátis · devolver em até 30 dias · caução de R\$\s20,00 por casco · até 2 por cliente/)).toBeVisible();
    await lanc.getByText(/^Aluguel \(R\$/).click();
    await expect(lanc.getByText(/Cobra R\$\s5,00 por casco por mês/)).toBeVisible();
    await lanc.getByLabel(/Recebi o 1º mês agora/).check();
    await lanc.getByLabel("Quantos").fill("1");
    await lanc.getByRole("button", { name: "Lançar" }).click();
    await expect(lanc.getByRole("status")).toContainText("Lançado.");
    const item = page.locator("li").filter({ hasText: "Maria Teste" }).filter({ hasText: "Aluguel" }).filter({ has: page.getByRole("button", { name: "Recebi 1 mês" }) });
    await expect(item).toContainText(/Aluguel R\$\s5,00\/mês · pago até/);
    await item.getByRole("button", { name: "Devolveu 1" }).click();
    await expect(item).toHaveCount(0);
  });

  test("cliente sem casco pega emprestado e aceita o termo", async ({ page }) => {
    await entrar(page, TEL.cliente);
    await page.goto(`/pedir/${ler("lojaId")}`);
    await page.locator("label", { hasText: "Pegar emprestado (caução R$" }).click();
    await page.locator("label", { hasText: /^Alugar/ }).waitFor();
    // Termo com as regras da loja; sem aceitar, não dá para confirmar.
    await expect(page.getByText(/em comodato \(empréstimo gratuito\), 1 casco\(s\)/)).toBeVisible();
    await expect(page.getByText(/Devolvo o\(s\) casco\(s\) em até 30 dias/)).toBeVisible();
    await expect(page.getByRole("list", { name: "Itens do pedido" })).toContainText(/1× Casco emprestado \(caução\)\s*R\$\s20,00/);
    await horarioAmanha(page);
    await page.locator("label", { hasText: "Na entrega" }).click();
    await page.getByRole("group", { name: "Como vai pagar?" }).locator("label", { hasText: "Dinheiro" }).click();
    await expect(page.getByRole("button", { name: "Aceite o termo do casco" })).toBeDisabled();
    await page.getByLabel("Li e aceito o termo").check();
    await page.getByRole("button", { name: /Confirmar pedido/ }).click();
    await expect(page).toHaveURL(/\/pedidos\//);
    numero = (await page.getByRole("heading", { level: 1 }).innerText()).replace(/\D/g, "");
    expect(numero).not.toBe("");
  });

  test("loja entrega: o casco emprestado vira empréstimo com prazo", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto(`/loja?data=${ler("dataPedido")}`);
    const cartao = page.locator("article", { hasText: `#${numero} ·` });
    await expect(cartao.getByText("1 casco(s) emprestado(s) da loja")).toBeVisible();
    // 2 galões: 1 troca o vazio, 1 vai com o casco emprestado.
    await expect(cartao.getByText("Recolher 1 casco(s)")).toBeVisible();
    await cartao.getByRole("button", { name: "Confirmar", exact: true }).click();
    await cartao.getByRole("button", { name: "Saiu para entrega" }).click();
    await cartao.getByRole("button", { name: "Entregue", exact: true }).click();
    await cartao.getByRole("button", { name: "Confirmar entrega" }).click();
    await expect(cartao.getByText("Entregue", { exact: true }).first()).toBeVisible();

    await page.goto("/loja/cascos");
    const item = page.locator("li").filter({ hasText: "Maria Teste" }).filter({ hasText: "Comodato" }).filter({ has: page.getByRole("button", { name: "Devolveu 1" }) });
    await expect(item).toContainText("1 casco(s) · Comodato");
    await expect(item.getByText(/Devolver até \d{2}\/\d{2}\/\d{2}/)).toBeVisible();
    await expect(item).toContainText(/Caução paga: R\$\s20,00/);
    await expect(page.getByText("Comodato na entrega · Maria Teste")).toBeVisible();
  });

  test("cliente avalia com nota baixa; a loja é avisada, vê em Avaliações e responde", async ({ page }) => {
    await entrar(page, TEL.cliente);
    await page.goto("/pedidos");
    await page.getByRole("link", { name: new RegExp(`#${numero}\\b`) }).first().click();
    await page.getByRole("radio", { name: "2 estrelas" }).click();
    await page.getByLabel("Quer contar mais? (opcional)").fill("Atrasou bastante.");
    await page.getByRole("button", { name: "Enviar avaliação" }).click();
    await expect(page.getByText(/Sua avaliação: ★★ · “Atrasou bastante.”/)).toBeVisible();
    const urlPedido = new URL(page.url()).pathname;

    await page.context().clearCookies();
    await entrar(page, TEL.loja);
    await page.goto("/avisos");
    await expect(page.getByText(new RegExp(`★★☆☆☆ Maria Teste avaliou o pedido #${numero}: “Atrasou bastante.”`))).toBeVisible();
    await page.goto("/loja/avaliacoes");
    await expect(page.getByRole("list", { name: "Avaliações por nota" })).toBeVisible();
    await page.getByRole("link", { name: "2 ★" }).click();
    const card = page.locator("li", { hasText: `pedido #${numero}` });
    await expect(card).toContainText("“Atrasou bastante.”");
    await card.getByLabel("Responder a Maria Teste").fill("Desculpe! Vamos melhorar o horário.");
    await card.getByRole("button", { name: "Responder" }).click();
    await expect(card.getByRole("status")).toContainText("Resposta enviada ao cliente.");
    // Resposta salva fica bloqueada até "Editar resposta".
    await expect(card.getByLabel("Sua resposta")).toBeDisabled();
    await expect(card.getByRole("button", { name: "Editar resposta" })).toBeVisible();

    await page.context().clearCookies();
    await entrar(page, TEL.cliente);
    await page.goto(urlPedido);
    await expect(page.getByText("Resposta da loja: Desculpe! Vamos melhorar o horário.")).toBeVisible();
  });

  test("agenda: filtro por período personalizado", async ({ page }) => {
    await entrar(page, TEL.loja);
    await page.goto("/loja");
    await page.getByText("Ver um período (ex.: do dia 1 ao dia 30)").click();
    const form = page.getByRole("form", { name: "Período da agenda" });
    // Data inicial depois da final: o app avisa.
    await form.getByLabel("De").fill("2030-02-10");
    await form.getByLabel("Até").fill("2030-02-01");
    await form.getByRole("button", { name: "Ver período" }).click();
    await expect(page.getByText("A data inicial é depois da final.")).toBeVisible();
    // Período com o dia do pedido: mostra os pedidos agrupados por dia.
    await page.goto(`/loja?de=${ler("dataPedido")}&ate=${ler("dataPedido")}`);
    await expect(page.getByRole("heading", { name: /^Período de .* pedido\(s\)$/ })).toBeVisible();
    await expect(page.locator("article", { hasText: `#${numero} ·` })).toBeVisible();
  });

  test("cliente vê no Início o casco da loja com ele; loja registra a devolução", async ({ page }) => {
    await entrar(page, TEL.cliente);
    await page.goto("/inicio");
    const cascos = page.getByRole("region", { name: "Cascos da loja com você" });
    await expect(cascos).toContainText("1 casco(s)");
    await expect(cascos).toContainText(/Comodato · devolver até/);

    await page.context().clearCookies();
    await entrar(page, TEL.loja);
    await page.goto("/loja/cascos");
    const item = page.locator("li").filter({ hasText: "Maria Teste" }).filter({ hasText: "Comodato" }).filter({ has: page.getByRole("button", { name: "Devolveu 1" }) });
    await item.getByRole("button", { name: "Devolveu 1" }).click();
    await expect(item).toHaveCount(0);
    await expect(page.getByText(/Devolveu 1 casco\(s\) · devolver caução de R\$ 20,00/)).toBeVisible();
  });
});
