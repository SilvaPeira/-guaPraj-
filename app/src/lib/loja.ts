import "server-only";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { exigirUsuario } from "./sessao";
import { lojaEmSuporte } from "./suporte";

export type Loja = typeof schema.lojas.$inferSelect;

/**
 * Exige usuário dono de loja e devolve a loja dele.
 * O admin no modo suporte recebe a loja que abriu, com acesso total como se fosse o dono.
 */
export async function exigirLoja() {
  const u = await exigirUsuario(["loja", "admin"]);
  const db = await getDb();
  if (u.papel === "admin") {
    const id = await lojaEmSuporte(u);
    if (!id) redirect("/admin/lojas");
    const [loja] = await db.select().from(schema.lojas).where(eq(schema.lojas.id, id)).limit(1);
    if (!loja) redirect("/admin/lojas");
    return { usuario: u, loja, db };
  }
  const [loja] = await db.select().from(schema.lojas).where(eq(schema.lojas.donoId, u.id)).limit(1);
  if (!loja) redirect("/loja/cadastro");
  return { usuario: u, loja, db };
}
