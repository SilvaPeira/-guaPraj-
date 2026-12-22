"use client";

import { useState, useTransition } from "react";
import { BotoesEdicao, useEdicao } from "@/components/Edicao";
import { atualizarProduto } from "./actions";
import CampoRetornavel from "./CampoRetornavel";
import CampoFoto from "./CampoFoto";
import CamposVenda from "./CamposVenda";
import type { TipoEmbalagem } from "@/lib/embalagem";
import { enviarSemLimpar } from "@/lib/formulario";

type Props = {
  id: string;
  nome: string;
  marca: string | null;
  precoCentavos: number;
  estoque: number | null;
  precoLiquidoCentavos: number | null;
  podeRetornavel: boolean;
  /** Tipo do produto (muda os textos do retornável: no gás, "troca"). */
  categoriaTipo: string;
  /** Fardo/caixa atual (null = só unidade) e se este item pode ter (galão e casco não). */
  embalagem: { tipo: TipoEmbalagem; unidades: number; precoCentavos: number; precoLiquidoCentavos: number | null } | null;
  podeEmbalagem: boolean;
  fotoUrl: string | null;
  /** Categoria atual e as que dá para escolher (vazio = não muda: galão e casco). */
  categoriaId: string;
  categorias: { id: string; nome: string; tipo: string }[];
};

export default function ProdutoEditavel({ id, nome, marca, precoCentavos, estoque, precoLiquidoCentavos, podeRetornavel, categoriaTipo, embalagem, podeEmbalagem, fotoUrl, categoriaId, categorias }: Props) {
  const ed = useEdicao();
  const [salvando, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [confirmarExclusao, setConfirmarExclusao] = useState(false);

  function excluir() {
    const fd = new FormData();
    fd.set("id", id);
    fd.set("acao", "excluir");
    iniciar(async () => {
      const r = await atualizarProduto(fd);
      if (r.erro) setErro(r.erro);
      setConfirmarExclusao(false);
    });
  }

  return (
    <form
      key={ed.chave}
      onSubmit={enviarSemLimpar((fd) =>
        iniciar(async () => {
          const r = await atualizarProduto(fd);
          if (r.erro) setErro(r.erro);
          else {
            setErro(null);
            ed.concluir();
          }
        }),
      )}
      className="pilha"
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="acao" value="salvar" />
      {ed.editando && (
        <fieldset className="grid grid-cols-2 gap-2">
          <div className="col-span-2">
            <CampoFoto atualUrl={fotoUrl} />
          </div>
          <label className="campo col-span-2">
            Nome
            <input className="entrada min-h-11" name="nome" required maxLength={80} defaultValue={nome} />
          </label>
          {categorias.length > 0 && (
            <label className="campo col-span-2">
              Categoria
              <select className="entrada min-h-11" name="categoriaId" defaultValue={categoriaId}>
                {categorias.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </label>
          )}
        </fieldset>
      )}
      <fieldset disabled={!ed.editando} className="grid grid-cols-2 gap-2">
        <label className="campo col-span-2">
          Marca
          <input className="entrada min-h-11" name="marca" maxLength={60} defaultValue={marca ?? ""} placeholder="—" />
        </label>
        <label className="campo col-span-2">
          {categoriaTipo === "gas" ? "Preço do botijão completo (R$)" : "Preço da unidade (R$)"}
          <input className="entrada min-h-11" name="preco" inputMode="decimal" defaultValue={(precoCentavos / 100).toFixed(2).replace(".", ",")} />
        </label>
        {podeRetornavel && (
          <div className="col-span-2">
            <CampoRetornavel inicialCentavos={precoLiquidoCentavos} categoria={categoriaTipo} />
          </div>
        )}
        <div className="pilha col-span-2">
          <CamposVenda estoque={estoque} emb={embalagem} comEmbalagem={podeEmbalagem} podeRetornavel={podeRetornavel} />
        </div>
      </fieldset>
      {!ed.editando && <input type="hidden" name="nome" value={nome} />}
      {erro && (
        <p role="alert" className="aviso-erro text-sm">
          {erro}
        </p>
      )}
      <BotoesEdicao
        ed={{
          ...ed,
          cancelar: () => {
            setErro(null);
            setConfirmarExclusao(false);
            ed.cancelar();
          },
        }}
        salvando={salvando}
        pequeno
      />
      {ed.editando &&
        (confirmarExclusao ? (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-terra-claro p-3 text-sm">
            <span className="flex-1">
              Excluir <b>{nome}</b> do catálogo? Pedidos antigos continuam com o registro.
            </span>
            <button type="button" className="botao-peq" onClick={excluir} disabled={salvando}>
              {salvando ? "Excluindo…" : "Sim, excluir"}
            </button>
            <button type="button" className="botao-peq-sec" onClick={() => setConfirmarExclusao(false)}>
              Não
            </button>
          </div>
        ) : (
          <button type="button" className="self-start text-sm font-semibold text-terra-esc underline" onClick={() => setConfirmarExclusao(true)}>
            Excluir produto
          </button>
        ))}
    </form>
  );
}
