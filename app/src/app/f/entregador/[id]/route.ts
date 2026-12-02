import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";

// Foto do entregador (data URL JPEG) como imagem. O endereço usa o id (aleatório) do cadastro na equipe
// e é mostrado para a loja e para o cliente da entrega ("Seu entregador").
export async function GET(_: Request, ctx: RouteContext<"/f/entregador/[id]">) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Inválido", { status: 404 });
  const db = await getDb();
  const [e] = await db.select({ foto: schema.entregadores.foto }).from(schema.entregadores).where(eq(schema.entregadores.id, id)).limit(1);
  const m = e?.foto?.match(/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/);
  if (!m) return new Response("Sem foto", { status: 404 });
  return new Response(Buffer.from(m[2], "base64"), {
    headers: { "Content-Type": m[1], "Cache-Control": "private, max-age=86400" },
  });
}
