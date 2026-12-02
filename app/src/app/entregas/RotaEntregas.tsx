"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export type ParadaRota = { id: string; numero: number; cliente: string; endereco: string; bairro: string; horario: string };

/**
 * Rota do dia do entregador: a ordem das paradas e o botão que abre no Google Maps.
 * "Atualizar rota" busca as entregas de novo (pedidos novos entram, entregues saem) e refaz a ordem.
 */
export default function RotaEntregas({ paradas, links, geradaAs }: { paradas: ParadaRota[]; links: string[]; geradaAs: string }) {
  const router = useRouter();
  const [atualizando, iniciar] = useTransition();
  const [aberta, setAberta] = useState(false);

  return (
    <section className="cartao-elevado pilha" aria-label="Rota de entregas">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <b className="font-titulo text-lg">Rota de hoje</b>
          <p className="text-sm text-tinta-suave">
            {paradas.length ? `${paradas.length} parada(s) · montada às ${geradaAs}` : "Nenhuma entrega confirmada para fazer agora."}
          </p>
        </div>
        <button type="button" className="botao-peq-sec" disabled={atualizando} onClick={() => iniciar(() => router.refresh())}>
          {atualizando ? "Atualizando…" : "Atualizar rota"}
        </button>
      </div>

      {paradas.length > 0 && (
        <>
          <div className="flex flex-wrap gap-2">
            {links.map((l, i) => (
              <a key={l} href={l} target="_blank" rel="noopener noreferrer" className="botao">
                {links.length > 1 ? `Abrir rota · parte ${i + 1}` : "Abrir rota no Google Maps"}
              </a>
            ))}
          </div>
          <button type="button" className="link-texto self-start text-sm" aria-expanded={aberta} onClick={() => setAberta((v) => !v)}>
            {aberta ? "Esconder a ordem das paradas" : "Ver a ordem das paradas"}
          </button>
          {aberta && (
            <ol className="pilha text-sm">
              {paradas.map((p, i) => (
                <li key={p.id} className="flex gap-2">
                  <b className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-verde text-xs text-white">{i + 1}</b>
                  <span>
                    <b>{p.cliente}</b> · #{p.numero} · {p.horario}
                    <br />
                    <span className="text-tinta-suave">
                      {p.endereco} — {p.bairro}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          )}
          <p className="text-xs text-tinta-suave">
            A ordem segue o horário combinado com cada cliente e, no mesmo horário, a parada mais perto da anterior. Entrou entrega nova? Toque em
            “Atualizar rota”.
          </p>
        </>
      )}
    </section>
  );
}
