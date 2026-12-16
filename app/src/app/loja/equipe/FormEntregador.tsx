"use client";

import { useActionState } from "react";
import { adicionarEntregador, editarEntregador, type EstadoOperacao } from "../operacao-actions";
import { enviarSemLimpar } from "@/lib/formulario";
import { BotoesEdicao, useEdicao } from "@/components/Edicao";
import CampoFoto from "../produtos/CampoFoto";

const formatarCpf = (v: string) =>
  v
    .replace(/\D/g, "")
    .slice(0, 11)
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/(\d{3})\.(\d{3})\.(\d{3})(\d)/, "$1.$2.$3-$4");

/** Campos comuns: foto, nome, CPF e senha (obrigatória no cadastro; no editar, só para redefinir). */
function Campos({ fotoUrl, nome, cpf, senhaObrigatoria }: { fotoUrl?: string | null; nome?: string; cpf?: string; senhaObrigatoria: boolean }) {
  return (
    <>
      <CampoFoto atualUrl={fotoUrl ?? null} alt="Foto do entregador" dica="Foto do rosto, de frente. O cliente vê quem vai entregar." podeRemover={false} />
      <label className="campo">
        Nome
        <input className="entrada" name="nome" required maxLength={60} defaultValue={nome} />
      </label>
      <label className="campo">
        CPF
        <input
          className="entrada"
          name="cpf"
          inputMode="numeric"
          required
          placeholder="123.456.789-09"
          defaultValue={cpf ? formatarCpf(cpf) : undefined}
          onChange={(e) => (e.currentTarget.value = formatarCpf(e.currentTarget.value))}
        />
      </label>
      <label className="campo">
        {senhaObrigatoria ? "Senha de acesso" : "Nova senha (deixe em branco para não mudar)"}
        <input className="entrada" name="senha" type="password" autoComplete="new-password" required={senhaObrigatoria} minLength={6} />
      </label>
      <label className="campo">
        Repita a senha
        <input className="entrada" name="senha2" type="password" autoComplete="new-password" required={senhaObrigatoria} minLength={6} />
      </label>
    </>
  );
}

export default function FormEntregador() {
  const [estado, enviar, enviando] = useActionState<EstadoOperacao, FormData>(adicionarEntregador, {});
  return (
    <form onSubmit={enviarSemLimpar(enviar)} key={estado.ok ?? "novo"} className="cartao pilha">
      <h2 className="titulo-secao">Cadastrar entregador</h2>
      <Campos senhaObrigatoria />
      <label className="campo">
        Celular (WhatsApp)
        <input className="entrada" name="telefone" inputMode="tel" required placeholder="(94) 9 9999-9999" />
      </label>
      <p className="text-xs text-tinta-suave">
        Ele entra no app com esse celular e a senha que você criar. O CPF fica só com a sua loja; o cliente vê apenas a foto e o nome.
      </p>
      {estado.erro && <p role="alert" className="aviso-erro">{estado.erro}</p>}
      {estado.ok && <p role="status" className="aviso-ok">{estado.ok}</p>}
      <button className="botao" disabled={enviando}>
        Cadastrar
      </button>
    </form>
  );
}

export function EditarEntregador({ id, nome, cpf, fotoUrl, temSenha }: { id: string; nome: string; cpf: string | null; fotoUrl: string | null; temSenha: boolean }) {
  const [estado, enviar, enviando] = useActionState<EstadoOperacao, FormData>(editarEntregador, {});
  // Abre editando (o "Editar" é abrir esta parte); depois de salvar bloqueia até tocar em "Editar".
  const ed = useEdicao(estado, true);
  return (
    <form key={ed.chave} onSubmit={enviarSemLimpar(enviar)} className="pilha border-t border-borda pt-3">
      <input type="hidden" name="id" value={id} />
      <fieldset disabled={!ed.editando} className="pilha">
        <Campos fotoUrl={fotoUrl} nome={nome} cpf={cpf ?? undefined} senhaObrigatoria={!temSenha} />
      </fieldset>
      {estado.erro && <p role="alert" className="aviso-erro">{estado.erro}</p>}
      {estado.ok && <p role="status" className="aviso-ok">{estado.ok}</p>}
      <BotoesEdicao ed={ed} salvando={enviando} pequeno />
    </form>
  );
}
