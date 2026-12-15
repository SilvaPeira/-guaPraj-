"use client";

import { useState } from "react";
import { adicionarAoCarrinho, lerCarrinho, type LojaCarrinho, type ProdutoCarrinho } from "@/lib/carrinho";

/**
 * "Adicionar ao carrinho". Soma 1 do produto; se o carrinho é de outra loja,
 * pergunta antes de começar um novo (um pedido é sempre de uma loja só).
 */
export default function BotaoCarrinho({ loja, produto, largo = false }: { loja: LojaCarrinho; produto: ProdutoCarrinho; largo?: boolean }) {
  const [estado, setEstado] = useState<"livre" | "ok" | "pergunta">("livre");

  function adicionar(trocar = false) {
    const r = adicionarAoCarrinho(loja, produto, trocar);
    if (r === "outra_loja") return setEstado("pergunta");
    setEstado("ok");
    setTimeout(() => setEstado("livre"), 1500);
  }

  if (estado === "pergunta") {
    const outra = lerCarrinho()?.lojaNome ?? "outra loja";
    return (
      <div className="flex flex-col gap-1.5 rounded-xl bg-terra-claro p-2 text-xs" role="alert">
        <span>
          Seu carrinho tem itens de <b>{outra}</b>. Um pedido é de uma loja só. Começar um carrinho novo com {loja.lojaNome}?
        </span>
        <span className="flex gap-1.5">
          <button type="button" className="botao-peq min-h-9 flex-1 px-2" onClick={() => adicionar(true)}>
            Sim, trocar
          </button>
          <button type="button" className="botao-peq-sec min-h-9 flex-1 px-2" onClick={() => setEstado("livre")}>
            Não
          </button>
        </span>
      </div>
    );
  }

  if (largo) {
    return (
      <button type="button" className="botao-peq w-full" onClick={() => adicionar()} aria-label={`Adicionar ${produto.nome} ao carrinho`}>
        {estado === "ok" ? "✓ No carrinho" : "+ Carrinho"}
      </button>
    );
  }
  return (
    <button
      type="button"
      className="flex size-10 flex-none items-center justify-center rounded-full bg-verde text-xl font-bold text-white"
      onClick={() => adicionar()}
      aria-label={`Adicionar ${produto.nome} ao carrinho`}
    >
      {estado === "ok" ? "✓" : "+"}
    </button>
  );
}
