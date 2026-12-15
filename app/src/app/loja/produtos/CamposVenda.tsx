"use client";

import { useId, useState } from "react";
import { TIPOS_EMBALAGEM, type TipoEmbalagem } from "@/lib/embalagem";

const reais = (c: number) => (c / 100).toFixed(2).replace(".", ",");

type Emb = { tipo: TipoEmbalagem; unidades: number; precoCentavos: number; precoLiquidoCentavos?: number | null };

/**
 * Estoque + "Também vendo em fardo/caixa".
 * O estoque é guardado em unidades; com fardo/caixa, a loja pode digitar em fardos/caixas
 * (o servidor multiplica pelas unidades de cada um).
 */
export default function CamposVenda({
  estoque = null,
  emb = null,
  comEmbalagem = true,
  podeRetornavel = false,
}: {
  estoque?: number | null;
  emb?: Emb | null;
  comEmbalagem?: boolean;
  /** Produto que pode ser retornável: o fardo/caixa também pode ter o preço entregando os cascos. */
  podeRetornavel?: boolean;
}) {
  const idQtd = useId();
  const [ligado, setLigado] = useState(!!emb);
  const [tipo, setTipo] = useState<TipoEmbalagem>(emb?.tipo ?? "fardo");
  const [unidades, setUnidades] = useState(emb ? String(emb.unidades) : "");
  const [qtd, setQtd] = useState(estoque === null ? "" : String(estoque));
  const [em, setEm] = useState<"unidade" | "embalagem">("unidade");

  const nUn = Number(unidades);
  const embOk = ligado && Number.isInteger(nUn) && nUn >= 2;
  const nome = tipo === "caixa" ? "caixa" : "fardo";
  const nQtd = Number(qtd);
  const qtdOk = qtd.trim() !== "" && Number.isInteger(nQtd) && nQtd >= 0;
  const contaEmEmb = embOk && em === "embalagem";

  // Resumo do estoque nas duas medidas: "= 48 unidades" / "= 4 fardos".
  let resumo = "";
  if (qtdOk && embOk) {
    const totalUn = contaEmEmb ? nQtd * nUn : nQtd;
    const inteiros = Math.floor(totalUn / nUn);
    const sobra = totalUn % nUn;
    resumo = contaEmEmb
      ? `= ${totalUn} unidades`
      : `= ${inteiros} ${nome}(s)${sobra ? ` e ${sobra} un.` : ""}`;
  }

  return (
    <>
      <div className="campo">
        <label htmlFor={idQtd}>Quantidade em estoque</label>
        <div className="flex gap-2">
          <input
            id={idQtd}
            className="entrada min-h-11 min-w-0 flex-1"
            name="estoque"
            inputMode="numeric"
            value={qtd}
            onChange={(e) => setQtd(e.target.value)}
            placeholder="vazio = não controla"
          />
          {embOk && (
            <select className="entrada min-h-11 w-auto" name="estoqueEm" value={em} onChange={(e) => setEm(e.target.value as "unidade" | "embalagem")} aria-label="Contar o estoque em">
              <option value="unidade">unidades</option>
              <option value="embalagem">{nome}s</option>
            </select>
          )}
        </div>
        {resumo && <span className="text-xs font-normal text-tinta-suave">{resumo}</span>}
      </div>

      {comEmbalagem && (
        <div className="pilha rounded-xl bg-fundo p-3">
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="vendeEmbalagem" checked={ligado} onChange={(e) => setLigado(e.target.checked)} className="mt-0.5 h-5 w-5 accent-verde" />
            <span>
              <b className="block">Também vendo em fardo ou caixa</b>
              <span className="text-tinta-suave">O cliente escolhe entre unidade e {nome} no pedido. O estoque é um só.</span>
            </span>
          </label>
          {ligado && (
            <>
              <div className="flex gap-2" role="radiogroup" aria-label="Tipo de embalagem">
                {TIPOS_EMBALAGEM.map(([v, rot]) => (
                  <label key={v} className="chip">
                    <input type="radio" name="embalagemTipo" value={v} checked={tipo === v} onChange={() => setTipo(v)} className="sr-only" />
                    {rot}
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="campo">
                  Unidades no {nome}
                  <input className="entrada min-h-11" name="embalagemUnidades" inputMode="numeric" required value={unidades} onChange={(e) => setUnidades(e.target.value)} placeholder="Ex.: 12" />
                </label>
                <label className="campo">
                  Preço do {nome} (R$)
                  <input className="entrada min-h-11" name="embalagemPreco" inputMode="decimal" required defaultValue={emb ? reais(emb.precoCentavos) : ""} placeholder="Ex.: 45,00" />
                </label>
              </div>
              {podeRetornavel && (
                <label className="campo">
                  Preço do {nome} retornável (R$)
                  <input
                    className="entrada min-h-11"
                    name="embalagemPrecoLiquido"
                    inputMode="decimal"
                    defaultValue={emb?.precoLiquidoCentavos ? reais(emb.precoLiquidoCentavos) : ""}
                    placeholder="Opcional. Ex.: 36,00"
                  />
                  <span className="text-xs font-normal text-tinta-suave">
                    O cliente entrega {embOk ? `os ${nUn}` : "os"} cascos vazios e paga este preço. Vale só com o produto marcado como Retornável. Vazio = {nome} só no preço normal.
                  </span>
                </label>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}
