"use client";

import { useEffect, useRef, useState } from "react";
import FotoProduto from "@/components/FotoProduto";
import { adicionarAoCarrinho, lerCarrinho, type LojaCarrinho } from "@/lib/carrinho";
import { rotuloEmbalagem, type DadosEmbalagem } from "@/lib/embalagem";

/** Produto como a janela "Adicionar" precisa: preços e opções de venda. */
export type ProdutoFolha = {
  id: string;
  nome: string;
  marca: string | null;
  categoria: string;
  fotoUrl: string | null;
  precoCentavos: number;
  /** Retornável: preço só do líquido, entregando o casco vazio. */
  precoLiquidoCentavos: number | null;
  embalagem: DadosEmbalagem | null;
  /** Estoque em unidades (null = a loja não controla). */
  estoque: number | null;
  alcoolico: boolean;
  galao?: boolean;
};

const brl = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/**
 * Botão "Adicionar": abre a janela do produto (como nos apps de entrega), onde o cliente escolhe
 * unidade ou fardo/caixa, normal ou retornável, e a quantidade, antes de pôr no carrinho.
 */
export default function BotaoCarrinho({ loja, produto: p, largo = false }: { loja: LojaCarrinho; produto: ProdutoFolha; largo?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [emb, setEmb] = useState(false);
  const [ret, setRet] = useState(false);
  const [qtd, setQtd] = useState(1);
  const [outraLoja, setOutraLoja] = useState<string | null>(null);
  const [adicionado, setAdicionado] = useState(false);
  // A janela só existe enquanto está aberta (fechada, não fica escondida na página).
  const [aberto, setAberto] = useState(false);
  useEffect(() => {
    if (aberto && ref.current && !ref.current.open) ref.current.showModal();
  }, [aberto]);

  // Unidades deste produto que já estão no carrinho (o estoque é um só para unidade e fardo).
  const [noCarrinho, setNoCarrinho] = useState(0);

  const usaEmb = emb && !!p.embalagem;
  /** Preços na opção atual (unidade ou fardo): normal e retornável (null = sem retornável). */
  const normal = usaEmb ? p.embalagem!.precoCentavos : p.precoCentavos;
  const retornavel = usaEmb ? p.embalagem!.precoLiquidoCentavos : p.precoLiquidoCentavos;
  const usaRet = ret && retornavel !== null;
  const preco = usaRet ? retornavel! : normal;
  const unidades = usaEmb ? p.embalagem!.unidades : 1;
  const livre = p.estoque === null ? null : Math.max(0, p.estoque - noCarrinho);
  const max = livre === null ? (usaEmb ? 20 : 50) : Math.floor(livre / unidades);

  function abrir() {
    setEmb(false);
    setRet(false);
    setQtd(1);
    setOutraLoja(null);
    const c = lerCarrinho();
    setNoCarrinho(
      c?.lojaId === loja.lojaId
        ? Object.values(c.itens)
            .filter((i) => i.id === p.id)
            .reduce((t, i) => t + i.qtd * (i.emb && p.embalagem ? p.embalagem.unidades : 1), 0)
        : 0,
    );
    setAberto(true);
  }
  function fechar() {
    ref.current?.close();
  }
  function adicionar(trocar = false) {
    const r = adicionarAoCarrinho(loja, { id: p.id, nome: p.nome, galao: p.galao, qtd, emb: usaEmb, ret: usaRet, precoCentavos: preco }, trocar);
    if (r === "outra_loja") return setOutraLoja(lerCarrinho()?.lojaNome ?? "outra loja");
    fechar();
    setAdicionado(true);
    setTimeout(() => setAdicionado(false), 1500);
  }

  return (
    <>
      {largo ? (
        <button type="button" className="botao-peq w-full" onClick={abrir} aria-label={`Adicionar ${p.nome}`}>
          {adicionado ? "✓ No carrinho" : "Adicionar"}
        </button>
      ) : (
        <button type="button" className="flex size-10 flex-none items-center justify-center rounded-full bg-verde text-xl font-bold text-white" onClick={abrir} aria-label={`Adicionar ${p.nome}`}>
          {adicionado ? "✓" : "+"}
        </button>
      )}

      {aberto && (
      <dialog
        ref={ref}
        onClose={() => setAberto(false)}
        aria-label={p.nome}
        className="m-0 mt-auto w-full max-w-none rounded-t-3xl bg-white p-0 backdrop:bg-black/40 sm:m-auto sm:max-w-md sm:rounded-3xl"
        onClick={(e) => e.target === ref.current && fechar()}
      >
        <div className="pilha max-h-[85vh] overflow-y-auto p-4">
          <div className="flex items-start gap-3">
            <FotoProduto url={p.fotoUrl} categoria={p.categoria} nome={p.nome} />
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-bold leading-tight">{p.nome}</h2>
              {p.marca && <p className="text-sm text-tinta-suave">{p.marca}</p>}
              {p.alcoolico && <span className="selo selo-acai mt-1">18+</span>}
            </div>
            <button type="button" onClick={fechar} aria-label="Fechar" className="flex size-10 flex-none items-center justify-center rounded-full border border-borda text-xl">
              ×
            </button>
          </div>

          {p.embalagem && (
            <fieldset className="pilha gap-2">
              <legend className="mb-2 text-sm font-semibold">Como quer comprar?</legend>
              <div className="grid grid-cols-2 gap-2">
                <label className="escolha flex-col items-start p-2.5 text-sm">
                  <input type="radio" name={`emb-${p.id}`} checked={!emb} onChange={() => setEmb(false)} className="sr-only" />
                  <b>Unidade · {brl(p.precoCentavos)}</b>
                  <span className="text-xs text-tinta-suave">1 unidade</span>
                </label>
                <label className="escolha flex-col items-start p-2.5 text-sm">
                  <input
                    type="radio"
                    name={`emb-${p.id}`}
                    checked={emb}
                    onChange={() => {
                      setEmb(true);
                      setQtd((q) => Math.max(1, Math.min(q, livre === null ? 20 : Math.floor(livre / p.embalagem!.unidades))));
                    }}
                    className="sr-only"
                  />
                  <b>
                    {rotuloEmbalagem(p.embalagem.tipo)} · {brl(p.embalagem.precoCentavos)}
                  </b>
                  <span className="text-xs text-tinta-suave">
                    {p.embalagem.unidades} un. · {brl(Math.round(p.embalagem.precoCentavos / p.embalagem.unidades))} cada
                  </span>
                </label>
              </div>
            </fieldset>
          )}

          {retornavel !== null && (
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Tem {usaEmb ? `os ${unidades} cascos vazios` : "o casco vazio"} para trocar?</legend>
              <div className="grid grid-cols-2 gap-2">
                <label className="escolha flex-col items-start p-2.5 text-sm">
                  <input type="radio" name={`ret-${p.id}`} checked={!ret} onChange={() => setRet(false)} className="sr-only" />
                  <b>Normal · {brl(normal)}</b>
                  <span className="text-xs text-tinta-suave">{usaEmb ? "com os cascos" : "com o casco"}</span>
                </label>
                <label className="escolha flex-col items-start p-2.5 text-sm">
                  <input type="radio" name={`ret-${p.id}`} checked={ret} onChange={() => setRet(true)} className="sr-only" />
                  <b>Retornável · {brl(retornavel)}</b>
                  <span className="text-xs text-tinta-suave">{usaEmb ? `entrego ${unidades} cascos vazios` : "entrego o casco vazio"}</span>
                </label>
              </div>
            </fieldset>
          )}

          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">Quantidade{usaEmb ? ` de ${rotuloEmbalagem(p.embalagem!.tipo).toLowerCase()}s` : ""}</span>
            <div className="flex items-center gap-2">
              <button type="button" className="flex h-10 w-10 items-center justify-center rounded-full border border-borda2 bg-white text-lg font-bold text-verde disabled:opacity-40" aria-label="Menos" disabled={qtd <= 1} onClick={() => setQtd(qtd - 1)}>
                −
              </button>
              <span className="w-8 text-center font-titulo text-lg font-bold tabular-nums" aria-live="polite">
                {qtd}
              </span>
              <button type="button" className="flex h-10 w-10 items-center justify-center rounded-full border border-verde bg-verde text-lg font-bold text-white disabled:opacity-40" aria-label="Mais" disabled={qtd >= max} onClick={() => setQtd(qtd + 1)}>
                +
              </button>
            </div>
          </div>
          {max <= 0 && <p className="aviso-info text-sm">{noCarrinho > 0 ? "O que tem em estoque já está no seu carrinho." : "Sem estoque nesta opção agora."}</p>}

          {outraLoja ? (
            <div className="pilha rounded-xl bg-terra-claro p-3 text-sm" role="alert">
              <span>
                Seu carrinho tem itens de <b>{outraLoja}</b>. Um pedido é de uma loja só. Começar um carrinho novo com {loja.lojaNome}?
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="botao-peq" onClick={() => adicionar(true)}>
                  Sim, trocar
                </button>
                <button type="button" className="botao-peq-sec" onClick={fechar}>
                  Não
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="botao" disabled={max <= 0} onClick={() => adicionar()}>
              Adicionar ao carrinho · {brl(preco * qtd)}
            </button>
          )}
        </div>
      </dialog>
      )}
    </>
  );
}
