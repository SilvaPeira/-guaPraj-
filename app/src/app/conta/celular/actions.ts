"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { ehAdmin0, TELEFONE_ADMIN0 } from "@/lib/admin0";
import { telefonesAdmin } from "@/lib/destino";
import { entrarComSenha } from "@/lib/senha";
import { exigirUsuario } from "@/lib/sessao";
import { formatarTelefone, normalizarTelefone } from "@/lib/telefone";

export type EstadoCelular = { erro?: string; ok?: string };

/** Troca o celular de entrada (cliente ou dono de loja). Pede a senha; erros contam para o bloqueio. */
export async function trocarCelular(_: EstadoCelular, form: FormData): Promise<EstadoCelular> {
  const u = await exigirUsuario(["cliente", "loja"]);
  const texto = (k: string) => String(form.get(k) ?? "");
  const novo = normalizarTelefone(texto("novo"));
  if (!novo) return { erro: "Digite o novo celular com DDD, ex.: (94) 9 9999-9999." };
  if (novo !== normalizarTelefone(texto("novo2"))) return { erro: "Os dois números não são iguais." };
  if (novo === u.telefone) return { erro: "Este já é o seu celular." };
  if (!u.senhaHash) return { erro: "Crie uma senha antes de trocar o celular." };
  const r = await entrarComSenha(u, texto("senha"));
  if (!r.ok) return { erro: r.erro };
  const ocupado = { erro: "Este celular já tem conta na AJTech. Use outro número." };
  // Número de administrador vira admin ao entrar: ninguém pode assumir um.
  if (ehAdmin0(novo) || novo === TELEFONE_ADMIN0 || telefonesAdmin().includes(novo)) return ocupado;
  const db = await getDb();
  const [jaTem] = await db.select({ id: schema.usuarios.id }).from(schema.usuarios).where(eq(schema.usuarios.telefone, novo)).limit(1);
  if (jaTem) return ocupado;
  try {
    await db.update(schema.usuarios).set({ telefone: novo }).where(eq(schema.usuarios.id, u.id));
  } catch (e) {
    // Outra pessoa criou conta com o número no mesmo instante (índice único).
    const [agora] = await db.select({ id: schema.usuarios.id }).from(schema.usuarios).where(eq(schema.usuarios.telefone, novo)).limit(1);
    if (agora) return ocupado;
    throw e;
  }
  revalidatePath("/", "layout");
  return { ok: `Celular trocado. Na próxima vez, entre com ${formatarTelefone(novo)}.` };
}
