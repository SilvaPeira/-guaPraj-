"use client";

import { useActionState, useState } from "react";
import { enviarSemLimpar } from "@/lib/formulario";
import { ESTADOS_CASCO, type RegrasCasco } from "@/lib/cascos";
import { editarLocal, lancar, novoLocal, salvarRegras, salvarTotal, type EstadoForm } from "./actions";

const reais = (c: number | null | undefined) => (c ? (c / 100).toFixed(2).replace(".", ",") : "");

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
      <input name={nome} type="number" inputMode="numeric" min={min} max={max} defaultValue={valor ?? ""} className="entrada" />
      {dica && <span className="text-tinta-suave">{dica}</span>}
    </label>
  );
}

function Reais({ nome, rotulo, valor, dica }: { nome: string; rotulo: string; valor?: number | null; dica?: string }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-semibold">{rotulo}</span>
      <input name={nome} inputMode="decimal" placeholder="0,00" defaultValue={reais(valor)} className="entrada" />
      {dica && <span className="text-tinta-suave">{dica}</span>}
    </label>
  );
}

/** Total de cascos da loja. */
export function FormTotal({ total }: { total: number | null }) {
  const [estado, enviar, enviando] = useActionState(salvarTotal, {});
  return (
    <form onSubmit={enviarSemLimpar(enviar)} className="pilha">
      <div className="flex items-end gap-2">
        <label className="flex flex-1 flex-col gap-1 text-sm">
          <span className="font-semibold">Quantos cascos a loja tem ao todo?</span>
          <input name="total" type="number" inputMode="numeric" min={0} defaultValue={total ?? ""} className="entrada" placeholder="Ex.: 120" />
        </label>
        <button className="botao-peq" disabled={enviando}>
          Salvar
        </button>
      </div>
      <Retorno estado={estado} />
    </form>
  );
}

/** Lançamento manual: comprou, deu baixa, emprestou fora de um pedido. */
export function FormLancar({ clientes }: { clientes: { id: string; nome: string | null }[] }) {
  const [estado, enviar, enviando] = useActionState(lancar, {});
  const [tipo, setTipo] = useState("compra");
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
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-semibold">Cliente</span>
            <select name="clienteId" className="entrada" defaultValue="">
              <option value="" disabled>
                Escolha
              </option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome ?? "Cliente"}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-semibold">Como</span>
            <select name="modalidade" className="entrada" defaultValue="comodato">
              <option value="comodato">Comodato (empréstimo)</option>
              <option value="pendente">Ficou devendo na troca</option>
            </select>
          </label>
        </div>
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

/** Regras de comodato, aluguel e validade (cada loja decide). */
export function FormRegras({ r }: { r: RegrasCasco }) {
  const [estado, enviar, enviando] = useActionState(salvarRegras, {});
  const [comodato, setComodato] = useState(!!r.comodato?.ativo);
  const [aluguel, setAluguel] = useState(!!r.aluguel?.ativo);
  return (
    <form onSubmit={enviarSemLimpar(enviar)} className="pilha">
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
        <legend className="mb-1 text-sm font-semibold">Validade dos cascos nos locais dos planos</legend>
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
      <button className="botao" disabled={enviando}>
        Salvar regras
      </button>
      <Retorno estado={estado} />
    </form>
  );
}

/** Novo local de cascos (empresa com plano). */
export function FormNovoLocal({ clientes, porLote }: { clientes: { id: string; nome: string | null; telefone: string; plano: string | null }[]; porLote: boolean }) {
  const [estado, enviar, enviando] = useActionState(novoLocal, {});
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
        <span className="text-tinta-suave">Com plano mensal: sem aluguel, e cada entrega do plano anota a troca. O cliente precisa ter feito um pedido ou assinado um plano na loja.</span>
      </label>
      <div className="grid grid-cols-[1fr_110px] gap-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-semibold">Onde ficam</span>
          <input name="onde" maxLength={120} placeholder="Ex.: Recepção, bebedouro do 2º andar" className="entrada" />
        </label>
        <Numero nome="qtd" rotulo="Cascos" />
      </div>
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

/** Editar local: onde, quantos, estado e validade do lote. */
export function FormLocal({
  l,
  porLote,
}: {
  l: { id: string; onde: string; qtd: number; noBebedouro: boolean; validadeLote: string | null; estadoLote: string };
  porLote: boolean;
}) {
  const [estado, enviar, enviando] = useActionState(editarLocal, {});
  return (
    <form onSubmit={enviarSemLimpar(enviar)} className="pilha">
      <input type="hidden" name="id" value={l.id} />
      <div className="grid grid-cols-[1fr_90px] gap-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-semibold">Onde ficam</span>
          <input name="onde" maxLength={120} defaultValue={l.onde} className="entrada" />
        </label>
        <Numero nome="qtd" rotulo="Cascos" valor={l.qtd} />
      </div>
      {porLote && (
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-semibold">Validade</span>
            <input name="validadeLote" type="date" defaultValue={l.validadeLote ?? ""} className="entrada" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-semibold">Estado</span>
            <select name="estadoLote" defaultValue={l.estadoLote} className="entrada">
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
      <button className="botao-peq-sec self-start" disabled={enviando}>
        Salvar local
      </button>
      <Retorno estado={estado} />
    </form>
  );
}
