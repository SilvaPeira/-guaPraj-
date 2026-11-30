"use client";

import { useActionState } from "react";
import { registrarMensalidade, type EstadoMensalidade } from "../actions";

/** Admin: "Recebi a mensalidade" com confirmação na tela (antes o clique não dava retorno nenhum). */
export default function BotaoMensalidade({ lojaId, valor }: { lojaId: string; valor: string }) {
  const [estado, enviar, enviando] = useActionState<EstadoMensalidade, FormData>(registrarMensalidade, {});
  return (
    <form action={enviar} className="pilha">
      <input type="hidden" name="lojaId" value={lojaId} />
      <button className="botao-peq w-full" disabled={enviando}>
        {enviando ? "Registrando…" : `Recebi a mensalidade de ${valor} (+1 mês)`}
      </button>
      {estado.erro && (
        <p role="alert" className="aviso-erro text-sm">
          {estado.erro}
        </p>
      )}
      {estado.ok && !enviando && (
        <p role="status" className="aviso-ok text-sm">
          {estado.ok}
        </p>
      )}
    </form>
  );
}
