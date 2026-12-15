"use client";

import { useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import EscolhaHorario, { valorInicialPedido, type ValorHorario } from "@/components/EscolhaHorario";
import type { OpcaoData, RegrasCliente } from "@/lib/opcoes-pedido";
import { fazerPedido, type EstadoPedido } from "./actions";
import FotoProduto from "@/components/FotoProduto";
import Link from "next/link";
import { enviarSemLimpar } from "@/lib/formulario";
import { rotuloEmbalagem, type TipoEmbalagem } from "@/lib/embalagem";
import { lerCarrinho, limparCarrinho, salvarCarrinho, type Carrinho } from "@/lib/carrinho";

export type ProdutoVenda = {
  id: string;
  nome: string;
  marca: string | null;
  grupo: string;
  /** Ordem da categoria (Admin → Categorias). */
  ordemGrupo: number;
  precoCentavos: number;
  /** Preço só do líquido quando o cliente entrega o casco vazio (retornável). */
  precoLiquidoCentavos: number | null;
  alcoolico: boolean;
  estoque: number | null;
  categoria: string;
  fotoUrl: string | null;
  /** Também vende em fardo/caixa (preço da embalagem inteira). */
  embalagem: { tipo: TipoEmbalagem; unidades: number; precoCentavos: number } | null;
};

type Props = {
  lojaId: string;
  lojaNome: string;
  /** Endereço desta tela (com ?assinatura= na compra adicional), guardado no carrinho. */
  linkCarrinho: string;
  assinaturaId: string | null;
  precoGalaoCentavos: number;
  precoCascoCentavos: number | null;
  produtos: ProdutoVenda[];
  podeEntregar: boolean;
  podeRetirar: boolean;
  taxaEntregaCentavos: number;
  regras: RegrasCliente;
  datas: OpcaoData[];
  galoesInicial: number;
  galaoFotoUrl?: string | null;
  /** Produto tocado no catálogo: já entra com 1 no carrinho. */
  itemInicial?: string | null;
  /** Galões de saldo do plano (sem custo) — só na compra adicional. */
  saldoGaloes?: number;
  /** A loja recebe Pix/cartão pelo app (Mercado Pago conectado). */
  pagaOnline: boolean;
  /** A loja cadastrou chave Pix (o cliente vê a chave e o copia e cola ao confirmar). */
  temPix?: boolean;
};

const brl = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** O carrinho fica no aparelho: o formulário só monta no navegador, já com ele. */
export default function FormPedido(p: Props) {
  const noNavegador = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  if (!noNavegador) return <p className="cartao text-center text-tinta-suave">Carregando…</p>;
  return <FormPedidoCarrinho {...p} carrinhoInicial={lerCarrinho()} />;
}

function FormPedidoCarrinho(p: Props & { carrinhoInicial: Carrinho | null }) {
  const [estado, enviar, enviando] = useActionState<EstadoPedido, FormData>(fazerPedido, {});
  const doCarrinho = p.carrinhoInicial?.lojaId === p.lojaId ? p.carrinhoInicial : null;
  const [galoes, setGaloes] = useState(doCarrinho ? doCarrinho.galoes : p.galoesInicial);
  const [qtd, setQtd] = useState<Record<string, number>>(() => {
    const q: Record<string, number> = {};
    const ids = new Set(p.produtos.map((x) => x.id));
    for (const [id, it] of Object.entries(doCarrinho?.itens ?? {})) if (ids.has(id) && it.qtd > 0) q[id] = it.qtd;
    if (p.itemInicial && !q[p.itemInicial]) q[p.itemInicial] = 1;
    return q;
  });
  /** Produtos que o cliente escolheu como retornável (vai entregar o casco vazio). */
  const [ret, setRet] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(Object.entries(doCarrinho?.itens ?? {}).filter(([, it]) => it.ret).map(([id]) => [id, true])),
  );
  /** Fardo/caixa: o produto vai OU por unidade OU pela embalagem. Trocar mantém a quantidade (1 un. → 1 fardo). */
  const [emb, setEmb] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(Object.entries(doCarrinho?.itens ?? {}).filter(([, it]) => it.emb).map(([id]) => [id, true])),
  );
  const usaEmb = (x: ProdutoVenda) => !!x.embalagem && !!emb[x.id];
  const precoDe = (x: ProdutoVenda) =>
    usaEmb(x) ? x.embalagem!.precoCentavos : ret[x.id] && x.precoLiquidoCentavos !== null ? x.precoLiquidoCentavos : x.precoCentavos;
  /** Máximo pelo estoque (em unidades): no fardo, quantos fardos inteiros cabem. */
  const maxDe = (x: ProdutoVenda, comEmb = usaEmb(x)) =>
    x.estoque === null ? (comEmb ? 20 : 50) : comEmb && x.embalagem ? Math.floor(x.estoque / x.embalagem.unidades) : x.estoque;

  // Carrinho: o formulário já começou com o que o cliente separou nesta loja; cada mudança fica guardada.
  // Visitar a loja sem mexer em nada não apaga o carrinho de outra loja.
  const primeira = useRef(true);
  useEffect(() => {
    if (primeira.current) {
      primeira.current = false;
      if (p.carrinhoInicial?.lojaId !== p.lojaId && !p.itemInicial) return;
    }
    const itens: Carrinho["itens"] = {};
    for (const x of p.produtos) {
      const n = qtd[x.id] ?? 0;
      if (n > 0) itens[x.id] = { nome: x.nome, qtd: n, emb: usaEmb(x), ret: !usaEmb(x) && !!ret[x.id], precoCentavos: precoDe(x) };
    }
    salvarCarrinho({ lojaId: p.lojaId, lojaNome: p.lojaNome, link: p.linkCarrinho, galoes, precoGalaoCentavos: p.precoGalaoCentavos, itens });
    // Regrava também depois de um erro no envio (o carrinho é limpo ao enviar).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qtd, emb, ret, galoes, estado]);
  const [modo, setModo] = useState<"entrega" | "retirada">(p.podeEntregar ? "entrega" : "retirada");
  const [casco, setCasco] = useState<"tenho" | "comprar">("tenho");
  const [cascosComprar, setCascosComprar] = useState(1);
  // O horário escolhido vale para o modo em que foi escolhido; trocar entrega/retirada volta ao padrão daquele modo.
  const [escolha, setEscolha] = useState<{ modo: "entrega" | "retirada"; v: ValorHorario } | null>(null);
  const horario = escolha?.modo === modo ? escolha.v : valorInicialPedido(p.regras, p.datas, modo === "entrega");
  const [maior18, setMaior18] = useState(false);
  // Pagamento: QUANDO (pelo app ou na entrega/retirada) e COMO (dinheiro, Pix ou cartão). O cliente escolhe os dois.
  const [pagamento, setPagamento] = useState<"online" | "na_entrega" | null>(p.pagaOnline ? null : "na_entrega");
  const [meio, setMeio] = useState<"dinheiro" | "pix" | "cartao" | null>(null);
  const [troco, setTroco] = useState("");

  const temAlcool = p.produtos.some((x) => x.alcoolico && (qtd[x.id] ?? 0) > 0);
  const nCascos = casco === "comprar" ? Math.min(cascosComprar, galoes) : 0;
  const gratis = Math.min(galoes, p.saldoGaloes ?? 0);
  const escolhidos = p.produtos.filter((x) => (qtd[x.id] ?? 0) > 0);
  const subtotal = (galoes - gratis) * p.precoGalaoCentavos + escolhidos.reduce((s, x) => s + (qtd[x.id] ?? 0) * precoDe(x), 0) + nCascos * (p.precoCascoCentavos ?? 0);
  const taxaEntrega = modo === "entrega" ? p.taxaEntregaCentavos : 0;
  const taxaHorario = modo === "entrega" && (horario?.tipo === "imediato" || horario?.tipo === "exato") ? p.regras.taxaExtraCentavos : 0;
  const total = subtotal + taxaEntrega + taxaHorario;
  const vazio = galoes === 0 && escolhidos.length === 0;
  const enviarForm = enviarSemLimpar(enviar);
  // Com algo a pagar, precisa escolher quando e como.
  const falta = total > 0 && (!pagamento || !meio);

  return (
    <form
      onSubmit={(e) => {
        // Pedido enviado: o carrinho esvazia (se der erro, volta a ser gravado).
        limparCarrinho();
        enviarForm(e);
      }}
      className="pilha"
    >
      <input type="hidden" name="lojaId" value={p.lojaId} />
      {p.assinaturaId && <input type="hidden" name="assinaturaId" value={p.assinaturaId} />}

      {vazio && (
        <div className="cartao pilha items-center py-6 text-center">
          <b>Seu carrinho está vazio</b>
          <p className="text-sm text-tinta-suave">Adicione o galão aqui embaixo ou escolha outros produtos da loja.</p>
        </div>
      )}

      {galoes === 0 ? (
        // Sem galão no carrinho: só a sugestão, em uma linha.
        <section className="cartao flex items-center gap-3">
          <input type="hidden" name="galoes" value={0} />
          <FotoProduto url={p.galaoFotoUrl ?? null} categoria="agua_galao" nome="Galão de água 20 L" />
          <div className="min-w-0 flex-1">
            <b className="text-[15px]">Precisa de água?</b>
            <p className="text-sm text-tinta-suave">
              Galão 20 L · {brl(p.precoGalaoCentavos)}
              {p.assinaturaId ? " · preço do seu plano" : ""}
            </p>
          </div>
          <button type="button" className="botao-peq" aria-label="Mais galões" onClick={() => setGaloes(1)}>
            + Adicionar
          </button>
        </section>
      ) : (
      <section className="cartao pilha">
        <div className="flex items-center justify-between gap-3">
          <FotoProduto url={p.galaoFotoUrl ?? null} categoria="agua_galao" nome="Galão de água 20 L" />
          <div className="min-w-0 flex-1">
            <b className="text-base">Galão de água 20 L</b>
            <p className="text-sm text-tinta-suave">
              {brl(p.precoGalaoCentavos)} cada{p.assinaturaId ? " · preço do seu plano" : ""}
            </p>
            {(p.saldoGaloes ?? 0) > 0 && (
              <p className="text-sm font-semibold text-verde">
                {gratis} de {p.saldoGaloes} do seu saldo, sem custo
              </p>
            )}
          </div>
          <Passo valor={galoes} onChange={setGaloes} nome="galoes" rotulo="galões" max={30} />
        </div>
        {galoes > 0 && (
          <div className="pilha border-t border-borda pt-3">
            <span className="text-sm font-semibold">Vasilhame (casco)</span>
            <div className="grid grid-cols-2 gap-2">
              <label className="escolha items-center p-2.5 text-sm">
                <input type="radio" name="casco" value="tenho" checked={casco === "tenho"} onChange={() => setCasco("tenho")} className="sr-only" />
                Tenho casco para trocar
              </label>
              {p.precoCascoCentavos !== null && (
                <label className="escolha items-center p-2.5 text-sm">
                  <input type="radio" name="casco" value="comprar" checked={casco === "comprar"} onChange={() => setCasco("comprar")} className="sr-only" />
                  Preciso comprar ({brl(p.precoCascoCentavos)})
                </label>
              )}
            </div>
            {casco === "comprar" && (
              <div className="flex items-center justify-between">
                <span className="text-sm">Quantos cascos?</span>
                <Passo valor={Math.min(cascosComprar, galoes)} onChange={setCascosComprar} nome="cascosComprar" rotulo="cascos" max={galoes} min={1} />
              </div>
            )}
          </div>
        )}
      </section>
      )}

      {/* Carrinho: só os produtos que o cliente adicionou (o galão fica no cartão acima). */}
      {escolhidos.length > 0 && (
        <section className="cartao">
          <h2 className="mb-1 font-bold">Seu carrinho</h2>
          <ul className="divide-y divide-borda">
            {escolhidos.map((x) => {
                const e = x.embalagem;
                const naEmb = usaEmb(x);
                const n = qtd[x.id] ?? 0;
                // Trocar unidade ↔ fardo/caixa mantém a quantidade (até o que o estoque permite).
                const trocar = (paraEmb: boolean) => {
                  setEmb((v) => ({ ...v, [x.id]: paraEmb }));
                  setQtd((q) => ({ ...q, [x.id]: Math.min(q[x.id] ?? 0, maxDe(x, paraEmb)) }));
                };
                return (
                <li key={x.id} className="flex flex-col gap-2 py-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <FotoProduto url={x.fotoUrl} categoria={x.categoria} nome={x.nome} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-semibold">{x.nome}</p>
                      {naEmb && e ? (
                        <p className="text-sm text-tinta-suave">
                          <b className="text-tinta">
                            {rotuloEmbalagem(e.tipo)} com {e.unidades} un. · {brl(e.precoCentavos)}
                          </b>{" "}
                          ({brl(Math.round(e.precoCentavos / e.unidades))} cada)
                          {x.alcoolico && <span className="selo selo-acai ml-1">18+</span>}
                        </p>
                      ) : (
                        <p className="text-sm text-tinta-suave">
                          {brl(precoDe(x))}
                          {x.marca ? ` · ${x.marca}` : ""}
                          {x.alcoolico && <span className="selo selo-acai ml-1">18+</span>}
                          {x.estoque !== null && x.estoque <= 5 ? ` · restam ${x.estoque}` : ""}
                        </p>
                      )}
                    </div>
                    {naEmb && e && <input type="hidden" name={`item:${x.id}`} value={0} />}
                    <div className="flex flex-col items-end gap-1">
                    <b className="text-sm tabular-nums">{brl(n * precoDe(x))}</b>
                    <Passo
                      valor={n}
                      onChange={(v) => setQtd((q) => ({ ...q, [x.id]: v }))}
                      nome={naEmb ? `emb:${x.id}` : `item:${x.id}`}
                      rotulo={naEmb && e ? `${rotuloEmbalagem(e.tipo)} de ${x.nome}` : x.nome}
                      max={maxDe(x)}
                    />
                    </div>
                  </div>
                  {e && (
                    <div className="inline-flex self-start rounded-full border border-borda2 bg-white p-0.5 text-sm font-semibold" role="radiogroup" aria-label={`Comprar ${x.nome} por unidade ou ${rotuloEmbalagem(e.tipo).toLowerCase()}`}>
                      {([false, true] as const).map((opcao) => (
                        <label key={String(opcao)} className={`cursor-pointer rounded-full px-3 py-1.5 ${naEmb === opcao ? "bg-verde text-white" : "text-tinta-suave"}`}>
                          <input type="radio" checked={naEmb === opcao} onChange={() => trocar(opcao)} className="sr-only" />
                          {opcao ? rotuloEmbalagem(e.tipo) : "Unidade"}
                        </label>
                      ))}
                    </div>
                  )}
                  {!naEmb && x.precoLiquidoCentavos !== null && (
                    <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={`Como comprar ${x.nome}`}>
                      <label className="escolha flex-col items-start p-2 text-sm">
                        <input type="radio" checked={!ret[x.id]} onChange={() => setRet((r) => ({ ...r, [x.id]: false }))} className="sr-only" />
                        <b>Normal · {brl(x.precoCentavos)}</b>
                        <span className="text-xs text-tinta-suave">com o casco</span>
                      </label>
                      <label className="escolha flex-col items-start p-2 text-sm">
                        <input type="radio" checked={!!ret[x.id]} onChange={() => setRet((r) => ({ ...r, [x.id]: true }))} className="sr-only" />
                        <b>Retornável · {brl(x.precoLiquidoCentavos)}</b>
                        <span className="text-xs text-tinta-suave">entrego o casco vazio</span>
                      </label>
                    </div>
                  )}
                  {ret[x.id] && x.precoLiquidoCentavos !== null && <input type="hidden" name={`ret:${x.id}`} value="1" />}
                  {!naEmb && ret[x.id] && x.precoLiquidoCentavos !== null && (
                    <p className="aviso-info text-sm">
                      Retornável: {modo === "entrega" ? "entregue" : "leve"} <b>{Math.max(1, qtd[x.id] ?? 0)} casco(s) vazio(s)</b> de {x.nome} no momento{" "}
                      {modo === "entrega" ? "da entrega" : "da retirada"}. Se não tiver o casco, você paga o preço normal ({brl(x.precoCentavos)} cada).
                    </p>
                  )}
                </li>
                );
              })}
          </ul>
        </section>
      )}
      <Link href={`/lojas/${p.lojaId}`} className="botao-sec">
        + Adicionar mais produtos
      </Link>

      {temAlcool && (
        <label className="escolha items-start border-2 border-terra bg-terra-claro">
          <input type="checkbox" name="maior18" checked={maior18} onChange={(e) => setMaior18(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-verde" />
          <span className="text-sm">
            Declaro que tenho <b>18 anos ou mais</b>. O entregador vai pedir um documento com foto; sem documento, a bebida alcoólica não é entregue.
          </span>
        </label>
      )}

      <section className="cartao pilha">
        <h2 className="titulo-secao">Receber</h2>
        {p.podeEntregar && p.podeRetirar && (
          <div className="grid grid-cols-2 gap-2">
            <label className="escolha items-center p-2.5 text-sm font-semibold">
              <input type="radio" name="modo" value="entrega" checked={modo === "entrega"} onChange={() => setModo("entrega")} className="sr-only" />
              Entregar em casa
            </label>
            <label className="escolha items-center p-2.5 text-sm font-semibold">
              <input type="radio" name="modo" value="retirada" checked={modo === "retirada"} onChange={() => setModo("retirada")} className="sr-only" />
              Vou retirar
            </label>
          </div>
        )}
        {!(p.podeEntregar && p.podeRetirar) && <input type="hidden" name="modo" value={modo} />}
        {!p.podeEntregar && <p className="text-sm text-tinta-suave">Esta loja não entrega no seu endereço: o pedido é para retirar no balcão.</p>}
        <EscolhaHorario key={modo} regras={p.regras} datas={p.datas} ehEntrega={modo === "entrega"} onChange={(v) => setEscolha({ modo, v })} />
      </section>

      <section className="cartao pilha">
        <h2 className="titulo-secao">Pagamento</h2>
        {total > 0 && (
          <>
            {p.pagaOnline ? (
              <fieldset>
                <legend className="mb-2 text-sm font-semibold">Quando pagar?</legend>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ["online", "Pelo app, agora", "Pix ou cartão"],
                      ["na_entrega", modo === "entrega" ? "Na entrega" : "Na retirada", "dinheiro, Pix ou cartão"],
                    ] as const
                  ).map(([v, titulo, sub]) => (
                    <label key={v} className="escolha flex-col items-start p-2.5 text-sm">
                      <input
                        type="radio"
                        name="pagamento"
                        value={v}
                        checked={pagamento === v}
                        onChange={() => {
                          setPagamento(v);
                          if (v === "online" && meio === "dinheiro") setMeio(null);
                        }}
                        className="sr-only"
                      />
                      <b className="block">{titulo}</b>
                      <span className="text-xs text-tinta-suave">{sub}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : (
              <>
                <input type="hidden" name="pagamento" value="na_entrega" />
                <p className="text-sm text-tinta-suave">Pagamento {modo === "entrega" ? "na entrega" : "na retirada"}, direto para a loja.</p>
              </>
            )}
            {pagamento && (
              <fieldset>
                <legend className="mb-2 text-sm font-semibold">Como vai pagar?</legend>
                <div className={`grid gap-2 ${pagamento === "online" ? "grid-cols-2" : "grid-cols-3"}`}>
                  {(pagamento === "online"
                    ? ([
                        ["pix", "Pix"],
                        ["cartao", "Cartão"],
                      ] as const)
                    : ([
                        ["dinheiro", "Dinheiro"],
                        ["pix", "Pix"],
                        ["cartao", "Cartão"],
                      ] as const)
                  ).map(([v, t]) => (
                    <label key={v} className="escolha items-center justify-center p-2.5 text-sm font-semibold">
                      <input type="radio" name="meio" value={v} checked={meio === v} onChange={() => setMeio(v)} className="sr-only" />
                      {t}
                    </label>
                  ))}
                </div>
                {pagamento === "na_entrega" && meio === "cartao" && (
                  <p className="mt-2 text-xs text-tinta-suave">Na maquininha da loja (débito ou crédito), {modo === "entrega" ? "na entrega" : "na retirada"}.</p>
                )}
                {pagamento === "na_entrega" && meio === "pix" && (
                  <p className="mt-2 text-xs text-tinta-suave">
                    {p.temPix
                      ? "Ao confirmar, mostramos a chave Pix da loja e o Pix copia e cola já com o valor. Pode pagar na hora ou antes."
                      : `Pix direto para a loja, ${modo === "entrega" ? "na entrega" : "na retirada"}.`}
                  </p>
                )}
                {meio === "dinheiro" && (
                  <label className="campo mt-2">
                    Precisa de troco? Troco para quanto (R$)
                    <input className="entrada" name="troco" inputMode="decimal" placeholder={`Ex.: ${brl(Math.ceil(total / 5000) * 5000).replace("R$", "").trim()} — deixe vazio se não precisar`} value={troco} onChange={(e) => setTroco(e.target.value)} />
                  </label>
                )}
              </fieldset>
            )}
          </>
        )}
        {/* Carrinho: o que vai no pedido. */}
        {(galoes > 0 || escolhidos.length > 0) && (
          <ul className="flex flex-col gap-1 rounded-xl bg-fundo p-3 text-sm" aria-label="Itens do pedido">
            {galoes > 0 && (
              <li className="flex justify-between gap-2">
                <span>{galoes}× Galão de água 20 L</span>
                <span>{brl((galoes - gratis) * p.precoGalaoCentavos)}</span>
              </li>
            )}
            {escolhidos.map((x) => (
              <li key={x.id} className="flex justify-between gap-2">
                <span>
                  {qtd[x.id]}× {x.nome}
                  {usaEmb(x) && x.embalagem ? ` (${rotuloEmbalagem(x.embalagem.tipo).toLowerCase()} com ${x.embalagem.unidades} un.)` : ret[x.id] && x.precoLiquidoCentavos !== null ? " (retornável)" : ""}
                </span>
                <span>{brl((qtd[x.id] ?? 0) * precoDe(x))}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="flex justify-between text-sm">
          <span className="text-tinta-suave">Produtos</span>
          <b>{brl(subtotal)}</b>
        </div>
        {taxaEntrega > 0 && (
          <div className="flex justify-between text-sm">
            <span className="text-tinta-suave">Entrega</span>
            <b>{brl(taxaEntrega)}</b>
          </div>
        )}
        {taxaHorario > 0 && (
          <div className="flex justify-between text-sm">
            <span className="text-tinta-suave">Horário especial</span>
            <b>{brl(taxaHorario)}</b>
          </div>
        )}
        <div className="flex items-baseline justify-between border-t border-borda pt-2">
          <b>Total</b>
          <b className="font-titulo text-xl">{brl(total)}</b>
        </div>
      </section>

      {estado.erro && <p role="alert" className="aviso-erro">{estado.erro}</p>}
      <button className="botao" disabled={enviando || vazio || (temAlcool && !maior18) || falta}>
        {enviando
          ? "Enviando…"
          : falta
            ? !pagamento
              ? "Escolha quando pagar"
              : "Escolha como pagar"
            : pagamento === "online"
              ? `Ir para o pagamento · ${brl(total)}`
              : `Confirmar pedido · ${brl(total)}`}
      </button>
    </form>
  );
}

function Passo({ valor, onChange, nome, rotulo, max = 50, min = 0 }: { valor: number; onChange: (n: number) => void; nome: string; rotulo: string; max?: number; min?: number }) {
  return (
    <div className="flex flex-none items-center gap-2">
      <input type="hidden" name={nome} value={valor} />
      <button type="button" className="flex h-10 w-10 items-center justify-center rounded-full border border-borda2 bg-white text-lg font-bold text-verde disabled:opacity-40" aria-label={`Menos ${rotulo}`} disabled={valor <= min} onClick={() => onChange(valor - 1)}>
        −
      </button>
      <span className="w-6 text-center font-titulo text-lg font-bold tabular-nums" aria-live="polite">
        {valor}
      </span>
      <button type="button" className="flex h-10 w-10 items-center justify-center rounded-full border border-verde bg-verde text-lg font-bold text-white disabled:opacity-40" aria-label={`Mais ${rotulo}`} disabled={valor >= max} onClick={() => onChange(valor + 1)}>
        +
      </button>
    </div>
  );
}
