"use client";

import { useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import EscolhaHorario, { valorInicialPedido, type ValorHorario } from "@/components/EscolhaHorario";
import type { OpcaoData, RegrasCliente } from "@/lib/opcoes-pedido";
import { fazerPedido, type EstadoPedido } from "./actions";
import FotoProduto from "@/components/FotoProduto";
import Link from "next/link";
import { enviarSemLimpar } from "@/lib/formulario";
import { descricaoEmbalagem, type DadosEmbalagem } from "@/lib/embalagem";
import { aluguelLigado, comodatoLigado, termoCasco, type RegrasCasco } from "@/lib/cascos";
import { chaveItem, lerCarrinho, lerChave, limparCarrinho, salvarCarrinho, type Carrinho } from "@/lib/carrinho";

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
  embalagem: DadosEmbalagem | null;
};

/** Uma linha do carrinho: produto + opção (unidade/fardo, normal/retornável). */
type Linha = { chave: string; x: ProdutoVenda; emb: boolean; ret: boolean; qtd: number };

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
  /** Regras de comodato/aluguel do casco (só o que a loja ligou) e quantos o cliente já tem. */
  regrasCasco?: RegrasCasco;
  jaEmprestados?: { comodato: number; aluguel: number };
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
  /** Quantidade de cada linha do carrinho (chave = produto + opção). */
  const [qtd, setQtd] = useState<Record<string, number>>(() => {
    const q: Record<string, number> = {};
    const ids = new Set(p.produtos.map((x) => x.id));
    for (const [k, it] of Object.entries(doCarrinho?.itens ?? {})) if (ids.has(lerChave(k).id) && it.qtd > 0) q[k] = it.qtd;
    if (p.itemInicial && !Object.keys(q).some((k) => lerChave(k).id === p.itemInicial)) q[chaveItem(p.itemInicial, false, false)] = 1;
    return q;
  });
  // Linhas válidas (produto ainda à venda; fardo/retornável ainda oferecidos), na ordem em que entraram.
  const linhas: Linha[] = Object.entries(qtd).flatMap(([chave, n]) => {
    const { id, emb, ret } = lerChave(chave);
    const x = p.produtos.find((y) => y.id === id);
    if (!x || n <= 0 || (emb && !x.embalagem)) return [];
    const temRet = emb ? x.embalagem!.precoLiquidoCentavos !== null : x.precoLiquidoCentavos !== null;
    return [{ chave, x, emb, ret: ret && temRet, qtd: n }];
  });
  const unidadesDe = (l: Pick<Linha, "x" | "emb">) => (l.emb && l.x.embalagem ? l.x.embalagem.unidades : 1);
  const precoDe = (l: Pick<Linha, "x" | "emb" | "ret">) =>
    l.emb ? (l.ret ? l.x.embalagem!.precoLiquidoCentavos! : l.x.embalagem!.precoCentavos) : l.ret ? l.x.precoLiquidoCentavos! : l.x.precoCentavos;
  /** Máximo da linha pelo estoque (em unidades), descontando as outras linhas do mesmo produto. */
  const maxDe = (l: Linha) => {
    if (l.x.estoque === null) return l.emb ? 20 : 50;
    const outras = linhas.filter((o) => o.x.id === l.x.id && o.chave !== l.chave).reduce((t, o) => t + o.qtd * unidadesDe(o), 0);
    return Math.max(0, Math.floor((l.x.estoque - outras) / unidadesDe(l)));
  };
  /** "Fardo com 12 un., retornável" / "Unidade" / "Unidade retornável". */
  const opcaoDe = (l: Pick<Linha, "x" | "emb" | "ret">) => {
    const base = l.emb && l.x.embalagem ? descricaoEmbalagem(l.x.embalagem.tipo, l.x.embalagem.unidades) : "unidade";
    if (l.x.categoria === "gas") return l.ret ? "Troca (botijão vazio)" : "Completo (gás + botijão)";
    return `${base.charAt(0).toUpperCase()}${base.slice(1)}${l.ret ? (l.emb ? ", retornável" : " retornável") : ""}`;
  };
  /** Nome para leitores de tela e botões: "Cerveja", "Fardo de Cerveja", "Cerveja retornável"... */
  const rotuloDe = (l: Pick<Linha, "x" | "emb" | "ret">) =>
    l.emb && l.x.embalagem ? `${l.x.embalagem.tipo === "caixa" ? "Caixa" : "Fardo"}${l.ret ? " retornável" : ""} de ${l.x.nome}` : `${l.x.nome}${l.ret ? (l.x.categoria === "gas" ? " na troca" : " retornável") : ""}`;

  // Carrinho: o formulário já começou com o que o cliente separou nesta loja; cada mudança fica guardada.
  // Visitar a loja sem mexer em nada não apaga o carrinho de outra loja.
  const primeira = useRef(true);
  useEffect(() => {
    if (primeira.current) {
      primeira.current = false;
      if (p.carrinhoInicial?.lojaId !== p.lojaId && !p.itemInicial) return;
    }
    const itens: Carrinho["itens"] = {};
    for (const l of linhas) itens[l.chave] = { id: l.x.id, nome: l.x.nome, qtd: l.qtd, emb: l.emb, ret: l.ret, precoCentavos: precoDe(l) };
    salvarCarrinho({ lojaId: p.lojaId, lojaNome: p.lojaNome, link: p.linkCarrinho, galoes, precoGalaoCentavos: p.precoGalaoCentavos, itens });
    // Regrava também depois de um erro no envio (o carrinho é limpo ao enviar).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qtd, galoes, estado]);
  const [modo, setModo] = useState<"entrega" | "retirada">(p.podeEntregar ? "entrega" : "retirada");
  const [casco, setCasco] = useState<"tenho" | "comprar" | "comodato" | "aluguel">("tenho");
  const [cascosComprar, setCascosComprar] = useState(1);
  const [aceitoTermo, setAceitoTermo] = useState(false);
  const rc = p.regrasCasco ?? {};
  const temComodato = comodatoLigado(rc);
  const temAluguel = aluguelLigado(rc);
  // Quantos cascos o cliente ainda pode pegar (limite da loja menos os que já estão com ele).
  const restante = (m: "comodato" | "aluguel") => {
    const lim = m === "comodato" ? rc.comodato?.limitePorCliente : rc.aluguel?.limitePorCliente;
    return lim === null || lim === undefined ? galoes : Math.max(0, Math.min(galoes, lim - (p.jaEmprestados?.[m] ?? 0)));
  };
  const emprestimo = casco === "comodato" || casco === "aluguel" ? casco : null;
  const maxCascos = emprestimo ? restante(emprestimo) : galoes;
  const nEmp = emprestimo ? Math.min(cascosComprar, maxCascos) : 0;
  const porCascoEmp = casco === "comodato" ? (rc.comodato?.caucaoCentavos ?? 0) : casco === "aluguel" ? (rc.aluguel?.valorMensalCentavos ?? 0) : 0;
  // O horário escolhido vale para o modo em que foi escolhido; trocar entrega/retirada volta ao padrão daquele modo.
  const [escolha, setEscolha] = useState<{ modo: "entrega" | "retirada"; v: ValorHorario } | null>(null);
  const horario = escolha?.modo === modo ? escolha.v : valorInicialPedido(p.regras, p.datas, modo === "entrega");
  const [maior18, setMaior18] = useState(false);
  // Pagamento: QUANDO (pelo app ou na entrega/retirada) e COMO (dinheiro, Pix ou cartão). O cliente escolhe os dois.
  const [pagamento, setPagamento] = useState<"online" | "na_entrega" | null>(p.pagaOnline ? null : "na_entrega");
  const [meio, setMeio] = useState<"dinheiro" | "pix" | "cartao" | null>(null);
  const [troco, setTroco] = useState("");

  const temAlcool = linhas.some((l) => l.x.alcoolico);
  const nCascos = casco === "comprar" ? Math.min(cascosComprar, galoes) : 0;
  const gratis = Math.min(galoes, p.saldoGaloes ?? 0);
  const subtotal = (galoes - gratis) * p.precoGalaoCentavos + linhas.reduce((s, l) => s + l.qtd * precoDe(l), 0) + nCascos * (p.precoCascoCentavos ?? 0) + nEmp * porCascoEmp;
  const taxaEntrega = modo === "entrega" ? p.taxaEntregaCentavos : 0;
  const taxaHorario = modo === "entrega" && (horario?.tipo === "imediato" || horario?.tipo === "exato") ? p.regras.taxaExtraCentavos : 0;
  const total = subtotal + taxaEntrega + taxaHorario;
  const vazio = galoes === 0 && linhas.length === 0;
  const enviarForm = enviarSemLimpar(enviar);
  // Com algo a pagar, precisa escolher quando e como.
  const faltaTermo = !!emprestimo && (nEmp === 0 || !aceitoTermo);
  const falta = (total > 0 && (!pagamento || !meio)) || faltaTermo;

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
              {temComodato && (
                <label className="escolha items-center p-2.5 text-sm">
                  <input type="radio" name="casco" value="comodato" checked={casco === "comodato"} onChange={() => setCasco("comodato")} className="sr-only" />
                  Pegar emprestado{rc.comodato?.caucaoCentavos ? ` (caução ${brl(rc.comodato.caucaoCentavos)})` : " (grátis)"}
                </label>
              )}
              {temAluguel && (
                <label className="escolha items-center p-2.5 text-sm">
                  <input type="radio" name="casco" value="aluguel" checked={casco === "aluguel"} onChange={() => setCasco("aluguel")} className="sr-only" />
                  Alugar ({brl(rc.aluguel!.valorMensalCentavos!)}/mês)
                </label>
              )}
            </div>
            {casco !== "tenho" && maxCascos > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-sm">Quantos cascos?</span>
                <Passo valor={Math.min(cascosComprar, maxCascos)} onChange={setCascosComprar} nome="cascosComprar" rotulo="cascos" max={maxCascos} min={1} />
              </div>
            )}
            {emprestimo && maxCascos === 0 && (
              <p role="alert" className="aviso-erro text-sm">
                Você já está com o limite de cascos da loja. Devolva algum ou escolha outra opção.
              </p>
            )}
            {emprestimo && nEmp > 0 && (
              <div className="pilha rounded-xl bg-fundo p-3 text-sm">
                <b>Termo {emprestimo === "comodato" ? "de comodato" : "de aluguel"} do casco</b>
                <p>{termoCasco(rc, emprestimo, p.lojaNome, nEmp)}</p>
                <label className="flex items-start gap-2 font-semibold">
                  <input type="checkbox" name="aceitoTermo" checked={aceitoTermo} onChange={(e) => setAceitoTermo(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-verde" />
                  Li e aceito o termo
                </label>
              </div>
            )}
          </div>
        )}
      </section>
      )}

      {/* Carrinho: só o que o cliente adicionou, uma linha por produto e opção (o galão fica no cartão acima). */}
      {linhas.length > 0 && (
        <section className="cartao">
          <h2 className="mb-1 font-bold">Seu carrinho</h2>
          <ul className="divide-y divide-borda">
            {linhas.map((l) => {
              const { x } = l;
              const un = unidadesDe(l);
              const cascos = l.qtd * un;
              return (
                <li key={l.chave} className="flex flex-col gap-2 py-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <FotoProduto url={x.fotoUrl} categoria={x.categoria} nome={x.nome} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-semibold">
                        {x.nome}
                        {x.alcoolico && <span className="selo selo-acai ml-1">18+</span>}
                      </p>
                      <p className="text-sm text-tinta-suave">
                        <b className="text-tinta">{opcaoDe(l)}</b> · {brl(precoDe(l))}
                        {l.emb ? ` (${brl(Math.round(precoDe(l) / un))} cada)` : ""}
                        {x.marca ? ` · ${x.marca}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <b className="text-sm tabular-nums">{brl(l.qtd * precoDe(l))}</b>
                      <Passo
                        valor={l.qtd}
                        onChange={(v) => setQtd((q) => ({ ...q, [l.chave]: v }))}
                        nome={`linha:${x.id}:${l.emb ? "e" : "u"}:${l.ret ? "r" : "n"}`}
                        rotulo={rotuloDe(l)}
                        max={maxDe(l)}
                      />
                    </div>
                  </div>
                  {l.ret && x.categoria === "gas" && (
                    <p className="aviso-info text-sm">
                      Troca: {modo === "entrega" ? "entregue" : "leve"} <b>{cascos} botijão(ões) vazio(s)</b> no momento {modo === "entrega" ? "da entrega" : "da retirada"}.
                      Sem o botijão vazio, você paga o preço do completo ({brl(x.precoCentavos)} cada).
                    </p>
                  )}
                  {l.ret && x.categoria !== "gas" && (
                    <p className="aviso-info text-sm">
                      Retornável: {modo === "entrega" ? "entregue" : "leve"} <b>{cascos} casco(s) vazio(s)</b> de {x.nome} no momento{" "}
                      {modo === "entrega" ? "da entrega" : "da retirada"}.{" "}
                      {l.emb
                        ? `Cada casco que faltar custa ${brl(Math.round((x.embalagem!.precoCentavos - precoDe(l)) / un))} a mais.`
                        : `Se não tiver o casco, você paga o preço normal (${brl(x.precoCentavos)} cada).`}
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
        {(galoes > 0 || linhas.length > 0) && (
          <ul className="flex flex-col gap-1 rounded-xl bg-fundo p-3 text-sm" aria-label="Itens do pedido">
            {galoes > 0 && (
              <li className="flex justify-between gap-2">
                <span>{galoes}× Galão de água 20 L</span>
                <span>{brl((galoes - gratis) * p.precoGalaoCentavos)}</span>
              </li>
            )}
            {linhas.map((l) => (
              <li key={l.chave} className="flex justify-between gap-2">
                <span>
                  {l.qtd}× {l.x.nome}
                  {l.emb || l.ret ? ` (${opcaoDe(l).charAt(0).toLowerCase()}${opcaoDe(l).slice(1)})` : ""}
                </span>
                <span>{brl(l.qtd * precoDe(l))}</span>
              </li>
            ))}
            {nCascos > 0 && (
              <li className="flex justify-between gap-2">
                <span>{nCascos}× Casco (compra)</span>
                <span>{brl(nCascos * (p.precoCascoCentavos ?? 0))}</span>
              </li>
            )}
            {nEmp > 0 && (
              <li className="flex justify-between gap-2">
                <span>
                  {nEmp}× Casco {emprestimo === "comodato" ? `emprestado${porCascoEmp ? " (caução)" : ""}` : "alugado (1º mês)"}
                </span>
                <span>{brl(nEmp * porCascoEmp)}</span>
              </li>
            )}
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
            ? faltaTermo && pagamento && meio
              ? "Aceite o termo do casco"
              : !pagamento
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
