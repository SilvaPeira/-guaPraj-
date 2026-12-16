import type { Metadata } from "next";
import Link from "next/link";
import { exigirLoja } from "@/lib/loja";
import { distribuicaoNotas, listarAvaliacoes, type FiltroAvaliacoes } from "@/lib/avaliacoes";
import { formatarTelefone, linkWhatsApp } from "@/lib/telefone";
import { Topo, Vazio } from "@/components/ui";
import Resposta from "./Resposta";

export const metadata: Metadata = { title: "Avaliações" };

const ehData = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const COR = "#f2a65a";

export default async function Avaliacoes({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { loja } = await exigirLoja();
  const sp = await searchParams;
  const nota = Number(sp.nota);
  const filtro: FiltroAvaliacoes = {
    nota: Number.isInteger(nota) && nota >= 1 && nota <= 5 ? nota : undefined,
    semResposta: sp.semResposta === "1",
    de: ehData(sp.de) ? sp.de : undefined,
    ate: ehData(sp.ate) ? sp.ate : undefined,
  };
  const [dist, lista] = await Promise.all([distribuicaoNotas(loja.id), listarAvaliacoes(loja.id, filtro)]);
  const maior = Math.max(1, ...dist.porNota.slice(1));
  // Monta o link de um filtro mantendo o período escolhido.
  const link = (extra: Record<string, string>) => {
    const q = new URLSearchParams({ ...(filtro.de ? { de: filtro.de } : {}), ...(filtro.ate ? { ate: filtro.ate } : {}), ...extra });
    const s = q.toString();
    return s ? `/loja/avaliacoes?${s}` : "/loja/avaliacoes";
  };
  const filtros = [
    { rotulo: "Todas", href: link({}), ativo: !filtro.nota && !filtro.semResposta },
    { rotulo: `Sem resposta (${dist.semResposta})`, href: link({ semResposta: "1" }), ativo: !!filtro.semResposta },
    ...[5, 4, 3, 2, 1].map((n) => ({ rotulo: `${n} ★`, href: link({ nota: String(n) }), ativo: filtro.nota === n })),
  ];

  return (
    <>
      <Topo largo titulo="Avaliações" subtitulo={loja.nome} voltar="/loja" />
      <main className="conteudo largo">
        <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[320px_1fr] lg:items-start lg:gap-4">
          {/* Resumo */}
          <section className="cartao pilha" aria-labelledby="t-resumo">
            <h2 id="t-resumo" className="titulo-secao">
              Nota da loja
            </h2>
            {dist.total === 0 ? (
              <p className="text-sm text-tinta-suave">Ainda sem avaliações. Elas aparecem depois que os clientes recebem os pedidos.</p>
            ) : (
              <>
                <p>
                  <b className="font-titulo text-4xl">{dist.media.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</b>
                  <span className="ml-2 text-xl" style={{ color: COR }} aria-hidden="true">
                    ★
                  </span>
                  <span className="block text-sm text-tinta-suave">{dist.total} avaliação(ões)</span>
                </p>
                <ul className="pilha gap-1.5" aria-label="Avaliações por nota">
                  {[5, 4, 3, 2, 1].map((n) => (
                    <li key={n}>
                      <Link href={link({ nota: String(n) })} className="flex items-center gap-2 text-sm" aria-label={`${n} estrelas: ${dist.porNota[n]}`}>
                        <span className="w-8 shrink-0">{n} ★</span>
                        <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-fundo">
                          <span className="block h-full rounded-full" style={{ width: `${(dist.porNota[n] / maior) * 100}%`, background: COR }} />
                        </span>
                        <span className="w-8 shrink-0 text-right text-tinta-suave">{dist.porNota[n]}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <form action="/loja/avaliacoes" className="pilha border-t border-borda pt-3" aria-label="Período das avaliações">
              <b className="text-sm">Período do pedido</b>
              <div className="grid grid-cols-2 gap-2">
                <label className="campo">
                  De
                  <input className="entrada" type="date" name="de" defaultValue={filtro.de ?? ""} />
                </label>
                <label className="campo">
                  Até
                  <input className="entrada" type="date" name="ate" defaultValue={filtro.ate ?? ""} />
                </label>
              </div>
              {filtro.nota && <input type="hidden" name="nota" value={filtro.nota} />}
              {filtro.semResposta && <input type="hidden" name="semResposta" value="1" />}
              <div className="flex gap-2">
                <button className="botao-peq">Filtrar</button>
                {(filtro.de || filtro.ate) && (
                  <Link href="/loja/avaliacoes" className="botao-peq-sec">
                    Limpar
                  </Link>
                )}
              </div>
            </form>
          </section>

          {/* Lista */}
          <section className="pilha" aria-labelledby="t-lista">
            <h2 id="t-lista" className="sr-only">
              Avaliações
            </h2>
            <nav className="flex flex-wrap gap-2" aria-label="Filtrar avaliações">
              {filtros.map((f) => (
                <Link
                  key={f.rotulo}
                  href={f.href}
                  aria-current={f.ativo ? "page" : undefined}
                  className={`chip ${f.ativo ? "border-verde bg-verde text-white" : ""}`}
                >
                  {f.rotulo}
                </Link>
              ))}
            </nav>
            {lista.length === 0 && <Vazio>Nenhuma avaliação com esse filtro.</Vazio>}
            <ul className="grade-cartoes">
              {lista.map((a) => {
                const nome = a.telefone.startsWith("excluido:") ? "Conta excluída" : (a.cliente ?? "Cliente");
                return (
                  <li key={a.pedidoId} className={`cartao pilha ${(a.nota ?? 0) <= 2 && !a.respostaLoja ? "border-terra" : ""}`}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="text-lg" style={{ color: COR }} aria-label={`${a.nota} de 5 estrelas`}>
                          {"★".repeat(a.nota ?? 0)}
                          <span style={{ color: "var(--color-borda2)" }}>{"★".repeat(5 - (a.nota ?? 0))}</span>
                        </span>
                        <p className="text-sm text-tinta-suave">
                          <b className="text-tinta">{nome}</b> · pedido #{a.numero} de {dm(a.data)}
                          {a.avaliadoEm ? ` · avaliado em ${a.avaliadoEm.toLocaleDateString("pt-BR", { timeZone: "America/Belem" })}` : ""}
                        </p>
                      </div>
                      {!a.telefone.startsWith("excluido:") && (
                        <a
                          className="text-sm text-verde underline"
                          href={linkWhatsApp(a.telefone, `Olá, ${a.cliente ?? ""}! Aqui é da ${loja.nome}, sobre a sua avaliação do pedido #${a.numero}.`)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {formatarTelefone(a.telefone)}
                        </a>
                      )}
                    </div>
                    {a.comentario ? <p>“{a.comentario}”</p> : <p className="text-sm text-tinta-suave">Sem comentário.</p>}
                    <Resposta pedidoId={a.pedidoId} resposta={a.respostaLoja} cliente={nome} />
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </main>
    </>
  );
}
