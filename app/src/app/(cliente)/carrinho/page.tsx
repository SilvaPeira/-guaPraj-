import type { Metadata } from "next";
import { exigirCliente } from "@/lib/cliente";
import { Topo } from "@/components/ui";
import AbrirCarrinho from "./AbrirCarrinho";

export const metadata: Metadata = { title: "Carrinho" };

/** Item "Carrinho" do menu: abre o carrinho da loja escolhida, ou mostra que está vazio. */
export default async function Carrinho() {
  await exigirCliente();
  return (
    <>
      <Topo titulo="Carrinho" />
      <main className="conteudo">
        <AbrirCarrinho />
      </main>
    </>
  );
}
