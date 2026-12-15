"use server";

import { redirect } from "next/navigation";
import { exigirCliente } from "@/lib/cliente";
import { criarPedido, ErroPedido } from "@/lib/pedidos";
import { reaisParaCentavos } from "@/lib/validacao";
import { avisarLojaNovoPedido } from "@/lib/avisos";
import { confirmarSeAutomatico } from "@/lib/entregadores";
import { criarCobranca, ErroPagamento } from "@/lib/mercadopago";
import { urlBase } from "@/lib/url";

export type EstadoPedido = { erro?: string };

const inteiro = (v: FormDataEntryValue | null, max = 99) => {
  const n = Number(v);
  return Number.isInteger(n) ? Math.min(max, Math.max(0, n)) : 0;
};

export async function fazerPedido(_: EstadoPedido, form: FormData): Promise<EstadoPedido> {
  const { usuario, endereco } = await exigirCliente();
  const lojaId = String(form.get("lojaId") ?? "");
  const tipo = String(form.get("tipoHorario") ?? "");
  if (!["imediato", "exato", "janela", "periodo"].includes(tipo)) return { erro: "Escolha o horário." };
  const data = String(form.get("data") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return { erro: "Escolha o dia." };

  const itens: { produtoId: string; qtd: number; trocaCasco: boolean; embalagem?: boolean }[] = [];
  // Uma linha por produto e opção: "linha:<produto>:<u|e>:<n|r>" (unidade/fardo, normal/retornável).
  for (const [k, v] of form.entries()) {
    const m = /^linha:([0-9a-f-]{36}):([ue]):([nr])$/.exec(k);
    if (m) itens.push({ produtoId: m[1], qtd: inteiro(v), trocaCasco: m[3] === "r", embalagem: m[2] === "e" });
  }
  const galoes = inteiro(form.get("galoes"));
  const cascosComprados = form.get("casco") === "comprar" ? inteiro(form.get("cascosComprar")) : 0;
  const modCasco = form.get("casco");
  const emprestimo =
    modCasco === "comodato" || modCasco === "aluguel"
      ? { modalidade: modCasco as "comodato" | "aluguel", qtd: inteiro(form.get("cascosComprar")), aceitouTermo: form.get("aceitoTermo") === "on" }
      : null;

  let id: string;
  try {
    const p = await criarPedido({
      clienteId: usuario.id,
      lojaId,
      enderecoId: endereco.id,
      ponto: endereco,
      modo: form.get("modo") === "retirada" ? "retirada" : "entrega",
      tipoHorario: tipo as "imediato" | "exato" | "janela" | "periodo",
      data,
      inicio: String(form.get("inicio") ?? ""),
      fim: String(form.get("fim") ?? ""),
      galoes,
      cascosComprados,
      emprestimo,
      itens,
      formaPagamento: form.get("pagamento") === "online" ? "online" : "na_entrega",
      meio: (["dinheiro", "pix", "cartao"] as const).find((m) => m === form.get("meio")) ?? null,
      trocoParaCentavos: form.get("meio") === "dinheiro" ? reaisParaCentavos(form.get("troco")) : null,
      declarou18: form.get("maior18") === "on",
      assinaturaId: String(form.get("assinaturaId") ?? "") || null,
    });
    id = p.id;
    await confirmarSeAutomatico(p.id);
    await avisarLojaNovoPedido(p.id);
  } catch (e) {
    if (e instanceof ErroPedido) return { erro: e.message };
    throw e;
  }
  if (form.get("pagamento") === "online") {
    let link: string | null = null;
    try {
      link = await criarCobranca(id, usuario.id, await urlBase());
    } catch (e) {
      if (!(e instanceof ErroPagamento)) throw e;
      console.error("[pedido] não gerou cobrança", id, e.message);
    }
    // Sem link (falha momentânea), o pedido segue e o cliente paga pelo botão no pedido.
    if (link) redirect(link);
    redirect(`/pedidos/${id}?novo=1&pagamento=falhou`);
  }
  redirect(`/pedidos/${id}?novo=1`);
}
