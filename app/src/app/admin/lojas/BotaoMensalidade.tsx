"use client";

import { useActionState } from "react";
import { registrarMensalidade, type EstadoMensalidade } from "../actions";

/** Admin: "Recebi a mensalidade" com confirmação na tela (antes o clique não dava retorno nenhum). */
export default function BotaoMensalidade({ lojaId, valor, adicionais = [], detalhe }: { lojaId: string; valor: string; adicionais?: string[]; detalhe?: string }) {
  const [estado, enviar, enviando] = useActionState<EstadoMensalidade, FormData>(registrarMensalidade, {});
  return (
    <form action={enviar} className="pilha">
      <input type="hidden" name="lojaId" value={lojaId} />
      <input type="hidden" name="adicionais" value={adicionais.join(",")} />
      {detalhe && <p className="text-sm text-tinta-suave">{detalhe}</p>}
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
