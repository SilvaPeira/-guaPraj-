"use client";

import { useActionState } from "react";
import { enviarSemLimpar } from "@/lib/formulario";
import { alterarSenha, type EstadoSenha } from "./actions";

export default function FormSenha({ temSenha }: { temSenha: boolean }) {
  const [estado, enviar, enviando] = useActionState<EstadoSenha, FormData>(alterarSenha, {});
  return (
    <form onSubmit={enviarSemLimpar(enviar)} key={estado.ok ?? "senha"} className="cartao pilha">
      {temSenha && (
        <label className="campo">
          Senha atual
          <input className="entrada" name="atual" type="password" autoComplete="current-password" required />
        </label>
      )}
      <label className="campo">
        Nova senha (mínimo 6)
        <input className="entrada" name="nova" type="password" autoComplete="new-password" required minLength={6} />
      </label>
      <label className="campo">
        Repita a nova senha
        <input className="entrada" name="nova2" type="password" autoComplete="new-password" required minLength={6} />
      </label>
      {estado.erro && <p role="alert" className="aviso-erro">{estado.erro}</p>}
      {estado.ok && <p role="status" className="aviso-ok">{estado.ok}</p>}
      <button className="botao" disabled={enviando}>
        Alterar senha
      </button>
    </form>
  );
}
