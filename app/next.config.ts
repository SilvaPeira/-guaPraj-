import type { NextConfig } from "next";

/** Domínio oficial (águaprajá.tech no formato técnico). */
const DOMINIO = "https://xn--guapraj-gwah.tech";

const nextConfig: NextConfig = {
  // PGlite (banco embutido usado no desenvolvimento) não deve ser empacotado.
  serverExternalPackages: ["@electric-sql/pglite"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Em produção, quem abre por um endereço *.vercel.app vai para o domínio oficial (o link nunca mostra "vercel").
  // /api fica de fora: webhooks (Mercado Pago) e tarefas automáticas não seguem redirecionamento.
  async redirects() {
    if (process.env.VERCEL_ENV !== "production") return [];
    return [
      {
        source: "/:caminho((?!api/).*)",
        has: [{ type: "host", value: "(?<sub>.*)\\.vercel\\.app" }],
        destination: `${DOMINIO}/:caminho`,
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
