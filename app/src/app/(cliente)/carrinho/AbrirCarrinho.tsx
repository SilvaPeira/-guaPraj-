"use client";

import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { assinarCarrinho, lerCarrinho, resumoCarrinho } from "@/lib/carrinho";

/** O carrinho fica no aparelho: com itens, vai para o carrinho da loja; vazio, convida a escolher. */
export default function AbrirCarrinho() {
  const c = useSyncExternalStore(assinarCarrinho, lerCarrinho, () => undefined);
  const router = useRouter();
  const temItens = !!c && resumoCarrinho(c).n > 0;
  useEffect(() => {
    if (c && temItens) router.replace(c.link);
  }, [c, temItens, router]);

  if (c === undefined || temItens) return <p className="cartao text-center text-tinta-suave">Abrindo o carrinho…</p>;
  return (
    <div className="cartao pilha items-center py-8 text-center">
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="text-tinta-suave" aria-hidden="true">
        <path d="M3 4h2l2.4 11h11.2L21 7H6.2M9 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM18 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z" />
      </svg>
      <b>Seu carrinho está vazio</b>
      <p className="text-sm text-tinta-suave">Escolha os produtos no catálogo e toque em “Adicionar”.</p>
      <Link href="/catalogo" className="botao">
        Ver o catálogo
      </Link>
    </div>
  );
}
