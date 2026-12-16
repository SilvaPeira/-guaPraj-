"use client";

import { useActionState } from "react";
import { enviarSemLimpar } from "@/lib/formulario";
import { BotoesEdicao, useEdicao } from "@/components/Edicao";
import { responder, type EstadoResposta } from "./actions";

/** Resposta da loja: já respondida fica bloqueada até tocar em "Editar resposta". */
export default function Resposta({ pedidoId, resposta, cliente }: { pedidoId: string; resposta: string | null; cliente: string }) {
  const [estado, enviar, enviando] = useActionState<EstadoResposta, FormData>(responder, {});
  const ed = useEdicao(estado, !resposta);
  return (
    <form key={ed.chave} onSubmit={enviarSemLimpar(enviar)} className="pilha">
      <input type="hidden" name="pedidoId" value={pedidoId} />
      <label className="campo">
        {resposta ? "Sua resposta" : `Responder a ${cliente}`}
        <textarea
          className="entrada min-h-20 py-2 disabled:bg-fundo"
          name="resposta"
          maxLength={300}
          defaultValue={resposta ?? ""}
          disabled={!ed.editando}
          placeholder="Ex.: Obrigado! Vamos melhorar o horário da entrega."
        />
      </label>
      <BotoesEdicao ed={ed} salvando={enviando} textoSalvar={resposta ? "Salvar resposta" : "Responder"} textoEditar="Editar resposta" pequeno />
      {estado.erro && (
        <p role="alert" className="aviso-erro text-sm">
          {estado.erro}
        </p>
      )}
      {estado.ok && (
        <p role="status" className="aviso-ok text-sm">
          {estado.ok}
        </p>
      )}
    </form>
  );
}
