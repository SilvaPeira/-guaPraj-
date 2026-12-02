import { gzipSync } from "node:zlib";
import { del, list, put } from "@vercel/blob";
import { getDb } from "@/db";
import { gerarBackup } from "@/lib/backup";
import { agoraLocal, somarDias } from "@/lib/tempo";

// Roda 1x por dia (vercel.json → crons): guarda uma cópia do banco no Blob
// privado "aguapraja-backups" e apaga as cópias com mais de DIAS_GUARDADOS dias.
// Para restaurar: scripts/restaurar-backup.ts.
const DIAS_GUARDADOS = 30;
export const maxDuration = 120;

export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || req.headers.get("authorization") !== `Bearer ${segredo}`) {
    return new Response("Não autorizado", { status: 401 });
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return Response.json({ ok: false, erro: "BLOB_READ_WRITE_TOKEN não configurado" }, { status: 500 });
  }

  const b = await gerarBackup(await getDb());
  const hoje = agoraLocal().data;
  const conteudo = gzipSync(JSON.stringify(b));
  const arquivo = `backups/${hoje}.json.gz`;
  await put(arquivo, conteudo, { access: "private", contentType: "application/gzip", addRandomSuffix: false, allowOverwrite: true });

  // Os nomes têm a data (AAAA-MM-DD), então comparar texto já compara datas.
  const limite = `backups/${somarDias(hoje, -DIAS_GUARDADOS)}`;
  const velhos: string[] = [];
  let cursor: string | undefined;
  do {
    const r = await list({ prefix: "backups/", cursor });
    velhos.push(...r.blobs.filter((x) => x.pathname < limite).map((x) => x.url));
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  if (velhos.length) await del(velhos);

  return Response.json({
    ok: true,
    arquivo,
    bytes: conteudo.length,
    tabelas: b.tabelas.length,
    linhas: b.tabelas.reduce((s, t) => s + t.linhas.length, 0),
    apagados: velhos.length,
  });
}
