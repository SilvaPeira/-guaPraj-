import type { Metadata } from "next";
import Link from "next/link";
import { count, desc, eq, inArray, isNull } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { Topo, Vazio } from "@/components/ui";
import { calcularSituacao, listarPlanosApp } from "@/lib/planos-app";
import { agoraLocal } from "@/lib/tempo";
import { formatarReais } from "@/lib/validacao";
import { formatarTelefone, linkWhatsApp } from "@/lib/telefone";
import { ativarPlanoLoja, mudarStatusLoja, ocultarLoja } from "../actions";
import { entrarNaLoja } from "../suporte-actions";
import { passosDaLoja } from "@/lib/primeiros-passos";
import BeneficioLoja from "./BeneficioLoja";
import BotaoMensalidade from "./BotaoMensalidade";
import PlanoDaLoja from "./PlanoDaLoja";
import LimparTeste from "./LimparTeste";
import { ehLojaDeTeste, resumosTeste } from "@/lib/limpar-teste";
import { documentoDaLoja } from "@/lib/documento";

export const metadata: Metadata = { title: "Distribuidoras" };

const ROTULO = { pendente: "Em análise", aprovada: "Aprovada", suspensa: "Suspensa" } as const;
const COR = { pendente: "selo-terra", aprovada: "selo-verde", suspensa: "selo-cinza" } as const;
const FILTROS = [
  ["todas", "Todas"],
  ["pendente", "Em análise"],
  ["aprovada", "Aprovadas"],
  ["suspensa", "Suspensas"],
] as const;
const dataBr = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

export default async function Lojas({ searchParams }: PageProps<"/admin/lojas">) {
  const sp = await searchParams;
  const filtro = FILTROS.some(([k]) => k === sp.status) ? (sp.status as string) : "todas";
  const busca = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const ver = typeof sp.ver === "string" ? sp.ver : null;
  const db = await getDb();
  const hoje = agoraLocal().data;

  const [linhas, planosApp, assinantes, devidos, resumos] = await Promise.all([
    db
      .select({ loja: schema.lojas, dono: { nome: schema.usuarios.nome, telefone: schema.usuarios.telefone } })
      .from(schema.lojas)
      .innerJoin(schema.usuarios, eq(schema.usuarios.id, schema.lojas.donoId))
      .orderBy(desc(schema.lojas.criadoEm)),
    listarPlanosApp(),
    db
      .select({ lojaId: schema.assinaturas.lojaId, n: count() })
      .from(schema.assinaturas)
      .where(inArray(schema.assinaturas.status, ["ativa", "pausada"]))
      .groupBy(schema.assinaturas.lojaId),
    db
      .select({ id: schema.adicionaisAssinantes.id, lojaId: schema.adicionaisAssinantes.lojaId, valor: schema.adicionaisAssinantes.valorCentavos })
      .from(schema.adicionaisAssinantes)
      .where(isNull(schema.adicionaisAssinantes.pagoEm)),
    resumosTeste(),
  ]);
  const nAssinantes = new Map(assinantes.map((a) => [a.lojaId, a.n]));
  const lista = linhas.filter(({ loja, dono }) => {
    if (ver) return loja.id === ver;
    if (filtro !== "todas" && loja.status !== filtro) return false;
    if (!busca) return true;
    return [loja.nome, loja.bairro, loja.cidade, loja.documento, loja.telefone, dono.nome ?? ""].some((t) => t.toLowerCase().includes(busca));
  });
  // Em que passo do guia "Primeiros passos" cada loja parou (para o admin ligar e ajudar).
  const guias = new Map(await Promise.all(lista.map(async ({ loja }) => [loja.id, await passosDaLoja(db, loja)] as const)));

  return (
    <>
      <Topo largo titulo="Distribuidoras" subtitulo={`${linhas.length} cadastrada(s)`} voltar={ver ? "/admin/lojas" : "/admin"} />
      <main className="conteudo largo">
        {!ver && (
          <>
            <div className="contents lg:flex lg:items-center lg:gap-4">
            <form className="flex gap-2 lg:flex-1">
              {filtro !== "todas" && <input type="hidden" name="status" value={filtro} />}
              <input className="entrada min-h-11 flex-1" name="q" defaultValue={busca} placeholder="Buscar por nome, bairro, CNPJ, telefone" />
              <button className="botao-peq-sec">Buscar</button>
            </form>
            <nav className="flex gap-2 overflow-x-auto" aria-label="Filtro">
              {FILTROS.map(([k, rot]) => (
                <Link key={k} href={k === "todas" ? "/admin/lojas" : `/admin/lojas?status=${k}`} className={filtro === k ? "botao-peq" : "botao-peq-sec"}>
                  {rot}
                </Link>
              ))}
            </nav>
            </div>
          </>
        )}

        {lista.length === 0 && <Vazio>Nenhuma distribuidora aqui.</Vazio>}
        <div className={ver ? "pilha" : "grade-cartoes"}>
        {lista.map(({ loja, dono }) => {
          const s = calcularSituacao(loja, planosApp, hoje);
          const adicionais = devidos.filter((d) => d.lojaId === loja.id);
          const valorAdicionais = adicionais.reduce((t, d) => t + d.valor, 0);
          return (
            <article key={loja.id} className={`cartao pilha ${ver ? "lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-8" : ""}`}>
              <div className="contents lg:flex lg:flex-col lg:gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-[17px] font-bold">{loja.nome}</h3>
                  <p className="text-sm text-tinta-suave">
                    {loja.bairro}, {loja.cidade} · {documentoDaLoja(loja, !!ver)}
                  </p>
                  {/* Sem CNPJ: CPF completo, responsável e aceite da declaração só no detalhe da loja (LGPD). */}
                  {loja.tipoDocumento === "cpf" && ver && (
                    <p className="text-sm">
                      Responsável: <b>{loja.responsavelNome}</b>
                      {loja.declaracaoEm && (
                        <span className="text-tinta-suave">
                          {" "}
                          · aceitou a declaração de responsabilidade em{" "}
                          {loja.declaracaoEm.toLocaleString("pt-BR", { timeZone: "America/Belem", dateStyle: "short", timeStyle: "short" })}
                        </span>
                      )}
                    </p>
                  )}
                </div>
                <span className="flex flex-col items-end gap-1">
                  <span className={`selo ${COR[loja.status]}`}>{ROTULO[loja.status]}</span>
                  {loja.oculta && <span className="selo selo-cinza">Oculta (teste)</span>}
                  {loja.tipoDocumento === "cpf" && <span className="selo selo-terra">Sem CNPJ (CPF)</span>}
                </span>
              </div>
              <form action={ocultarLoja} className={`flex flex-wrap items-center gap-2 rounded-xl p-2.5 ${loja.oculta ? "bg-cinza-claro" : "bg-terra-claro"}`}>
                <input type="hidden" name="id" value={loja.id} />
                <input type="hidden" name="oculta" value={loja.oculta ? "0" : "1"} />
                <button className={loja.oculta ? "botao-peq-sec" : "botao-peq"}>{loja.oculta ? "👁 Mostrar para os clientes" : "🙈 Ocultar dos clientes (teste)"}</button>
                <span className="text-xs text-tinta-suave">
                  {loja.oculta ? "Só você (admin) vê esta loja." : "Loja de teste? Oculte: clientes e outras lojas deixam de ver."}
                </span>
              </form>
              {(() => {
                const passos = guias.get(loja.id) ?? [];
                const feitos = passos.filter((x) => x.feito).length;
                const parou = passos.find((x) => !x.feito);
                return (
                  <p className="text-sm">
                    <b>Primeiros passos: {feitos} de {passos.length}</b>
                    {parou ? <span className="text-tinta-suave"> · parou em “{parou.titulo}”{loja.guia?.lembretes ? ` · ${loja.guia.lembretes} lembrete(s) enviado(s)` : ""}</span> : <span className="text-sucesso"> · concluído</span>}
                  </p>
                );
              })()}
              <div className="flex flex-wrap gap-1.5">
                {loja.fazEntrega && <span className="selo selo-verde">Entrega até {loja.raioKm} km</span>}
                {loja.fazRetirada && <span className="selo selo-rio">Retirada</span>}
                {loja.vendeAlcool && <span className="selo selo-acai">Vende álcool (18+)</span>}
                {loja.vendeGas && (
                  <span className="selo selo-terra" title={loja.gasDeclaradoEm ? `Declarou autorização da ANP em ${loja.gasDeclaradoEm.toLocaleDateString("pt-BR", { timeZone: "America/Belem" })}` : undefined}>
                    Vende gás · ANP {loja.gasAutorizacaoAnp ? `nº ${loja.gasAutorizacaoAnp}` : "declarada (sem nº)"}
                  </span>
                )}
                {loja.seloFiscalDeclarado && <span className="selo selo-terra">Declarou selo fiscal</span>}
                <span className="selo selo-cinza">{nAssinantes.get(loja.id) ?? 0} assinante(s)</span>
              </div>
              <p className="text-sm">
                Responsável: {dono.nome ?? "—"} ·{" "}
                <a className="font-semibold text-verde underline" href={linkWhatsApp(loja.telefone)} target="_blank" rel="noopener noreferrer">
                  {formatarTelefone(loja.telefone)}
                </a>
                {loja.slug && (
                  <>
                    {" · "}
                    <a className="font-semibold text-verde underline" href={`/l/${loja.slug}`} target="_blank" rel="noopener noreferrer">
                      site da loja
                    </a>
                  </>
                )}
              </p>
              <form action={entrarNaLoja} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="lojaId" value={loja.id} />
                <button className="botao-peq">🛠 Abrir o painel da loja (suporte)</button>
                <span className="text-xs text-tinta-suave">Você vê e mexe em tudo como se fosse o dono.</span>
              </form>
              <form action={mudarStatusLoja} className="flex flex-wrap gap-2">
                <input type="hidden" name="id" value={loja.id} />
                {loja.status !== "aprovada" && (
                  <button name="status" value="aprovada" className="botao-peq">
                    Aprovar
                  </button>
                )}
                {loja.status !== "suspensa" && (
                  <button name="status" value="suspensa" className="botao-peq-perigo">
                    Suspender
                  </button>
                )}
                <input name="observacao" className="entrada min-h-11 flex-1 text-sm" placeholder="Observação (opcional)" maxLength={300} defaultValue={loja.observacaoAdmin ?? ""} />
              </form>
              </div>

              <div className={`pilha border-t border-borda pt-3 ${ver ? "lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0" : ""}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <b>Plano AJTech</b>
                  <span className="text-sm">
                    {s.vigente ? s.vigente.nome : planosApp.length ? "Sem plano · fora do ar" : "Sem planos cadastrados"}
                    {s.vigente && s.vigente.precoCentavos > 0 && s.pagoAte && !s.gratisAte ? ` · pago até ${dataBr(s.pagoAte)}` : ""}
                  </span>
                  {s.escolhido && s.escolhido.precoCentavos > 0 && (
                    <span className={`selo ${s.vencido ? "selo-terra" : "selo-verde"}`}>{s.vencido ? "Mensalidade em aberto" : "Mensalidade paga"}</span>
                  )}
                </div>
                {s.escolhido && s.escolhido.precoCentavos > 0 && (s.gratisAte || s.desconto) && (
                  <p className="text-sm">
                    {s.gratisAte ? (
                      <span className="selo selo-verde">Grátis até {dataBr(s.gratisAte)}</span>
                    ) : (
                      <span className="selo selo-acai">
                        −{s.desconto!.percentual}% · {formatarReais(s.valorCentavos)}/mês{s.desconto!.ate ? ` até ${dataBr(s.desconto!.ate)}` : ""}
                      </span>
                    )}
                  </p>
                )}
                {/* App próprio (site e app instalável da loja): mostra se está no ar e o endereço. */}
                <p className="text-sm">
                  App próprio:{" "}
                  {s.recursos.appProprio ? (
                    <>
                      <span className="selo selo-verde">ligado</span>{" "}
                      {loja.slug && (
                        <a className="font-semibold text-verde underline" href={`/l/${loja.slug}`} target="_blank" rel="noopener noreferrer">
                          /l/{loja.slug}
                        </a>
                      )}
                    </>
                  ) : (
                    <span className="selo selo-cinza">desligado</span>
                  )}
                </p>
                {planosApp.some((x) => x.ativo && x.precoCentavos > 0 && s.vigente?.id !== x.id) && (
                  <div className="flex flex-wrap gap-2">
                    {planosApp
                      .filter((x) => x.ativo && x.precoCentavos > 0 && s.vigente?.id !== x.id)
                      .map((x) => (
                        <form key={x.id} action={ativarPlanoLoja}>
                          <input type="hidden" name="lojaId" value={loja.id} />
                          <input type="hidden" name="planoId" value={x.id} />
                          <button className="botao-peq">
                            Ativar {x.nome} por 30 dias{x.appProprio ? " (com app próprio)" : ""}
                          </button>
                        </form>
                      ))}
                  </div>
                )}
                {s.vencido && (
                  <p className="aviso-info text-sm">
                    Escolheu <b>{s.escolhido!.nome}</b> ({formatarReais(s.valorCentavos)}/mês), aguardando pagamento
                    {s.pagoAte ? ` (venceu em ${dataBr(s.pagoAte)})` : ""}.
                  </p>
                )}
                {s.escolhido && (s.valorCentavos > 0 || (valorAdicionais > 0 && !s.gratisAte)) && (
                  <BotaoMensalidade
                    key={adicionais.length}
                    lojaId={loja.id}
                    valor={formatarReais(s.valorCentavos + valorAdicionais)}
                    adicionais={adicionais.map((d) => d.id)}
                    detalhe={valorAdicionais ? `Plano ${formatarReais(s.valorCentavos)} + ${adicionais.length} ${adicionais.length === 1 ? "adicional" : "adicionais"} ${formatarReais(valorAdicionais)}` : undefined}
                  />
                )}
                <PlanoDaLoja
                  lojaId={loja.id}
                  planoId={loja.planoAppId}
                  pagoAte={loja.planoAppPagoAte}
                  planos={planosApp.map((p) => ({ id: p.id, nome: p.nome, precoCentavos: p.precoCentavos, ativo: p.ativo }))}
                />
                {planosApp.some((p) => p.precoCentavos > 0) && (
                  <BeneficioLoja
                    lojaId={loja.id}
                    precoCentavos={s.escolhido?.precoCentavos ?? null}
                    desconto={loja.descontoMensalidade}
                    descontoAte={loja.descontoAte}
                    gratisAte={loja.gratisAte}
                  />
                )}
                {ehLojaDeTeste(loja) && <LimparTeste lojaId={loja.id} {...(resumos.get(loja.id) ?? { mensalidades: 0, pedidos: 0, assinaturas: 0 })} />}
              </div>
            </article>
          );
        })}
        </div>
      </main>
    </>
  );
}
