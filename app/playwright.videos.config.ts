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
  },
  webServer: {
    command: `node -e "require('fs').rmSync('.data/pglite-videos',{recursive:true,force:true})" && npx next start -p ${PORTA}`,
    url: `http://localhost:${PORTA}`,
    timeout: 120_000,
    reuseExistingServer: false,
    env: {
      PGLITE_DIR: ".data/pglite-videos",
      DATABASE_URL: "",
      APP_URL: `http://localhost:${PORTA}`,
      SESSION_SECRET: "segredo-so-para-os-videos-0123456789abcdef",
      CRON_SECRET: "cron-videos",
      ADMIN_TELEFONES: "94990000009",
      OTP_MODO_TESTE: "1",
      E2E_PAGAMENTO_SIMULADO: "1",
      MP_CLIENT_ID: "",
      MP_CLIENT_SECRET: "",
      WHATSAPP_PROVEDOR: "",
      VAPID_PUBLIC_KEY: vapid.publicKey,
      VAPID_PRIVATE_KEY: vapid.privateKey,
    },
  },
});
