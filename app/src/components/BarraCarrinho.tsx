"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { assinarCarrinho, lerCarrinho, resumoCarrinho } from "@/lib/carrinho";

const brl = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Barra fixa "Ver carrinho" (acima do menu no celular). Some na tela do pedido. */
export default function BarraCarrinho() {
  const c = useSyncExternalStore(assinarCarrinho, lerCarrinho, () => null);
  const caminho = usePathname();
  const { n, total } = resumoCarrinho(c);
  if (!c || n === 0 || caminho.startsWith("/pedir") || caminho.startsWith("/pedidos") || caminho.startsWith("/carrinho")) return null;
  return (
    <>
      {/* Espaço para a barra não cobrir o fim da página. */}
      <div className="h-16" aria-hidden="true" />
      <div className="fixed inset-x-0 bottom-[78px] z-20 px-3 lg:bottom-4 lg:left-60">
        <Link
          href={c.link}
          className="mx-auto flex max-w-xl items-center justify-between gap-3 rounded-2xl bg-verde px-4 py-3 text-white shadow-[0_8px_24px_rgba(0,0,0,.18)]"
        >
          <span className="flex items-center gap-2">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 4h2l2.4 11h11.2L21 7H6.2M9 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM18 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z" />
            </svg>
            <span className="text-sm">
              <b>
                {n} {n === 1 ? "item" : "itens"}
              </b>{" "}
              · {c.lojaNome}
            </span>
          </span>
          <span className="text-sm font-bold">Ver carrinho · {brl(total)} ›</span>
        </Link>
      </div>
    </>
  );
}
