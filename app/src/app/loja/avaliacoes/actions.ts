"use server";

import { revalidatePath } from "next/cache";
import { exigirLoja } from "@/lib/loja";
import { responderAvaliacao } from "@/lib/avaliacoes";
import { avisarRespostaAvaliacao } from "@/lib/avisos";
import { ErroPedido } from "@/lib/pedidos";

export type EstadoResposta = { erro?: string; ok?: string };

export async function responder(_: EstadoResposta, form: FormData): Promise<EstadoResposta> {
  const { loja } = await exigirLoja();
  const pedidoId = String(form.get("pedidoId") ?? "");
  try {
    await responderAvaliacao(loja.id, pedidoId, String(form.get("resposta") ?? ""));
  } catch (e) {
    if (e instanceof ErroPedido) return { erro: e.message };
    throw e;
  }
  await avisarRespostaAvaliacao(pedidoId);
  revalidatePath("/loja/avaliacoes");
  return { ok: "Resposta enviada ao cliente." };
}
