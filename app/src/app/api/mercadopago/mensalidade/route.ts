import { assinaturaValida, modoPagamento } from "@/lib/mercadopago";
import { processarPagamentoMensalidade } from "@/lib/mensalidade";

// Aviso do Mercado Pago para as mensalidades das lojas (cobradas na conta do ÁguaPrajá).
// O conteúdo do aviso não é usado como verdade: o pagamento é consultado na API.
export async function POST(req: Request) {
  if (modoPagamento() !== "real") return new Response("ok");
  const u = new URL(req.url);
  let corpo: { type?: string; data?: { id?: string | number } } = {};
  try {
    corpo = await req.json();
  } catch {
    // alguns avisos vêm só pela query string
  }
  const tipo = corpo.type ?? u.searchParams.get("type") ?? u.searchParams.get("topic");
  const dataId = String(corpo.data?.id ?? u.searchParams.get("data.id") ?? u.searchParams.get("id") ?? "");
  if (tipo !== "payment" || !dataId) return new Response("ignorado");
  if (!assinaturaValida(req.headers.get("x-signature"), req.headers.get("x-request-id"), u.searchParams.get("data.id") ?? dataId)) {
    return new Response("assinatura inválida", { status: 401 });
  }
  try {
    await processarPagamentoMensalidade(dataId);
  } catch (e) {
    console.error("[mensalidade] webhook", dataId, e);
    return new Response("erro", { status: 500 }); // o Mercado Pago tenta de novo
  }
  return new Response("ok");
}
