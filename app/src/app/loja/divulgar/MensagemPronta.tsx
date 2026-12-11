"use client";

import { useState } from "react";
import { marcarDivulgou } from "../guia-actions";

/** Mensagem pronta para a loja copiar ou mandar no WhatsApp (marca o passo "Chame seus clientes" do guia). */
export default function MensagemPronta({ titulo, quando, texto }: { titulo: string; quando: string; texto: string }) {
  const [copiado, setCopiado] = useState(false);
  const marcar = () => void marcarDivulgou().catch(() => {});
  return (
    <article className="cartao pilha">
      <div>
        <b>{titulo}</b>
        <p className="text-sm text-tinta-suave">{quando}</p>
      </div>
      <p className="whitespace-pre-line rounded-xl bg-fundo p-3 text-sm">{texto}</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="botao-peq-sec"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(texto);
              setCopiado(true);
              setTimeout(() => setCopiado(false), 2000);
            } catch {
              /* sem permissão de área de transferência */
            }
            marcar();
          }}
        >
          {copiado ? "Copiado!" : "Copiar texto"}
        </button>
        <a className="botao-peq" href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noopener noreferrer" onClick={marcar}>
          Mandar no WhatsApp
        </a>
      </div>
    </article>
  );
}
