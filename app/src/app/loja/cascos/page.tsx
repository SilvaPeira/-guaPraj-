import type { Metadata } from "next";
import Link from "next/link";
import { exigirLoja } from "@/lib/loja";
import { formatarTelefone, linkWhatsApp } from "@/lib/telefone";
import { agoraLocal, diasEntre, somarDias } from "@/lib/tempo";
import { aluguelLigado, comodatoLigado, ESTADOS_CASCO, mesesDeAluguelEmAberto, NOME_MODALIDADE } from "@/lib/cascos";
import { clientesDaLoja, emprestimosAbertos, historicoCascos, locaisDaLoja, planosAtivosDaLoja, resumoCascos } from "@/lib/cascos-loja";
import { Topo, Vazio } from "@/components/ui";
import BotaoAjuda from "@/components/BotaoAjuda";
import { cobrar, devolver, receberMes, recolherLocal, removerCasco, salvarCasco } from "./actions";
import { FormLancar, FormLocal, FormNovoLocal, FormTotal } from "./Formularios";

export const metadata: Metadata = { title: "Cascos" };

const brl = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(2, 4)}`;
const NOME_ESTADO = Object.fromEntries(ESTADOS_CASCO) as Record<string, string>;

function Numero({ valor, rotulo, destaque = false }: { valor: number | string; rotulo: string; destaque?: boolean }) {
  return (
    <div className={`rounded-xl border p-3 ${destaque ? "border-verde bg-verde-claro" : "border-borda"}`}>
      <b className="font-titulo text-2xl">{valor}</b>
      <span className="block text-sm text-tinta-suave">{rotulo}</span>
    </div>
  );
}

export default async function Cascos() {
  const { loja, db } = await exigirLoja();
  const hoje = agoraLocal().data;
  const r = loja.regrasCasco ?? {};
  const porLote = r.validade !== "casco";
  const aviso = r.avisoVencimentoDias ?? null;
  const [resumo, emprestimos, locais, historico, clientes, planos] = await Promise.all([
    resumoCascos(db, loja),
    emprestimosAbertos(db, loja.id),
    locaisDaLoja(db, loja.id),
    historicoCascos(db, loja.id),
    clientesDaLoja(db, loja.id),
    planosAtivosDaLoja(db, loja.id),
  ]);
  // Para "Deixar cascos num local": clientes da loja, marcando quem tem plano mensal ativo.
  const clientesLocal = clientes.map((c) => {
    const p = planos.find((x) => x.clienteId === c.id);
    return { ...c, plano: p ? `${p.galoesMes} galões/mês` : null };
  });
  const vencidos = emprestimos.filter(({ e }) => e.prazo && e.prazo < hoje).length;
  const perto = (d: string | null) => !!d && aviso !== null && d <= somarDias(hoje, aviso);

  return (
    <>
      <Topo largo titulo="Cascos" subtitulo={loja.nome} voltar="/loja" acao={<BotaoAjuda slug="cascos" titulo="Controlar os cascos" />} />
      <main className="conteudo largo">
        {/* Onde estão os cascos */}
        <section className="cartao pilha" aria-labelledby="t-estoque">
          <h2 id="t-estoque" className="titulo-secao">
            Onde estão os cascos
          </h2>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            <Numero valor={resumo.total ?? "—"} rotulo="Total da loja" />
            <Numero valor={resumo.naLoja ?? "—"} rotulo="Na loja" destaque />
            <Numero valor={resumo.comClientes} rotulo="Com clientes" />
            <Numero valor={resumo.emLocais} rotulo="Em locais (empresas)" />
          </div>
          {resumo.naLoja !== null && resumo.naLoja < 0 && (
            <p className="aviso-erro text-sm">Há mais cascos fora do que o total informado. Confira o total da loja.</p>
          )}
          <FormTotal total={resumo.total} />
        </section>

        <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4">
          <section className="cartao pilha" aria-labelledby="t-lancar">
            <h2 id="t-lancar" className="titulo-secao">
              Lançar entrada, baixa ou empréstimo
            </h2>
            <FormLancar clientes={clientes} />
          </section>
          <section className="cartao pilha" aria-labelledby="t-novo-local">
            <h2 id="t-novo-local" className="titulo-secao">
              Deixar cascos num local
            </h2>
            <p className="text-sm text-tinta-suave">Empresa ou cliente que fica com cascos da loja no endereço dele (ex.: bebedouro da recepção).</p>
            <FormNovoLocal clientes={clientesLocal} porLote={porLote} />
          </section>
        </div>

        {/* Regras */}
        <Link href="/loja/cascos/regras" className="cartao flex items-center justify-between gap-2">
          <span>
            <b className="block">Regras de comodato, aluguel e validade</b>
            <span className="text-sm text-tinta-suave">
              {[comodatoLigado(r) ? "Comodato ligado" : null, aluguelLigado(r) ? `Aluguel ${brl(r.aluguel!.valorMensalCentavos!)}/mês` : null]
                .filter(Boolean)
                .join(" · ") || "Comodato e aluguel desligados"}
            </span>
          </span>
          <span aria-hidden="true">›</span>
        </Link>

        {/* Com clientes */}
        <section className="pilha" aria-labelledby="t-clientes">
          <h2 id="t-clientes" className="titulo-secao">
            Com clientes{vencidos > 0 && <span className="ml-2 rounded-full bg-terra px-2 py-0.5 text-xs text-white">{vencidos} com prazo vencido</span>}
          </h2>
          {emprestimos.length === 0 && <Vazio>Nenhum casco da loja com clientes.</Vazio>}
          <ul className="grade-cartoes">
            {emprestimos.map(({ e, nome, telefone }) => {
              const venceu = !!e.prazo && e.prazo < hoje;
              const emAberto = e.modalidade === "aluguel" ? mesesDeAluguelEmAberto(e.pagoAte, hoje) : 0;
              const msg = venceu
                ? `Olá! O prazo para devolver ${e.qtd} casco(s) da ${loja.nome} venceu em ${dm(e.prazo!)}. Podemos recolher?`
                : `Olá! Está com você ${e.qtd} casco(s) da ${loja.nome}. Podemos recolher na próxima entrega?`;
              return (
                <li key={e.id} className={`cartao pilha ${venceu || emAberto ? "border-terra" : ""}`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <b>{nome ?? "Cliente"}</b>
                      <p className="text-sm text-tinta-suave">
                        {e.qtd} casco(s) · {NOME_MODALIDADE[e.modalidade]} · há {diasEntre(e.inicio, hoje)} dia(s)
                      </p>
                    </div>
                    <a className="text-sm text-verde underline" href={linkWhatsApp(telefone, msg)} target="_blank" rel="noopener noreferrer">
                      {formatarTelefone(telefone)}
                    </a>
                  </div>
                  <ul className="text-sm">
                    {e.prazo && <li className={venceu ? "font-bold text-terra-esc" : ""}>{venceu ? `Prazo venceu em ${dm(e.prazo)}` : `Devolver até ${dm(e.prazo)}`}</li>}
                    {e.caucaoCentavos > 0 && <li>Caução paga: {brl(e.caucaoCentavos * e.qtd)}</li>}
                    {e.modalidade === "aluguel" && (
                      <li className={emAberto ? "font-bold text-terra-esc" : ""}>
                        Aluguel {brl((e.valorMensalCentavos ?? 0) * e.qtd)}/mês ·{" "}
                        {emAberto ? `${emAberto} mês(es) em aberto (${brl(emAberto * (e.valorMensalCentavos ?? 0) * e.qtd)})` : `pago até ${dm(e.pagoAte!)}`}
                      </li>
                    )}
                  </ul>
                  <div className="flex flex-wrap gap-2">
                    <form action={devolver}>
                      <input type="hidden" name="id" value={e.id} />
                      <input type="hidden" name="qtd" value="1" />
                      <button className="botao-peq-sec">Devolveu 1</button>
                    </form>
                    {e.qtd > 1 && (
                      <form action={devolver}>
                        <input type="hidden" name="id" value={e.id} />
                        <input type="hidden" name="qtd" value={e.qtd} />
                        <button className="botao-peq-sec">Devolveu todos</button>
                      </form>
                    )}
                    {e.modalidade === "aluguel" && (
                      <form action={receberMes}>
                        <input type="hidden" name="id" value={e.id} />
                        <button className="botao-peq">Recebi 1 mês</button>
                      </form>
                    )}
                    <form action={cobrar}>
                      <input type="hidden" name="id" value={e.id} />
                      <button className="botao-peq-perigo" aria-label={`Cobrar os cascos de ${nome ?? "cliente"} (não devolvidos)`}>
                        Cobrar casco
                      </button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Locais dos planos */}
        <section className="pilha" aria-labelledby="t-locais">
          <h2 id="t-locais" className="titulo-secao">
            Cascos em locais (empresas)
          </h2>
          {locais.length === 0 && <Vazio>Nenhum local com cascos da loja. Use “Deixar cascos num local” acima.</Vazio>}
          <p className="text-sm text-tinta-suave">
            Para o cliente com plano mensal: a loja deixa cascos no local, sem aluguel, e acompanha onde estão, o estado e a validade.
          </p>
          <ul className="grade-cartoes">
            {locais.map(({ l, nome, telefone, statusPlano, cascos }) => {
              const validades = porLote ? [l.validadeLote].filter(Boolean) : cascos.map((c) => c.validade).filter(Boolean);
              const vencendo = validades.filter((d) => perto(d!)).length;
              const ruins = porLote ? (l.estadoLote !== "bom" ? l.qtd : 0) : cascos.filter((c) => c.estado !== "bom").length;
              return (
                <li key={l.id} className={`cartao pilha ${l.recolherAte || vencendo || ruins ? "border-terra" : ""}`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <b>{nome ?? "Cliente"}</b>
                      <p className="text-sm text-tinta-suave">
                        {l.qtd} casco(s) · {l.onde}
                        {l.noBebedouro ? " · coloca no bebedouro" : ""}
                      </p>
                    </div>
                    <a className="text-sm text-verde underline" href={linkWhatsApp(telefone, `Olá! Aqui é da ${loja.nome}, sobre os cascos no seu local.`)} target="_blank" rel="noopener noreferrer">
                      {formatarTelefone(telefone)}
                    </a>
                  </div>
                  <ul className="text-sm">
                    {l.recolherAte && (
                      <li className="font-bold text-terra-esc">
                        Plano {statusPlano === "cancelada" ? "cancelado" : "encerrado"}: recolher até {dm(l.recolherAte)}
                      </li>
                    )}
                    {porLote && l.validadeLote && <li className={perto(l.validadeLote) ? "font-bold text-terra-esc" : ""}>Validade {dm(l.validadeLote)}</li>}
                    {porLote && <li className={l.estadoLote !== "bom" ? "font-bold text-terra-esc" : ""}>Estado: {NOME_ESTADO[l.estadoLote] ?? l.estadoLote}</li>}
                    {!porLote && vencendo > 0 && <li className="font-bold text-terra-esc">{vencendo} casco(s) vencendo ou vencidos</li>}
                    {!porLote && ruins > 0 && <li className="font-bold text-terra-esc">{ruins} casco(s) para trocar (estado)</li>}
                    <li>{l.ultimaTrocaEm ? `Última troca em ${l.ultimaTrocaEm.toLocaleDateString("pt-BR", { timeZone: "America/Belem" })}` : "Nenhuma troca registrada ainda"}</li>
                  </ul>
                  {!porLote && (
                    <details>
                      <summary className="cursor-pointer text-sm font-semibold text-verde">Cascos um a um ({cascos.length})</summary>
                      <ul className="mt-2 pilha">
                        {cascos.map((c) => (
                          <li key={c.id} className="flex flex-wrap items-end gap-2">
                            <form action={salvarCasco} className="flex flex-wrap items-end gap-2">
                              <input type="hidden" name="localId" value={l.id} />
                              <input type="hidden" name="cascoId" value={c.id} />
                              <input name="codigo" defaultValue={c.codigo ?? ""} placeholder="Nº" aria-label="Número do casco" className="entrada w-20" />
                              <input name="validade" type="date" defaultValue={c.validade ?? ""} aria-label="Validade" className={`entrada w-40 ${perto(c.validade) ? "border-terra" : ""}`} />
                              <select name="estado" defaultValue={c.estado} aria-label="Estado" className="entrada w-32">
                                {ESTADOS_CASCO.map(([v, n]) => (
                                  <option key={v} value={v}>
                                    {n}
                                  </option>
                                ))}
                              </select>
                              <button className="botao-peq-sec">Salvar</button>
                            </form>
                            <form action={removerCasco}>
                              <input type="hidden" name="localId" value={l.id} />
                              <input type="hidden" name="cascoId" value={c.id} />
                              <button className="link-texto text-sm">Tirar</button>
                            </form>
                          </li>
                        ))}
                        <li>
                          <form action={salvarCasco} className="flex flex-wrap items-end gap-2">
                            <input type="hidden" name="localId" value={l.id} />
                            <input name="codigo" placeholder="Nº" aria-label="Número do novo casco" className="entrada w-20" />
                            <input name="validade" type="date" aria-label="Validade do novo casco" className="entrada w-40" />
                            <input type="hidden" name="estado" value="bom" />
                            <button className="botao-peq">Adicionar casco</button>
                          </form>
                        </li>
                      </ul>
                    </details>
                  )}
                  <details>
                    <summary className="cursor-pointer text-sm font-semibold text-verde">Editar local</summary>
                    <div className="mt-2">
                      <FormLocal l={l} porLote={porLote} />
                    </div>
                  </details>
                  <form action={recolherLocal}>
                    <input type="hidden" name="id" value={l.id} />
                    <button className="botao-peq-sec">Recolhi os cascos</button>
                  </form>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Histórico */}
        <section className="cartao pilha" aria-labelledby="t-hist">
          <h2 id="t-hist" className="titulo-secao">
            Histórico
          </h2>
          {historico.length === 0 ? (
            <p className="text-sm text-tinta-suave">Nenhum movimento ainda.</p>
          ) : (
            <ul className="divide-y divide-borda text-sm">
              {historico.map(({ m, nome }) => (
                <li key={m.id} className="flex justify-between gap-3 py-2">
                  <span>
                    {m.nota ?? "Movimento"}
                    {nome ? ` · ${nome}` : ""}
                  </span>
                  <span className="shrink-0 text-tinta-suave">{m.criadoEm.toLocaleDateString("pt-BR", { timeZone: "America/Belem" })}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}
