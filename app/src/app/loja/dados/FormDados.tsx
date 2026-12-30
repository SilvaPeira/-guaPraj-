"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import CamposEndereco, { type CidadeEndereco, type EnderecoInicial } from "@/components/CamposEndereco";
import { BotoesEdicao, useEdicao } from "@/components/Edicao";
import { enviarSemLimpar } from "@/lib/formulario";
import { salvarDadosLoja, type EstadoForm } from "./actions";

type Props = {
  nome: string;
  responsavel: string;
  telefone: string;
  marcasAgua: string;
  /** null = loja sem CNPJ (o CNPJ é informado em Ajustes). */
  cnpj: string | null;
  endereco: EnderecoInicial;
  cidades: CidadeEndereco[];
};

/** Dados cadastrais da loja: bloqueados até tocar em "Editar". */
export default function FormDados(p: Props) {
  const [estado, enviar, enviando] = useActionState<EstadoForm, FormData>(salvarDadosLoja, {});
  const ed = useEdicao(estado);
  // Ao cancelar, um formulário novo desfaz também o mapa e o endereço.
  const [versao, setVersao] = useState(0);
  const edicao = {
    ...ed,
    cancelar: () => {
      ed.cancelar();
      setVersao((v) => v + 1);
    },
  };
  return (
    <form key={versao} onSubmit={enviarSemLimpar(enviar)} className="pilha">
      {!ed.editando && <BotoesEdicao ed={edicao} textoEditar="Editar dados da loja" />}
      {estado.ok && !ed.editando && <p role="status" className="aviso-ok">{estado.ok}</p>}
      <fieldset disabled={!ed.editando} className="pilha">
        <section className="cartao pilha">
          <h2 className="titulo-secao">Cadastro</h2>
          <label className="campo">
            Nome da loja
            <input className="entrada" name="nome" required maxLength={80} defaultValue={p.nome} />
          </label>
          <label className="campo">
            Nome do responsável
            <input className="entrada" name="responsavel" required maxLength={100} autoComplete="name" defaultValue={p.responsavel} />
          </label>
          <label className="campo">
            WhatsApp da loja
            <input className="entrada" name="telefone" required inputMode="tel" defaultValue={p.telefone} />
            <span className="text-xs font-normal text-tinta-suave">É o número que o cliente vê e onde a loja recebe os avisos.</span>
          </label>
          {p.cnpj !== null ? (
            <label className="campo">
              CNPJ
              <input className="entrada" name="cnpj" required inputMode="numeric" maxLength={20} defaultValue={p.cnpj} />
            </label>
          ) : (
            <p className="text-sm text-tinta-suave">
              Loja cadastrada com CPF. Já tem CNPJ?{" "}
              <Link href="/loja/ajustes" className="font-semibold text-verde underline">
                Informe em Ajustes
              </Link>
              .
            </p>
          )}
          <label className="campo">
            Marcas de água que vende
            <input className="entrada" name="marcasAgua" maxLength={120} defaultValue={p.marcasAgua} placeholder="Ex.: Cristal, Fonte Viva" />
          </label>
        </section>
        <section className="cartao pilha relative">
          <h2 className="titulo-secao">Endereço da loja</h2>
          <CamposEndereco inicial={p.endereco} comReferencia={false} cidades={p.cidades} />
          {/* Com os dados bloqueados, o mapa não pode ser arrastado. */}
          {!ed.editando && <div className="absolute inset-0 z-[1100] cursor-default" aria-hidden="true" />}
        </section>
      </fieldset>
      {estado.erro && ed.editando && <p role="alert" className="aviso-erro">{estado.erro}</p>}
      {ed.editando && <BotoesEdicao ed={edicao} salvando={enviando} textoSalvar="Salvar dados" />}
    </form>
  );
}
