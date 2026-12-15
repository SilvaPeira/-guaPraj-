import { usuarioAtual } from "@/lib/sessao";
import { pedidosEmAndamento } from "@/lib/acompanhamento";

// Pedidos do cliente em andamento, para a barra de status do app (consultada de tempos em tempos).
export async function GET() {
  const u = await usuarioAtual();
  if (!u) return Response.json({ pedidos: [] }, { status: 401 });
  const pedidos = await pedidosEmAndamento(u.id);
  return Response.json({ pedidos }, { headers: { "Cache-Control": "no-store" } });
}
