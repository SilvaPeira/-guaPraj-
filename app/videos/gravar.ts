import { expect, type Browser, type BrowserContext, type Locator, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

/** Celular em pé (tamanho de um iPhone), gravado em alta (2×). */
const TELA = { width: 390, height: 844 };
export const PASTA_BRUTA = path.join(__dirname, "..", "videos-resultados", "brutos");
export const SENHA = "demo-aguapraja-123";

/** Legenda no topo e o círculo de toque. Fica guardada na aba para continuar visível depois de trocar de página. */
const SOBREPOSICAO = `
(() => {
  const instalar = () => {
    if (document.getElementById("__demo-legenda")) return;
    const css = document.createElement("style");
    css.textContent = \`
      #__demo-legenda{position:fixed;left:10px;right:10px;top:10px;z-index:2147483647;pointer-events:none;
        background:rgba(19,33,58,.94);color:#fff;font:700 17px/1.35 system-ui,-apple-system,"Segoe UI",sans-serif;
        padding:12px 14px;border-radius:14px;box-shadow:0 6px 24px rgba(0,0,0,.25);transition:opacity .25s}
      #__demo-legenda:empty{opacity:0}
      .__demo-toque{position:fixed;z-index:2147483646;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;
        pointer-events:none;background:rgba(29,95,209,.28);border:3px solid #1d5fd1;animation:__demoToque .7s ease-out forwards}
      @keyframes __demoToque{0%{transform:scale(.4);opacity:1}100%{transform:scale(1.25);opacity:0}}\`;
    document.head.appendChild(css);
    const div = document.createElement("div");
    div.id = "__demo-legenda";
    div.textContent = sessionStorage.getItem("__demo-legenda") || "";
    document.body.appendChild(div);
  };
  window.__legenda = (t) => {
    sessionStorage.setItem("__demo-legenda", t);
    instalar();
    document.getElementById("__demo-legenda").textContent = t;
  };
  window.__toque = (x, y) => {
    const c = document.createElement("div");
    c.className = "__demo-toque";
    c.style.left = x + "px";
    c.style.top = y + "px";
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 800);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", instalar);
  else instalar();
})();`;

/** Contexto sem gravação (preparar dados, entrar). */
export async function contextoSimples(browser: Browser) {
  return browser.newContext({ viewport: TELA, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
}

/** Contexto gravando (opcionalmente já logado). */
export async function contextoGravando(browser: Browser, sessao?: Awaited<ReturnType<BrowserContext["storageState"]>>) {
  fs.mkdirSync(PASTA_BRUTA, { recursive: true });
  const ctx = await browser.newContext({
    viewport: TELA,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    storageState: sessao,
    recordVideo: { dir: PASTA_BRUTA, size: { width: TELA.width * 2, height: TELA.height * 2 } },
  });
  await ctx.addInitScript(SOBREPOSICAO);
  return ctx;
}

/** Fecha a gravação e guarda o vídeo com o nome dado (webm bruto, convertido depois para MP4). */
export async function salvarVideo(page: Page, nome: string) {
  const video = page.video();
  await page.context().close();
  if (!video) throw new Error("sem vídeo");
  fs.renameSync(await video.path(), path.join(PASTA_BRUTA, `${nome}.webm`));
}

export const pausa = (page: Page, ms: number) => page.waitForTimeout(ms);

export async function legenda(page: Page, texto: string, espera = 2200) {
  await page.evaluate((t) => (window as unknown as { __legenda: (t: string) => void }).__legenda(t), texto);
  await pausa(page, espera);
}

/** Rola com calma até o elemento, mostra o toque e clica. */
export async function tocar(page: Page, alvo: Locator, espera = 900) {
  await expect(alvo).toBeVisible();
  await alvo.evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "center" }));
  await pausa(page, 650);
  const caixa = await alvo.boundingBox();
  if (caixa) await page.evaluate(([x, y]) => (window as unknown as { __toque: (x: number, y: number) => void }).__toque(x, y), [caixa.x + caixa.width / 2, caixa.y + caixa.height / 2]);
  await pausa(page, 250);
  await alvo.click();
  await pausa(page, espera);
}

/** Digita como uma pessoa (letra por letra). */
export async function digitar(page: Page, alvo: Locator, texto: string) {
  await alvo.evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "center" }));
  await pausa(page, 450);
  await alvo.click();
  await alvo.fill("");
  await alvo.pressSequentially(texto, { delay: 55 });
  await pausa(page, 350);
}

/** Rola a página devagar (para mostrar o que tem embaixo). */
export async function rolar(page: Page, pixels: number, espera = 1200) {
  await page.evaluate((y) => window.scrollBy({ top: y, behavior: "smooth" }), pixels);
  await pausa(page, espera);
}

/** Tela de abertura ou de fim, com a cor do ÁguaPrajá. */
export async function cartela(page: Page, titulo: string, texto: string, ms = 2800) {
  await page.setContent(`<!doctype html><html lang="pt-BR"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;height:100vh;display:flex;flex-direction:column;justify-content:center;gap:18px;padding:0 32px;box-sizing:border-box;background:linear-gradient(160deg,#1a4fc4,#1d5fd1 55%,#0a6f9e);color:#fff;font-family:system-ui,-apple-system,'Segoe UI',sans-serif">
    <div style="display:flex;align-items:center;gap:10px;font-weight:800;font-size:22px">
      <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5C8.5 7 6 10.2 6 13.5a6 6 0 0 0 12 0C18 10.2 15.5 7 12 2.5z"/></svg>ÁguaPrajá</div>
    <div style="font-weight:800;font-size:31px;line-height:1.15">${titulo}</div>
    <div style="font-size:18px;line-height:1.4;color:#dbe6fb">${texto}</div>
    <div style="margin-top:22px;font-weight:700;font-size:16px;color:#bfe4f5">águaprajá.tech</div>
  </body></html>`);
  await pausa(page, ms);
}

/** Entra sem gravar e devolve a sessão (para os vídeos começarem já dentro do app). */
export async function sessaoDe(browser: Browser, telefone: string, para?: "loja") {
  const ctx = await contextoSimples(browser);
  const page = await ctx.newPage();
  await page.goto(para ? `/entrar?para=${para}` : "/entrar");
  await page.getByLabel("Seu celular").fill(telefone);
  await page.getByRole("button", { name: "Continuar" }).click();
  const criar = page.getByLabel("Crie uma senha (mínimo 6)");
  const senha = page.getByLabel("Senha", { exact: true });
  await expect(criar.or(senha)).toBeVisible();
  if (await criar.isVisible()) {
    await criar.fill(SENHA);
    await page.getByLabel("Repita a senha").fill(SENHA);
    await page.getByRole("button", { name: "Criar conta e entrar" }).click();
  } else {
    await senha.fill(SENHA);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
  }
  await expect(page).not.toHaveURL(/\/entrar/);
  const estado = await ctx.storageState();
  await ctx.close();
  return estado;
}

/** Clique no mapa = pino ali (mesmo ponto para a loja e para o cliente). */
export async function marcarNoMapa(page: Page) {
  const mapa = page.locator(".leaflet-container").filter({ visible: true }).first();
  await expect(mapa.locator(".leaflet-marker-icon")).toHaveCount(1);
  await mapa.evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "center" }));
  await pausa(page, 1500);
  const caixa = (await mapa.boundingBox())!;
  const ponto = { x: 170, y: 120 };
  await page.evaluate(([x, y]) => (window as unknown as { __toque: (x: number, y: number) => void }).__toque(x, y), [caixa.x + ponto.x, caixa.y + ponto.y]);
  await mapa.click({ position: ponto });
  await pausa(page, 1000);
}
