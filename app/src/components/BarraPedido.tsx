"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type Acompanhamento = {
  id: string;
  numero: number;
  lojaNome: string;
  modo: "entrega" | "retirada";
  status: string;
  rotulo: string;
  etapa: number;
  etapas: string[];
  previsao: string;
};

const INTERVALO = 25_000;

/** Barra de progresso em etapas: ●━━●━━●━━○ */
export function Progresso({ etapa, etapas, grande = false }: { etapa: number; etapas: string[]; grande?: boolean }) {
  return (
    <div className="flex flex-col gap-1" role="img" aria-label={`Etapa ${etapa} de ${etapas.length}: ${etapas[etapa - 1] ?? ""}`}>
      <div className="flex gap-1">
        {etapas.map((_, i) => (
          <span key={i} className={`${grande ? "h-2" : "h-1.5"} flex-1 rounded-full ${i < etapa ? "bg-verde" : "bg-borda2"} ${i === etapa - 1 && etapa < etapas.length ? "animate-pulse" : ""}`} />
        ))}
      </div>
      {grande && (
        <div className="flex justify-between text-[11px] font-semibold text-tinta-suave">
          {etapas.map((e, i) => (
            <span key={e} className={i < etapa ? "text-verde" : ""}>
              {e}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

const ICONE: Record<string, string> = { recebido: "🧾", confirmado: "✅", separacao: "📦", saiu: "🚚", chegou: "🏠", pronto_retirada: "📦" };

/**
 * Barra de status do pedido em andamento, no topo de todas as telas do cliente (como nos apps
 * de entrega). Atualiza sozinha enquanto o app está aberto; some quando o pedido termina.
 */
export default function BarraPedido() {
  const caminho = usePathname();
  const [pedidos, setPedidos] = useState<Acompanhamento[]>([]);

  const atualizar = useCallback(async () => {
    try {
      const r = await fetch("/api/acompanhamento", { cache: "no-store" });
      if (r.ok) setPedidos(((await r.json()) as { pedidos: Acompanhamento[] }).pedidos);
    } catch {
      // Sem internet: mantém o último status.
    }
  }, []);

  useEffect(() => {
    // Primeira consulta logo ao abrir; depois, a cada 25 s, só com o app visível.
    const primeira = setTimeout(atualizar, 0);
    const t = setInterval(() => document.visibilityState === "visible" && atualizar(), INTERVALO);
    const aoVoltar = () => document.visibilityState === "visible" && atualizar();
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      clearTimeout(primeira);
      clearInterval(t);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, [atualizar, caminho]);

  // Na tela do próprio pedido, a barra seria repetida.
  const visiveis = pedidos.filter((p) => caminho !== `/pedidos/${p.id}`);
  if (!visiveis.length) return null;
  const p = visiveis[0];
  return (
    <div className="sticky top-0 z-30 px-3 pt-2 lg:px-6">
      <Link
        href={`/pedidos/${p.id}`}
        className="mx-auto flex max-w-xl flex-col gap-2 rounded-2xl border border-borda bg-white px-4 py-3 shadow-[0_6px_20px_rgba(26,79,196,.14)] lg:max-w-3xl"
        aria-label={`Pedido #${p.numero}: ${p.rotulo}, ${p.previsao}. Ver o pedido`}
      >
        <span className="flex items-center gap-3">
          <span className="text-2xl" aria-hidden="true">
            {ICONE[p.status] ?? "💧"}
          </span>
          <span className="min-w-0 flex-1">
            <b className="block truncate text-[15px]">
              {p.rotulo} · <span className="font-normal text-tinta-suave">#{p.numero}</span>
            </b>
            <span className="block truncate text-sm text-tinta-suave">
              {p.lojaNome} · {p.previsao}
            </span>
          </span>
          {visiveis.length > 1 && <span className="selo selo-cinza flex-none">+{visiveis.length - 1}</span>}
          <span aria-hidden="true">›</span>
        </span>
        <Progresso etapa={p.etapa} etapas={p.etapas} />
      </Link>
    </div>
  );
}
