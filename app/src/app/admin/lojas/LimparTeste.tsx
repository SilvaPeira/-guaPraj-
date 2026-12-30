"use client";

import { useActionState } from "react";
import { enviarSemLimpar } from "@/lib/formulario";
import { limparTeste, type EstadoLimpeza } from "../actions";

/** Admin: zera o faturamento e o plano de uma loja de teste. Mostra antes o que vai ser apagado. */
export default function LimparTeste({ lojaId, mensalidades, pedidos, assinaturas }: { lojaId: string; mensalidades: number; pedidos: number; assinaturas: number }) {
  const [estado, enviar, enviando] = useActionState<EstadoLimpeza, FormData>(limparTeste, {});
  return (
    <details className="rounded-xl bg-cinza-claro p-3">
      <summary className="cursor-pointer font-semibold">🧹 Limpar dados de teste</summary>
      <form onSubmit={enviarSemLimpar(enviar)} className="pilha mt-3">
        <input type="hidden" name="lojaId" value={lojaId} />
        <p className="text-sm">
          Apaga {mensalidades} mensalidade(s) e tira o plano AJTech, o desconto e o período grátis desta loja. Ela <b>sai do ar</b> até você ativar um
          plano de novo. O catálogo, os planos de galões e as contas ficam.
        </p>
        <label className="escolha items-start">
          <input type="checkbox" name="comPedidos" className="mt-1 h-5 w-5 shrink-0 accent-verde" />
          <span className="text-sm">
            Apagar também {pedidos} pedido(s) e {assinaturas} assinatura(s) de clientes, com o financeiro e o movimento de cascos.
          </span>
        </label>
        <label className="escolha items-start">
          <input type="checkbox" name="confirmo" className="mt-1 h-5 w-5 shrink-0 accent-verde" />
          <span className="text-sm">Entendi que não dá para desfazer.</span>
        </label>
        <button className="botao-peq-perigo" disabled={enviando}>
          {enviando ? "Limpando…" : "Limpar esta loja"}
        </button>
        {estado.erro && <p role="alert" className="aviso-erro text-sm">{estado.erro}</p>}
        {estado.ok && <p role="status" className="aviso-ok text-sm">{estado.ok}</p>}
      </form>
    </details>
  );
}
