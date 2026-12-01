// Selo amarelo de melhor preço ("17% mais barato"), igual na tela inicial e na lista do cliente.

export type Oferta = { pct: number; texto: string };

/** Classes do cartão destacado (borda amarela com brilho). */
export const CARTAO_OFERTA = "border-2 border-oferta shadow-[0_6px_24px_-10px_rgba(251,191,36,.7)]";

export function SelosOferta({ ofertas }: { ofertas: Oferta[] }) {
  return (
    <>
      {ofertas.map((o) => (
        <div key={o.texto} className="mb-2 flex items-center gap-3 rounded-2xl bg-oferta-claro p-2">
          <span className="flex w-[92px] flex-none flex-col items-center justify-center rounded-xl bg-oferta px-2 py-1.5 text-oferta-esc">
            <b className="text-[22px] leading-none">{o.pct >= 1 ? `${o.pct}%` : "★"}</b>
            <span className="whitespace-nowrap text-[10px] font-extrabold uppercase tracking-wide">{o.pct >= 1 ? "mais barato" : "menor preço"}</span>
          </span>
          <span className="text-sm font-bold leading-snug text-oferta-esc">
            ★ {o.texto}
            {o.pct >= 1 && <span className="block text-xs font-semibold">que a média das outras distribuidoras</span>}
          </span>
        </div>
      ))}
    </>
  );
}

/** Ofertas de uma loja a partir dos destaques calculados (plano primeiro). */
export function ofertasDa<L>(item: L, destaque: { avulso: Map<L, number>; plano: Map<L, number> }, galoes: number): Oferta[] {
  const r: Oferta[] = [];
  if (destaque.plano.has(item)) r.push({ pct: destaque.plano.get(item)!, texto: `Plano mais barato para ${galoes} galões` });
  if (destaque.avulso.has(item)) r.push({ pct: destaque.avulso.get(item)!, texto: "Galão avulso mais barato" });
  return r;
}
