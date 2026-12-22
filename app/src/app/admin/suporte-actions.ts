"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { exigirUsuario } from "@/lib/sessao";
import { abrirSuporte, fecharSuporte } from "@/lib/suporte";

const UUID = /^[0-9a-f-]{36}$/;

/** Admin: abre o painel de uma loja para dar suporte (acesso total, como o dono). */
export async function entrarNaLoja(form: FormData) {
  const u = await exigirUsuario(["admin"]);
  const id = String(form.get("lojaId") ?? "");
  if (!UUID.test(id)) return;
  const db = await getDb();
  const [l] = await db.select({ id: schema.lojas.id }).from(schema.lojas).where(eq(schema.lojas.id, id)).limit(1);
  if (!l) return;
  await abrirSuporte(u.id, l.id);
  redirect("/loja");
}

/** Sai do modo suporte e volta para a ficha da loja no painel do admin. */
export async function sairDoSuporte(form: FormData) {
  await fecharSuporte();
  const id = String(form.get("lojaId") ?? "");
  redirect(UUID.test(id) ? `/admin/lojas?ver=${id}` : "/admin/lojas");
}
