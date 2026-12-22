import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";

// "Usuário 0": conta do administrador de suporte, que não depende de celular.
// Entra digitando "admin" (ou "0") no campo do celular e a senha.
// A senha fica só como hash em ADMIN_SENHA_HASH (formato scrypt:sal:hash; gere com
// `node scripts/hash-senha.mjs`). Trocar a variável troca a senha no próximo login.

export const TELEFONE_ADMIN0 = "0";

/** "admin" ou "0" → conta do admin de suporte; senão null. */
export function ehAdmin0(entrada: string): boolean {
  const t = entrada.trim().toLowerCase();
  return t === "admin" || t === TELEFONE_ADMIN0;
}

function hashConfigurado(): string | null {
  const h = (process.env.ADMIN_SENHA_HASH ?? "").trim();
  // Guardado com ":" porque o "$" é expandido pelos arquivos .env.
  return h ? h.replaceAll(":", "$") : null;
}

/** Garante a conta do admin de suporte (papel admin, senha da variável). null = não configurada. */
export async function contaAdmin0() {
  const hash = hashConfigurado();
  if (!hash) return null;
  const db = await getDb();
  const [u] = await db.select().from(schema.usuarios).where(eq(schema.usuarios.telefone, TELEFONE_ADMIN0)).limit(1);
  if (!u) {
    const [novo] = await db
      .insert(schema.usuarios)
      .values({ telefone: TELEFONE_ADMIN0, nome: "Administrador (suporte)", papel: "admin", senhaHash: hash, declarou18: true })
      .onConflictDoNothing()
      .returning();
    return novo ?? null;
  }
  if (u.papel !== "admin" || u.senhaHash !== hash || u.excluidoEm) {
    const [atual] = await db
      .update(schema.usuarios)
      .set({ papel: "admin", senhaHash: hash, excluidoEm: null })
      .where(eq(schema.usuarios.id, u.id))
      .returning();
    return atual;
  }
  return u;
}
