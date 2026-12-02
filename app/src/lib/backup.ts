// Cópia de segurança do banco: todas as tabelas do schema "public" em JSON,
// na ordem certa para restaurar (tabelas "mãe" antes das "filhas").
// Quem serializa é o próprio Postgres (json_agg), então datas, números e JSON
// voltam exatamente como estavam ao restaurar (json_populate_recordset).
import { sql, type SQL } from "drizzle-orm";

type ComExecute = { execute: (q: SQL) => Promise<unknown> };

export type Backup = {
  versao: 1;
  geradoEm: string;
  ultimaMigracao: string | null;
  tabelas: { nome: string; linhas: Record<string, unknown>[] }[];
};

// postgres-js devolve um array; PGlite devolve { rows }.
async function linhas<T>(db: ComExecute, q: SQL): Promise<T[]> {
  const r = await db.execute(q);
  return (Array.isArray(r) ? r : (r as { rows: T[] }).rows) as T[];
}

/** Tabelas do schema public, com as referenciadas antes de quem as referencia. */
export async function tabelasEmOrdem(db: ComExecute): Promise<string[]> {
  const todas = (
    await linhas<{ nome: string }>(
      db,
      sql`select table_name as nome from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name`,
    )
  ).map((t) => t.nome);
  const fks = await linhas<{ filha: string; mae: string }>(
    db,
    sql`select f.relname as filha, m.relname as mae
        from pg_constraint c
        join pg_class f on f.oid = c.conrelid
        join pg_class m on m.oid = c.confrelid
        join pg_namespace n on n.oid = f.relnamespace
        where c.contype = 'f' and n.nspname = 'public' and c.conrelid <> c.confrelid`,
  );
  const ordem: string[] = [];
  const falta = new Set(todas);
  while (falta.size) {
    const prontas = [...falta].filter((t) => fks.every((fk) => fk.filha !== t || !falta.has(fk.mae)));
    if (!prontas.length) throw new Error(`Referência circular entre tabelas: ${[...falta].join(", ")}`);
    for (const t of prontas) {
      ordem.push(t);
      falta.delete(t);
    }
  }
  return ordem;
}

export async function gerarBackup(db: ComExecute): Promise<Backup> {
  const tabelas: Backup["tabelas"] = [];
  for (const nome of await tabelasEmOrdem(db)) {
    const [r] = await linhas<{ dados: Record<string, unknown>[] | string }>(
      db,
      sql`select coalesce(json_agg(t), '[]'::json) as dados from ${sql.identifier(nome)} t`,
    );
    tabelas.push({ nome, linhas: typeof r.dados === "string" ? JSON.parse(r.dados) : r.dados });
  }
  let ultimaMigracao: string | null = null;
  try {
    const [m] = await linhas<{ criada: string | number }>(db, sql`select created_at as criada from drizzle.__drizzle_migrations order by created_at desc limit 1`);
    ultimaMigracao = m ? String(m.criada) : null;
  } catch {
    // banco sem a tabela de migrações: segue sem essa informação
  }
  return { versao: 1, geradoEm: new Date().toISOString(), ultimaMigracao, tabelas };
}

/**
 * Apaga os dados atuais das tabelas do backup e coloca os do backup no lugar.
 * Use um banco com UMA conexão só (begin/commit precisam cair na mesma) e já
 * migrado para a mesma versão do backup.
 */
export async function restaurarBackup(db: ComExecute, b: Backup): Promise<{ tabelas: number; linhas: number }> {
  if (b.versao !== 1) throw new Error(`Versão de backup desconhecida: ${b.versao}`);
  const existentes = new Set(await tabelasEmOrdem(db));
  const faltando = b.tabelas.filter((t) => !existentes.has(t.nome)).map((t) => t.nome);
  if (faltando.length) throw new Error(`O banco de destino não tem as tabelas: ${faltando.join(", ")}. Rode as migrações antes.`);

  let total = 0;
  await db.execute(sql`begin`);
  try {
    if (b.tabelas.length) {
      await db.execute(sql`truncate ${sql.join(b.tabelas.map((t) => sql.identifier(t.nome)), sql`, `)} cascade`);
    }
    for (const t of b.tabelas) {
      for (let i = 0; i < t.linhas.length; i += 500) {
        const lote = t.linhas.slice(i, i + 500);
        const tab = sql.identifier(t.nome);
        await db.execute(sql`insert into ${tab} select * from json_populate_recordset(null::${tab}, ${JSON.stringify(lote)}::json)`);
        total += lote.length;
      }
    }
    // Contadores (serial) continuam de onde os dados restaurados pararam.
    const seriais = await linhas<{ tabela: string; coluna: string }>(
      db,
      sql`select table_name as tabela, column_name as coluna from information_schema.columns where table_schema = 'public' and column_default like 'nextval(%'`,
    );
    for (const s of seriais) {
      const tab = sql.identifier(s.tabela);
      const col = sql.identifier(s.coluna);
      await db.execute(sql`select setval(pg_get_serial_sequence(${s.tabela}, ${s.coluna}), coalesce((select max(${col}) from ${tab}), 0) + 1, false)`);
    }
    await db.execute(sql`commit`);
  } catch (e) {
    await db.execute(sql`rollback`);
    throw e;
  }
  return { tabelas: b.tabelas.length, linhas: total };
}
