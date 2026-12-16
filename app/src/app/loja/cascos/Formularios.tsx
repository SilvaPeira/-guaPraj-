"use client";

import { useActionState, useState } from "react";
import { enviarSemLimpar } from "@/lib/formulario";
import { BotoesEdicao, useEdicao } from "@/components/Edicao";
import { aluguelLigado, comodatoLigado, ESTADOS_CASCO, type RegrasCasco } from "@/lib/cascos";
import { editarLocal, lancar, novoLocal, salvarRegras, salvarTotal, type EstadoForm } from "./actions";

const reais = (c: number | null | undefined) => (c ? (c / 100).toFixed(2).replace(".", ",") : "");
const brl = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function Retorno({ estado }: { estado: EstadoForm }) {
  return (
    <>
      {estado.erro && (
        <p role="alert" className="aviso-erro">
          {estado.erro}
        </p>
      )}
      {estado.ok && (
        <p role="status" className="aviso-ok">
          {estado.ok}
        </p>
      )}
    </>
  );
}

function Numero({ nome, rotulo, valor, dica, min = 1, max = 999 }: { nome: string; rotulo: string; valor?: number | null; dica?: string; min?: number; max?: number }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-semibold">{rotulo}</span>
      <input name={nome} type="number" inputMode="numeric" min={min} max={max} defaultValue={valor ?? ""} className="entrada disabled:bg-fundo" />
      {dica && <span className="text-tinta-suave">{dica}</span>}
    </label>
  );
}

function Reais({ nome, rotulo, valor, dica }: { nome: string; rotulo: string; valor?: number | null; dica?: string }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-semibold">{rotulo}</span>
      <input name={nome} inputMode="decimal" placeholder="0,00" defaultValue={reais(valor)} className="entrada disabled:bg-fundo" />
      {dica && <span className="text-tinta-suave">{dica}</span>}
    </label>
  );
}

/** Total de cascos da loja: bloqueado depois de salvo; "Editar" libera. */
export function FormTotal({ total }: { total: number | null }) {
  const [estado, enviar, enviando] = useActionState(salvarTotal, {});
  const ed = useEdicao(estado, total === null);
  return (
    <form key={ed.chave} onSubmit={enviarSemLimpar(enviar)} className="pilha">
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-48 flex-1 flex-col gap-1 text-sm">
          <span className="font-semibold">Quantos cascos a loja tem ao todo?</span>
          <input name="total" type="number" inputMode="numeric" min={0} defaultValue={total ?? ""} disabled={!ed.editando} className="entrada disabled:bg-fundo" placeholder="Ex.: 120" />
        </label>
        <BotoesEdicao ed={ed} salvando={enviando} textoEditar="Editar total" pequeno />
      </div>
      <Retorno estado={estado} />
    </form>
  );
}

/** Lançamento manual: comprou, deu baixa, emprestou fora de um pedido (seguindo as regras da loja). */
export function FormLancar({ clientes, regras }: { clientes: { id: string; nome: string | null }[]; regras: RegrasCasco }) {
  const [estado, enviar, enviando] = useActionState(lancar, {});
  const [tipo, setTipo] = useState("compra");
  const temComodato = comodatoLigado(regras);
  const temAluguel = aluguelLigado(regras);
  const [modalidade, setModalidade] = useState<"comodato" | "aluguel" | "pendente">(temComodato ? "comodato" : temAluguel ? "aluguel" : "pendente");
  const c = regras.comodato;
  const a = regras.aluguel;
  // O que a loja combina com o cliente em cada modalidade (vem das Regras).
  const resumo =
    modalidade === "comodato"
      ? [
          "Empréstimo grátis",
          c?.prazoDias ? `devolver em até ${c.prazoDias} dias` : "sem prazo de devolução",
          c?.caucaoCentavos ? `caução de ${brl(c.caucaoCentavos)} por casco` : "sem caução",
          c?.limitePorCliente ? `até ${c.limitePorCliente} por cliente` : null,
        ]
      : modalidade === "aluguel"
        ? [`Cobra ${brl(a?.valorMensalCentavos ?? 0)} por casco por mês`, a?.limitePorCliente ? `até ${a.limitePorCliente} por cliente` : null]
        : ["Sem cobrança agora: o cliente ficou com o casco na troca e deve devolver"];
  return (
    <form onSubmit={enviarSemLimpar(enviar)} className="pilha">
      <div className="grid grid-cols-3 gap-2">
        {[
          ["compra", "Comprei cascos"],
          ["baixa", "Quebrou, venceu ou perdeu"],
          ["emprestimo", "Emprestei a um cliente"],
        ].map(([v, r]) => (
          <label key={v} className="escolha items-center p-2.5 text-center text-sm">
            <input type="radio" name="tipo" value={v} checked={tipo === v} onChange={() => setTipo(v)} className="sr-only" />
            {r}
          </label>
        ))}
      </div>
      {tipo === "emprestimo" && (
        <>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-semibold">Cliente</span>
            <select name="clienteId" className="entrada" defaultValue="">
              <option value="" disabled>
                Escolha
              </option>
              {clientes.map((cl) => (
                <option key={cl.id} value={cl.id}>
                  {cl.nome ?? "Cliente"}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="pilha">
            <legend className="mb-1 text-sm font-semibold">Cobrança</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              <label className={`escolha items-center p-2.5 text-sm ${temComodato ? "" : "opacity-50"}`}>
                <input type="radio" name="modalidade" value="comodato" checked={modalidade === "comodato"} disabled={!temComodato} onChange={() => setModalidade("comodato")} className="sr-only" />
                Comodato (grátis)
              </label>
              <label className={`escolha items-center p-2.5 text-sm ${temAluguel ? "" : "opacity-50"}`}>
                <input type="radio" name="modalidade" value="aluguel" checked={modalidade === "aluguel"} disabled={!temAluguel} onChange={() => setModalidade("aluguel")} className="sr-only" />
                Aluguel{temAluguel ? ` (${brl(a!.valorMensalCentavos!)}/mês)` : ""}
              </label>
              <label className="escolha items-center p-2.5 text-sm">
                <input type="radio" name="modalidade" value="pendente" checked={modalidade === "pendente"} onChange={() => setModalidade("pendente")} className="sr-only" />
                Ficou devendo na troca
              </label>
            </div>
            {(!temComodato || !temAluguel) && <span className="text-xs text-tinta-suave">Comodato e aluguel desligados ficam indisponíveis: ligue em Regras.</span>}
            <p className="aviso-info text-sm" aria-live="polite">
              {resumo.filter(Boolean).join(" · ")}.
            </p>
            {modalidade === "comodato" && !!c?.caucaoCentavos && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="pagouAgora" className="h-5 w-5 accent-verde" />O cliente pagou a caução agora
              </label>
            )}
            {modalidade === "aluguel" && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="pagouAgora" className="h-5 w-5 accent-verde" />
                Recebi o 1º mês agora (senão, fica 1 mês em aberto)
              </label>
            )}
          </fieldset>
        </>
      )}
      <div className="grid grid-cols-[110px_1fr] gap-2">
        <Numero nome="qtd" rotulo="Quantos" max={9999} />
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-semibold">Observação (opcional)</span>
          <input name="nota" maxLength={120} className="entrada" />
        </label>
      </div>
      <button className="botao-peq self-start" disabled={enviando}>
        Lançar
      </button>
      <Retorno estado={estado} />
    </form>
  );
}

/** Regras de comodato, aluguel e validade (cada loja decide): bloqueadas até tocar em "Editar regras". */
export function FormRegras({ r }: { r: RegrasCasco }) {
  const [estado, enviar, enviando] = useActionState(salvarRegras, {});
  const ed = useEdicao(estado);
  const [comodato, setComodato] = useState(!!r.comodato?.ativo);
  const [aluguel, setAluguel] = useState(!!r.aluguel?.ativo);
  return (
    <form key={ed.chave} onSubmit={enviarSemLimpar(enviar)} className="pilha">
      <fieldset disabled={!ed.editando} className="pilha">
        <label className="escolha items-start">
          <input type="checkbox" name="comodato" checked={comodato} onChange={(e) => setComodato(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-verde" />
          <span className="flex flex-col gap-0.5">
            <span className="font-semibold">Comodato (empréstimo grátis)</span>
            <span className="text-sm text-tinta-suave">O cliente sem casco pega o da loja emprestado e devolve depois.</span>
          </span>
        </label>
        {comodato && (
          <div className="grid gap-3 pl-2 sm:grid-cols-3">
            <Numero nome="comodatoLimite" rotulo="Limite por cliente" valor={r.comodato?.limitePorCliente} dica="Vazio = sem limite" max={99} />
            <Numero nome="comodatoPrazo" rotulo="Prazo para devolver (dias)" valor={r.comodato?.prazoDias} dica="Vazio = enquanto for cliente" max={365} />
            <Reais nome="comodatoCaucao" rotulo="Caução por casco (R$)" valor={r.comodato?.caucaoCentavos} dica="Vazio = sem caução" />
          </div>
        )}
        <label className="escolha items-start">
          <input type="checkbox" name="aluguel" checked={aluguel} onChange={(e) => setAluguel(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-verde" />
          <span className="flex flex-col gap-0.5">
            <span className="font-semibold">Aluguel mensal</span>
            <span className="text-sm text-tinta-suave">O cliente paga um valor por casco a cada mês enquanto estiver com ele.</span>
          </span>
        </label>
        {aluguel && (
          <div className="grid gap-3 pl-2 sm:grid-cols-2">
            <Reais nome="aluguelValor" rotulo="Valor por casco por mês (R$)" valor={r.aluguel?.valorMensalCentavos} />
            <Numero nome="aluguelLimite" rotulo="Limite por cliente" valor={r.aluguel?.limitePorCliente} dica="Vazio = sem limite" max={99} />
          </div>
        )}
        <fieldset className="pilha">
          <legend className="mb-1 text-sm font-semibold">Validade dos cascos nos locais</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="escolha items-start text-sm">
              <input type="radio" name="validade" value="lote" defaultChecked={r.validade !== "casco"} className="mt-1 accent-verde" />
              <span>
                <b className="block">Uma data por local</b>
                Mais simples: todos os cascos de um local com a mesma validade.
              </span>
            </label>
            <label className="escolha items-start text-sm">
              <input type="radio" name="validade" value="casco" defaultChecked={r.validade === "casco"} className="mt-1 accent-verde" />
              <span>
                <b className="block">Casco a casco</b>
                Mais controle: número, validade e estado de cada casco.
              </span>
            </label>
          </div>
          <Numero nome="avisoVencimento" rotulo="Avisar quantos dias antes de vencer" valor={r.avisoVencimentoDias ?? 30} dica="Vazio = não avisar" max={365} />
        </fieldset>
      </fieldset>
      <BotoesEdicao
        ed={{
          ...ed,
          cancelar: () => {
            setComodato(!!r.comodato?.ativo);
            setAluguel(!!r.aluguel?.ativo);
            ed.cancelar();
          },
        }}
        salvando={enviando}
        textoSalvar="Salvar regras"
        textoEditar="Editar regras"
      />
      <Retorno estado={estado} />
    </form>
  );
}

/** Novo local de cascos (empresa/cliente): com ou sem cobrança, seguindo as Regras. */
export function FormNovoLocal({
  clientes,
  porLote,
  regras,
}: {
  clientes: { id: string; nome: string | null; telefone: string; plano: string | null }[];
  porLote: boolean;
  regras: RegrasCasco;
}) {
  const [estado, enviar, enviando] = useActionState(novoLocal, {});
  const [cobranca, setCobranca] = useState<"gratis" | "aluguel">("gratis");
  const temAluguel = aluguelLigado(regras);
  if (!clientes.length) return <p className="text-sm text-tinta-suave">Nenhum cliente ainda. Depois do primeiro pedido de um cliente, ele aparece aqui.</p>;
  return (
    <form onSubmit={enviarSemLimpar(enviar)} className="pilha">
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-semibold">Cliente (empresa)</span>
        <select name="clienteId" className="entrada" defaultValue="">
          <option value="" disabled>
            Escolha o cliente
          </option>
          {clientes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome ?? "Cliente"} · {c.telefone.replace(/^(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3")}
              {c.plano ? ` · plano ${c.plano}` : ""}
            </option>
          ))}
        </select>
        <span className="text-tinta-suave">O cliente precisa ter feito um pedido ou assinado um plano na loja. Com plano, cada entrega do plano anota a troca.</span>
      </label>
      <div className="grid grid-cols-[1fr_110px] gap-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-semibold">Onde ficam</span>
          <input name="onde" maxLength={120} placeholder="Ex.: Recepção, bebedouro do 2º andar" className="entrada" />
        </label>
        <Numero nome="qtd" rotulo="Cascos" />
      </div>
      <fieldset className="pilha">
        <legend className="mb-1 text-sm font-semibold">Cobrança dos cascos</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="escolha items-center p-2.5 text-sm">
            <input type="radio" name="cobranca" value="gratis" checked={cobranca === "gratis"} onChange={() => setCobranca("gratis")} className="sr-only" />
            Sem cobrança (plano ou comodato)
          </label>
          <label className={`escolha items-center p-2.5 text-sm ${temAluguel ? "" : "opacity-50"}`}>
            <input type="radio" name="cobranca" value="aluguel" checked={cobranca === "aluguel"} disabled={!temAluguel} onChange={() => setCobranca("aluguel")} className="sr-only" />
            Aluguel{temAluguel ? ` (${brl(regras.aluguel!.valorMensalCentavos!)} por casco/mês)` : ""}
          </label>
        </div>
        {!temAluguel && <span className="text-xs text-tinta-suave">Para cobrar aluguel, ligue o aluguel e informe o valor em Regras.</span>}
        {cobranca === "aluguel" && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="pagouAgora" className="h-5 w-5 accent-verde" />
            Recebi o 1º mês agora (senão, fica 1 mês em aberto)
          </label>
        )}
      </fieldset>
      {porLote && (
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-semibold">Validade dos cascos (opcional)</span>
          <input name="validadeLote" type="date" className="entrada" />
        </label>
      )}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="noBebedouro" className="h-5 w-5 accent-verde" />O entregador coloca o galão no bebedouro
      </label>
      <button className="botao-peq self-start" disabled={enviando}>
        Cadastrar local
      </button>
      <Retorno estado={estado} />
    </form>
  );
}

/** Editar local (onde, quantos, estado e validade do lote): bloqueado até tocar em "Editar local". */
export function FormLocal({
  l,
  porLote,
}: {
  l: { id: string; onde: string; qtd: number; noBebedouro: boolean; validadeLote: string | null; estadoLote: string };
  porLote: boolean;
}) {
  const [estado, enviar, enviando] = useActionState(editarLocal, {});
  const ed = useEdicao(estado);
  return (
    <form key={ed.chave} onSubmit={enviarSemLimpar(enviar)} className="pilha">
      <input type="hidden" name="id" value={l.id} />
      <fieldset disabled={!ed.editando} className="pilha">
        <div className="grid grid-cols-[1fr_90px] gap-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-semibold">Onde ficam</span>
            <input name="onde" maxLength={120} defaultValue={l.onde} className="entrada disabled:bg-fundo" />
          </label>
          <Numero nome="qtd" rotulo="Cascos" valor={l.qtd} />
        </div>
        {porLote && (
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-semibold">Validade</span>
              <input name="validadeLote" type="date" defaultValue={l.validadeLote ?? ""} className="entrada disabled:bg-fundo" />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-semibold">Estado</span>
              <select name="estadoLote" defaultValue={l.estadoLote} className="entrada disabled:bg-fundo">
                {ESTADOS_CASCO.map(([v, r]) => (
                  <option key={v} value={v}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="noBebedouro" defaultChecked={l.noBebedouro} className="h-5 w-5 accent-verde" />O entregador coloca o galão no bebedouro
        </label>
      </fieldset>
      <BotoesEdicao ed={ed} salvando={enviando} textoSalvar="Salvar local" textoEditar="Editar local" pequeno />
      <Retorno estado={estado} />
    </form>
  );
}
