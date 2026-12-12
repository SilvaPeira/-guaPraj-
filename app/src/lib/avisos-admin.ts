import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { telefonesAdmin } from "./destino";
import { notificar } from "./notificar";

type Aviso = { titulo: string; texto: string; link?: string };

/** Avisa todos os admins (no app, notificação e WhatsApp). Sem admin cadastrado, manda para ADMIN_TELEFONES. */
export async function avisarAdmins(aviso: Aviso): Promise<void> {
  const db = await getDb();
  const admins = await db
    .select({ id: schema.usuarios.id, telefone: schema.usuarios.telefone })
    .from(schema.usuarios)
    .where(eq(schema.usuarios.papel, "admin"));
  if (admins.length) for (const a of admins) await notificar(a.id, aviso, a.telefone);
  else for (const t of telefonesAdmin()) await notificar(null, aviso, t);
}
