import { enviarLembretesDaVespera } from "@/lib/avisos";
import { agoraLocal, somarDias } from "@/lib/tempo";
import { avisarMensalidadesVencendo } from "@/lib/mensalidade";
import { lembrarPassosParados } from "@/lib/lembretes-guia";

// Roda 1x por dia (vercel.json → crons): lembra os clientes das entregas de amanhã
// e avisa as lojas dos pedidos que ainda não confirmaram e dos passos parados no guia "Primeiros passos".
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || req.headers.get("authorization") !== `Bearer ${segredo}`) {
    return new Response("Não autorizado", { status: 401 });
  }
  const amanha = somarDias(agoraLocal().data, 1);
  const r = await enviarLembretesDaVespera(amanha);
  const mensalidades = await avisarMensalidadesVencendo();
  const guia = await lembrarPassosParados(agoraLocal().data);
  return Response.json({ ok: true, amanha, ...r, mensalidades, guia });
}
