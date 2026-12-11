import Link from "next/link";
import type { Passo } from "@/lib/primeiros-passos";
import { esconderGuia } from "@/app/loja/guia-actions";

/** Guia do Início da loja: lista de passos que se marcam sozinhos, com o próximo passo em destaque. */
export default function PrimeirosPassos({ passos }: { passos: Passo[] }) {
  const feitos = passos.filter((p) => p.feito).length;
  const proximo = passos.find((p) => !p.feito);
  const pct = Math.round((feitos / passos.length) * 100);

  if (!proximo) {
    return (
      <section id="primeiros-passos" className="cartao-elevado pilha border-2 border-sucesso" aria-label="Primeiros passos">
        <b className="font-titulo text-lg text-sucesso">🎉 Tudo pronto! Sua loja já vende pelo app.</b>
        <p className="text-sm text-tinta-suave">
          Você concluiu os primeiros passos: catálogo, planos, divulgação, o primeiro pedido e a primeira assinatura. Continue mandando o seu link para
          os clientes que ainda pedem pelo WhatsApp.
        </p>
        <div className="flex flex-wrap gap-2">
          <Link href="/loja/divulgar" className="botao-peq">
            Divulgar mais
          </Link>
          <form action={esconderGuia}>
            <button className="botao-peq-sec">Fechar guia</button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <section id="primeiros-passos" className="cartao-elevado pilha" aria-label="Primeiros passos">
      <div className="flex items-start justify-between gap-2">
        <div>
          <b className="font-titulo text-lg">Primeiros passos</b>
          <p className="text-sm text-tinta-suave">Do cadastro até vender o primeiro plano pelo app.</p>
        </div>
        <span className="selo selo-verde flex-none">
          {feitos} de {passos.length}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-cinza-claro" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso">
        <div className="h-full rounded-full bg-verde" style={{ width: `${pct}%` }} />
      </div>

      <ol className="flex flex-col gap-1">
        {passos.map((p, i) => {
          const atual = p.id === proximo.id;
          return (
            <li key={p.id} className={atual ? "rounded-xl border-2 border-verde bg-verde-claro p-3" : "flex items-center gap-3 px-1 py-1.5"}>
              {atual ? (
                <div className="pilha gap-2">
                  <span className="flex items-center gap-3">
                    <Marcador numero={i + 1} feito={false} atual />
                    <b>{p.titulo}</b>
                  </span>
                  <p className="text-sm text-tinta-suave">{p.texto}</p>
                  <Link href={p.href} className="botao-peq self-start">
                    {p.acao}
                  </Link>
                </div>
              ) : (
                <>
                  <Marcador numero={i + 1} feito={p.feito} />
                  {p.feito ? (
                    <span className="text-sm text-tinta-suave line-through">{p.titulo}</span>
                  ) : (
                    <Link href={p.href} className="text-sm font-semibold hover:text-verde">
                      {p.titulo}
                    </Link>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-borda pt-3">
        <span className="flex flex-wrap gap-x-4 gap-y-1">
          <Link href="/loja/ajuda" className="link-texto text-sm">
            Aprenda a usar
          </Link>
          <Link href="/loja/divulgar" className="link-texto text-sm">
            Trazer clientes do WhatsApp
          </Link>
        </span>
        <form action={esconderGuia}>
          <button className="text-sm text-tinta-suave underline">Esconder guia</button>
        </form>
      </div>
    </section>
  );
}

function Marcador({ numero, feito, atual }: { numero: number; feito: boolean; atual?: boolean }) {
  if (feito) {
    return (
      <span className="flex size-6 flex-none items-center justify-center rounded-full bg-sucesso text-white" aria-label="Concluído">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 12l5 5L20 7" />
        </svg>
      </span>
    );
  }
  return (
    <span
      className={`flex size-6 flex-none items-center justify-center rounded-full text-xs font-bold ${atual ? "bg-verde text-white" : "border border-borda2 text-tinta-suave"}`}
      aria-label={`Passo ${numero}`}
    >
      {numero}
    </span>
  );
}
