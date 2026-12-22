import { and, count, eq, lte } from "drizzle-orm";
import NavLoja from "@/components/NavLoja";
import { getDb, schema } from "@/db";
import { usuarioAtual } from "@/lib/sessao";
import { lojaEmSuporte } from "@/lib/suporte";
import { agoraLocal, somarDias } from "@/lib/tempo";
import { sairDoSuporte } from "@/app/admin/suporte-actions";

export default async function LayoutLoja({ children }: LayoutProps<"/loja">) {
  const u = await usuarioAtual();
  const db = await getDb();
  let lojaId: string | null = null;
  let nomeSuporte: string | null = null;
  if (u?.papel === "loja") {
    const [l] = await db.select({ id: schema.lojas.id }).from(schema.lojas).where(eq(schema.lojas.donoId, u.id)).limit(1);
    lojaId = l?.id ?? null;
  } else if (u?.papel === "admin") {
    const id = await lojaEmSuporte(u);
    const [l] = id ? await db.select({ id: schema.lojas.id, nome: schema.lojas.nome }).from(schema.lojas).where(eq(schema.lojas.id, id)).limit(1) : [];
    lojaId = l?.id ?? null;
    nomeSuporte = l?.nome ?? null;
  }
  let aConfirmar = 0;
  if (lojaId) {
    const [r] = await db
      .select({ n: count() })
      .from(schema.pedidos)
      // Só o que pede ação agora: hoje, amanhã e atrasados (entregas do plano são geradas semanas antes).
      .where(and(eq(schema.pedidos.lojaId, lojaId), eq(schema.pedidos.status, "recebido"), lte(schema.pedidos.data, somarDias(agoraLocal().data, 1))));
    aConfirmar = r?.n ?? 0;
  }
  const comMenu = u?.papel === "loja" || !!nomeSuporte;
  return (
    <>
      {nomeSuporte && (
        <form action={sairDoSuporte} className="sticky top-0 z-50 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-terra px-3 py-2 text-sm font-semibold text-white print:hidden">
          <input type="hidden" name="lojaId" value={lojaId!} />
          <span>🛠 Modo suporte: você está no painel de “{nomeSuporte}”. Tudo o que fizer vale para a loja.</span>
          <button className="rounded-lg bg-white/20 px-3 py-1 underline-offset-2 hover:bg-white/30">Sair do modo suporte</button>
        </form>
      )}
      <div className={comMenu ? "com-menu" : undefined}>{children}</div>
      {comMenu && <NavLoja aConfirmar={aConfirmar} />}
    </>
  );
}
