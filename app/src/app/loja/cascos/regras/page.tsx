import type { Metadata } from "next";
import { exigirLoja } from "@/lib/loja";
import { Topo } from "@/components/ui";
import { FormRegras } from "../Formularios";

export const metadata: Metadata = { title: "Regras dos cascos" };

export default async function RegrasCascos() {
  const { loja } = await exigirLoja();
  return (
    <>
      <Topo largo titulo="Regras dos cascos" subtitulo={loja.nome} voltar="/loja/cascos" />
      <main className="conteudo largo">
        <p className="aviso-info text-sm">
          Quando o cliente não tem casco para trocar, ele pode comprar (preço do Casco no Catálogo) ou, se você ligar aqui, pegar emprestado (comodato)
          ou alugar. No primeiro pedido ele aceita um termo com estas regras. Comodato é empréstimo gratuito; com cobrança mensal é aluguel.
        </p>
        <section className="cartao">
          <FormRegras r={loja.regrasCasco ?? {}} />
        </section>
      </main>
    </>
  );
}
