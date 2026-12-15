"use client";

import { useActionState } from "react";
import { informarCnpj, type EstadoForm } from "./actions";
import { enviarSemLimpar } from "@/lib/formulario";

/** Loja cadastrada com o CPF do responsável (sem CNPJ): informa o CNPJ quando se formalizar. */
export default function FormCnpj({ cpfMascarado }: { cpfMascarado: string }) {
  const [estado, enviar, enviando] = useActionState<EstadoForm, FormData>(informarCnpj, {});
  return (
    <section className="cartao pilha">
      <h2 className="titulo-secao">Documento da loja</h2>
      <p className="text-sm text-tinta-suave">
        Sua loja está cadastrada sem CNPJ, com o CPF do responsável ({cpfMascarado}). Abrir um MEI é grátis e leva poucos minutos no gov.br, e com
        CNPJ você pode, por exemplo, tirar o alvará para vender bebida alcoólica.
      </p>
      {estado.ok ? (
        <p role="status" className="aviso-ok">{estado.ok}</p>
      ) : (
        <form onSubmit={enviarSemLimpar(enviar)} className="flex flex-wrap gap-2">
          <input className="entrada min-h-11 flex-1" name="cnpj" required inputMode="numeric" maxLength={20} placeholder="CNPJ: 00.000.000/0000-00" aria-label="CNPJ" />
          <button className="botao-peq" disabled={enviando}>
            {enviando ? "Salvando…" : "Informar CNPJ"}
          </button>
        </form>
      )}
      {estado.erro && <p role="alert" className="aviso-erro">{estado.erro}</p>}
    </section>
  );
}
