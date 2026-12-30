"use client";

import { useActionState } from "react";
import Link from "next/link";
import { enviarSemLimpar } from "@/lib/formulario";
import { trocarCelular, type EstadoCelular } from "./actions";

export default function FormCelular({ atual, temSenha }: { atual: string; temSenha: boolean }) {
  const [estado, enviar, enviando] = useActionState<EstadoCelular, FormData>(trocarCelular, {});
  if (!temSenha) {
    return (
      <p className="aviso-info">
        Para trocar o celular, primeiro{" "}
        <Link href="/conta/senha" className="font-semibold underline">
          crie uma senha
        </Link>
        .
      </p>
    );
  }
  return (
    <form key={estado.ok ?? "celular"} onSubmit={enviarSemLimpar(enviar)} className="cartao pilha">
      <p>
        Celular atual: <b>{atual}</b>
      </p>
      <label className="campo">
        Novo celular
        <input className="entrada" name="novo" required inputMode="tel" autoComplete="off" placeholder="(94) 9 9999-9999" />
      </label>
      <label className="campo">
        Repita o novo celular
        <input className="entrada" name="novo2" required inputMode="tel" autoComplete="off" />
      </label>
      <label className="campo">
        Sua senha
        <input className="entrada" name="senha" type="password" autoComplete="current-password" required />
      </label>
      {estado.erro && <p role="alert" className="aviso-erro">{estado.erro}</p>}
      {estado.ok && <p role="status" className="aviso-ok">{estado.ok}</p>}
      <button className="botao" disabled={enviando}>
        {enviando ? "Salvando…" : "Trocar celular"}
      </button>
    </form>
  );
}
