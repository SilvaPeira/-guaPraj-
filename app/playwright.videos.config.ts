import { defineConfig } from "@playwright/test";
import webpush from "web-push";

/**
 * Grava os vídeos de demonstração do site (/como-funciona) usando o app de verdade,
 * com uma loja e clientes fictícios num banco descartável.
 *
 * Rodar: npm run videos   (build + gravação + conversão para MP4 em public/videos)
 */
const vapid = webpush.generateVAPIDKeys();
const PORTA = 3231;

export default defineConfig({
  testDir: "./videos",
  workers: 1,
  fullyParallel: false,
  timeout: 300_000,
  expect: { timeout: 20_000 },
  retries: 0,
  reporter: [["list"]],
  outputDir: "videos-resultados/testes",
  use: {
    baseURL: `http://localhost:${PORTA}`,
    channel: "chrome",
    locale: "pt-BR",
    timezoneId: "America/Belem",
    video: "off",
    // Botão que não aparece: falha logo, em vez de esperar o tempo todo do vídeo.
    actionTimeout: 15_000,
  },
  webServer: {
    command: `node -e "require('fs').rmSync('.data/pglite-videos',{recursive:true,force:true})" && npx next start -p ${PORTA}`,
    url: `http://localhost:${PORTA}`,
    timeout: 120_000,
    reuseExistingServer: false,
    env: {
      PGLITE_DIR: ".data/pglite-videos",
      DATABASE_URL: "",
      // O endereço que aparece nos links e no cartaz (o app roda em localhost, mas o vídeo mostra o de verdade).
      APP_URL: "https://xn--guapraj-gwah.tech",
      SESSION_SECRET: "segredo-so-para-os-videos-0123456789abcdef",
      CRON_SECRET: "cron-videos",
      ADMIN_TELEFONES: "94990000009",
      OTP_MODO_TESTE: "1",
      E2E_PAGAMENTO_SIMULADO: "1",
      // Valores falsos: só para a tela mostrar o botão de conectar (ninguém conecta nos vídeos).
      MP_CLIENT_ID: "demo",
      MP_CLIENT_SECRET: "demo",
      WHATSAPP_PROVEDOR: "",
      VAPID_PUBLIC_KEY: vapid.publicKey,
      VAPID_PRIVATE_KEY: vapid.privateKey,
    },
  },
});
