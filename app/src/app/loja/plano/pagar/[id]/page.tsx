import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { schema } from "@/db";
import { exigirLoja } from "@/lib/loja";
import { modoPagamento } from "@/lib/mercadopago";
import { confirmarMensalidade } from "@/lib/mensalidade";
import { formatarReais } from "@/lib/validacao";
import { Topo } from "@/components/ui";

// Só em teste (sem credenciais do Mercado Pago): imita a tela de pagamento da mensalidade.
export const metadata: Metadata = { title: "Pagamento de teste" };

async function mensalidadeDaLoja(id: string) {
  if (modoPagamento() !== "simulado" || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { loja, db } = await exigirLoja();
  const [m] = await db
    .select()
    .from(schema.mensalidades)
    .where(and(eq(schema.mensalidades.id, id), eq(schema.mensalidades.lojaId, loja.id)))
    .limit(1);
  if (!m) notFound();
  return { m, db };
}

async function responder(form: FormData) {
  "use server";
  const { m, db } = await mensalidadeDaLoja(String(form.get("id")));
  const r = String(form.get("resultado"));
  if (r === "pix" || r === "cartao") await confirmarMensalidade(m.id, `sim-${Date.now()}`, r);
  else if (m.status === "pendente") await db.update(schema.mensalidades).set({ status: "falhou" }).where(eq(schema.mensalidades.id, m.id));
  redirect("/loja/plano?pagamento=retorno");
}

export default async function PagarMensalidadeTeste({ params }: PageProps<"/loja/plano/pagar/[id]">) {
  const { id } = await params;
  const { m } = await mensalidadeDaLoja(id);
  if (m.status === "pago") redirect("/loja/plano");
  return (
    <>
      <Topo largo titulo="Pagamento de teste" subtitulo="Mensalidade do ÁguaPrajá" voltar="/loja/plano" />
      <main className="conteudo largo">
        <p className="aviso-info text-sm">Modo de teste: em produção, aqui abre o checkout do Mercado Pago com Pix e cartão.</p>
        <section className="cartao-elevado pilha text-center">
          <span className="text-sm text-tinta-suave">Valor</span>
          <b className="font-titulo text-[32px]">{formatarReais(m.valorCentavos)}</b>
        </section>
        <form action={responder} className="pilha">
          <input type="hidden" name="id" value={m.id} />
          <button className="botao" name="resultado" value="pix">
            Simular Pix aprovado
          </button>
          <button className="botao-sec" name="resultado" value="cartao">
            Simular cartão aprovado
          </button>
          <button className="botao-peq-perigo" name="resultado" value="recusado">
            Simular pagamento recusado
          </button>
        </form>
      </main>
    </>
  );
}
