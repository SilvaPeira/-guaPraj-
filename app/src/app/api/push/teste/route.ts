import { usuarioAtual } from "@/lib/sessao";
import { chavePublicaPush, enviarPush } from "@/lib/notificar";

// "Enviar aviso de teste": manda uma notificação só para os aparelhos desta conta.
export async function POST() {
  const u = await usuarioAtual();
  if (!u) return Response.json({ erro: "Entre na sua conta." }, { status: 401 });
  if (!chavePublicaPush()) return Response.json({ erro: "As notificações não estão configuradas no servidor." }, { status: 503 });
  const enviados = await enviarPush(u.id, {
    titulo: "ÁguaPrajá",
    texto: "Aviso de teste: as notificações estão funcionando neste aparelho.",
    link: "/avisos",
    push: { tag: "teste" },
  });
  return Response.json({ enviados });
}
