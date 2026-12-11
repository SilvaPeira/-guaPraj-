"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirLoja } from "@/lib/loja";
import { marcarGuia } from "@/lib/primeiros-passos";

/** Esconde o guia "Primeiros passos" do Início. */
export async function esconderGuia() {
  const { loja, db } = await exigirLoja();
  await marcarGuia(db, loja, { oculto: true });
  revalidatePath("/loja");
}

/** Mostra de novo o guia no Início (botão em Ajustes). */
export async function mostrarGuia() {
  const { loja, db } = await exigirLoja();
  await marcarGuia(db, loja, { oculto: false });
  redirect("/loja#primeiros-passos");
}

/** A loja copiou ou mandou uma mensagem de divulgação: marca o passo "Chame seus clientes". */
export async function marcarDivulgou() {
  const { loja, db } = await exigirLoja();
  await marcarGuia(db, loja, { divulgou: true });
}
