// Restaura uma cópia de segurança feita por /api/cron/backup.
//
// 1. Baixe o arquivo do dia (Blob privado "aguapraja-backups"):
//      npx vercel blob list
//      npx vercel blob get backups/AAAA-MM-DD.json.gz
// 2. Veja o que tem nele (não muda nada no banco):
//      npx tsx --env-file=<arquivo .env> scripts/restaurar-backup.ts AAAA-MM-DD.json.gz
// 3. Restaure de verdade (APAGA os dados atuais e põe os do backup):
//      npx tsx --env-file=<arquivo .env> scripts/restaurar-backup.ts AAAA-MM-DD.json.gz --confirmar
//
// O banco de destino (DATABASE_URL) precisa estar com as migrações em dia.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { restaurarBackup, type Backup } from "../src/lib/backup";

async function main() {
  const arquivo = process.argv[2];
  const confirmar = process.argv.includes("--confirmar");
  if (!arquivo) {
    console.error("Uso: restaurar-backup.ts <arquivo.json.gz> [--confirmar]");
    process.exit(1);
  }
  const bruto = readFileSync(arquivo);
  const b: Backup = JSON.parse((arquivo.endsWith(".gz") ? gunzipSync(bruto) : bruto).toString("utf8"));
  console.log(`Backup de ${b.geradoEm} (última migração: ${b.ultimaMigracao ?? "?"})`);
  for (const t of b.tabelas) console.log(`  ${t.nome}: ${t.linhas.length}`);

  if (!confirmar) {
    console.log("\nNada foi alterado. Para restaurar, rode de novo com --confirmar.");
    return;
  }
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL não definida.");
    process.exit(1);
  }
  const client = postgres(url, { max: 1, prepare: false });
  try {
    const r = await restaurarBackup(drizzle(client), b);
    console.log(`\nRestaurado: ${r.linhas} linhas em ${r.tabelas} tabelas.`);
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
