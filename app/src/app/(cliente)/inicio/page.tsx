import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, desc, eq, gte, inArray, isNull } from "drizzle-orm";
import { schema } from "@/db";
import { exigirCliente } from "@/lib/cliente";
import { descreverAgenda, descreverHorario } from "@/lib/agenda";
import { galoesNoCiclo, gerarEntregas } from "@/lib/pedidos";
import { agoraLocal, dataBonita, somarDias } from "@/lib/tempo";
import { COR_STATUS, ORIGEM, ROTULO_STATUS } from "@/lib/status";
import { formatarReais } from "@/lib/validacao";
import { Hero, Logo } from "@/components/ui";
import { LogoLoja } from "@/components/marca";
import { marcaAtual } from "@/lib/marca";
import { sair } from "@/app/entrar/actions";
import Sininho from "@/components/Sininho";
import AtivarAvisos from "@/components/AtivarAvisos";
import BotaoInstalar from "@/components/BotaoInstalar";
import { chavePublicaPush, naoLidos } from "@/lib/notificar";
import { cascosDoCliente } from "@/lib/cascos-loja";
import { mesesDeAluguelEmAberto, NOME_MODALIDADE } from "@/lib/cascos";

export const metadata: Metadata = { title: "Início" };

export default async function Inicio() {
  const { usuario: u, endereco: end, db } = await exigirCliente();
  const hoje = agoraLocal().data;
  const marca = await marcaAtual();

  // Renova o mês (saldo, troca de plano) antes de ler a assinatura.
  const [ultima] = await db
    .select({ id: schema.assinaturas.id, status: schema.assinaturas.status })
    .from(schema.assinaturas)
    .where(eq(schema.assinaturas.clienteId, u.id))
    .orderBy(desc(schema.assinaturas.criadoEm))
    .limit(1);
  if (ultima && ultima.status !== "cancelada") await gerarEntregas(db, ultima.id);
  const [assinatura] = await db
    .select({ a: schema.assinaturas, plano: schema.planos, loja: schema.lojas })
    .from(schema.assinaturas)
    .innerJoin(schema.planos, eq(schema.planos.id, schema.assinaturas.planoId))
    .innerJoin(schema.lojas, eq(schema.lojas.id, schema.assinaturas.lojaId))
    .where(and(eq(schema.assinaturas.clienteId, u.id), inArray(schema.assinaturas.status, ["ativa", "pausada", "cancelada"])))
    .orderBy(desc(schema.assinaturas.criadoEm))
    .limit(1);
  const cascos = await cascosDoCliente(db, u.id);
  const hojeCasco = agoraLocal().data;
  const ciclo = assinatura ? await galoesNoCiclo(db, assinatura.a) : null;

  const proximos = await db
    .select({ p: schema.pedidos, lojaNome: schema.lojas.nome })
    .from(schema.pedidos)
    .innerJoin(schema.lojas, eq(schema.lojas.id, schema.pedidos.lojaId))
    .where(and(eq(schema.pedidos.clienteId, u.id), gte(schema.pedidos.data, hoje), inArray(schema.pedidos.status, ["recebido", "confirmado", "separacao", "saiu", "chegou", "pronto_retirada"])))
    .orderBy(asc(schema.pedidos.data), asc(schema.pedidos.horaInicio))
    .limit(4);
  const prox = proximos[0]?.p;
  // Última entrega dos últimos 7 dias ainda sem avaliação.
  const [paraAvaliar] = await db
    .select({ id: schema.pedidos.id, data: schema.pedidos.data })
    .from(schema.pedidos)
    .where(
      and(
        eq(schema.pedidos.clienteId, u.id),
        inArray(schema.pedidos.status, ["entregue", "retirado"]),
        isNull(schema.pedidos.nota),
        gte(schema.pedidos.data, somarDias(hoje, -7)),
      ),
    )
    .orderBy(desc(schema.pedidos.data))
    .limit(1);
  const ativa = assinatura && assinatura.a.status !== "cancelada" ? assinatura : null;

  return (
    <>
      <Hero>
        <div className="flex items-center justify-between">
          {marca ? <LogoLoja marca={marca} /> : <Logo />}
          <div className="flex items-center gap-1">
            <Sininho novos={await naoLidos(u.id)} />
            <form action={sair} className="lg:hidden">
              <button className="min-h-11 text-sm font-semibold text-hero-texto underline">Sair</button>
            </form>
          </div>
        </div>
        <p className="mt-5 text-sm text-hero-texto">
          {end.cidade} · {end.bairro}
        </p>
        <h1 className="text-[26px] font-bold">Olá, {u.nome!.split(" ")[0]}!</h1>
      </Hero>
      <main className="conteudo -mt-10">
        {paraAvaliar && (
          <Link href={`/pedidos/${paraAvaliar.id}`} className="cartao-elevado flex items-center justify-between gap-2">
            <span>
              <b className="block">Como foi sua entrega de {dataBonita(paraAvaliar.data, hoje)}?</b>
              <span className="text-sm text-tinta-suave">Toque para avaliar de 1 a 5</span>
            </span>
            <span className="text-2xl" style={{ color: "#f2a65a" }} aria-hidden="true">★★★★★</span>
          </Link>
        )}
        {prox ? (
          <Link href={`/pedidos/${prox.id}`} className="cartao-elevado pilha">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-[.6px] text-tinta-suave">Próxima {prox.modo === "entrega" ? "entrega" : "retirada"}</span>
              <span className={`selo ${COR_STATUS[prox.status]}`}>{ROTULO_STATUS[prox.status]}</span>
            </div>
            <b className="font-titulo text-lg">{dataBonita(prox.data, hoje)}</b>
            <span className="text-sm text-tinta-suave">
              {descreverHorario(prox.tipoHorario, prox.horaInicio, prox.horaFim)} · {ORIGEM[prox.origem]} · {proximos[0].lojaNome}
            </span>
          </Link>
        ) : (
          !ativa && (
            <div className="cartao-elevado pilha">
              <b className="font-titulo text-lg">Você ainda não tem um plano</b>
              <p className="text-sm text-tinta-suave">Calcule o consumo da família e escolha uma distribuidora do seu bairro.</p>
              <Link href={u.perfilFamilia ? "/lojas" : "/simulador"} className="botao-peq self-start">
                Escolher meu plano
              </Link>
            </div>
          )
        )}

        {ativa && ciclo && (
          <Link href="/assinatura" className="block rounded-[var(--raio-cartao,20px)] bg-acai p-4 text-white">
            <div className="flex items-center justify-between">
              <b className="font-titulo text-lg">
                Plano {ativa.plano.galoesMes} {ativa.plano.galoesMes === 1 ? "galão" : "galões"}
              </b>
              <span className="text-sm text-[#e6d3ea]">{formatarReais(ativa.plano.precoCentavos)}/mês</span>
            </div>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/20" aria-hidden="true">
              <div className="h-full rounded-full bg-[#f2a65a]" style={{ width: `${Math.min(100, Math.round((ciclo.entregues / ativa.plano.galoesMes) * 100))}%` }} />
            </div>
            <p className="mt-2 text-sm">
              {ativa.a.status === "pausada" ? "Plano pausado · " : ""}
              {ciclo.entregues} de {ativa.plano.galoesMes + ativa.a.saldoAcumulado} recebidos este mês
              {ativa.a.saldoAcumulado > 0 ? ` (inclui ${ativa.a.saldoAcumulado} de saldo)` : ""}
            </p>
            <p className="text-sm text-[#e6d3ea]">
              {ativa.loja.nome} · {descreverAgenda(ativa.a.agenda)}
            </p>
            <span className="mt-2 inline-block text-sm font-semibold underline">Gerenciar: mudar horário, pular, extra, cancelar</span>
          </Link>
        )}

        <AtivarAvisos chavePublica={chavePublicaPush()} soConvite />
        {/* Instalar o app (ÁguaPrajá ou o app próprio da loja). Some quando já está instalado. */}
        <BotaoInstalar nome={marca ? marca.personalizacao.nomeCurto || marca.nome : "ÁguaPrajá"} />

        <div className="grid grid-cols-2 gap-2.5">
          {ativa ? (
            <Atalho href={`/pedir/${ativa.loja.id}?assinatura=${ativa.a.id}`} titulo="Compra adicional" texto="Galão extra ou bebidas" />
          ) : (
            <Atalho href="/catalogo" titulo="Pedido avulso" texto="Galão e bebidas agora" />
          )}
          {ativa ? (
            <Atalho href="/catalogo" titulo="Outras distribuidoras" texto="Pedir avulso em qualquer loja" />
          ) : (
            <Atalho href="/simulador" titulo="Recalcular consumo" texto="Mudou quem mora na casa?" />
          )}
        </div>

        {proximos.length > 1 && (
          <>
            <h2 className="titulo-secao mt-1">Próximos</h2>
            <ul className="cartao divide-y divide-borda py-1">
              {proximos.slice(1).map(({ p }) => (
                <li key={p.id}>
                  <Link href={`/pedidos/${p.id}`} className="flex items-center justify-between py-2.5 text-sm">
                    <span>
                      <b>{dataBonita(p.data, hoje)}</b> · {p.horaInicio === p.horaFim ? `às ${p.horaInicio}` : `${p.horaInicio}–${p.horaFim}`}
                    </span>
                    <span className="text-tinta-suave">{ORIGEM[p.origem]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}

        <div className="cartao pilha">
          <div className="flex items-center justify-between gap-2">
            <b>Endereço de entrega</b>
            <Link href="/cadastro" className="link-texto">
              Alterar
            </Link>
          </div>
          <p className="text-sm text-tinta-suave">
            {end.logradouro}
            {end.numero ? `, ${end.numero}` : ""}
            {end.complemento ? ` · ${end.complemento}` : ""} — {end.bairro}
            {end.referencia ? (
              <>
                <br />
                Ref.: {end.referencia}
              </>
            ) : null}
          </p>
        </div>
        {cascos.length > 0 && (
          <section className="cartao pilha" aria-labelledby="t-cascos">
            <h2 id="t-cascos" className="font-bold">
              Cascos da loja com você
            </h2>
            <ul className="divide-y divide-borda text-sm">
              {cascos.map(({ e, loja }) => {
                const venceu = !!e.prazo && e.prazo < hojeCasco;
                const emAberto = e.modalidade === "aluguel" ? mesesDeAluguelEmAberto(e.pagoAte, hojeCasco) : 0;
                return (
                  <li key={e.id} className="py-2">
                    <b>
                      {e.qtd} casco(s) · {loja}
                    </b>
                    <span className="block text-tinta-suave">
                      {NOME_MODALIDADE[e.modalidade]}
                      {e.prazo ? ` · devolver até ${dataBonita(e.prazo)}` : ""}
                      {e.modalidade === "aluguel" && e.valorMensalCentavos ? ` · ${formatarReais(e.valorMensalCentavos * e.qtd)}/mês` : ""}
                    </span>
                    {venceu && <span className="block font-semibold text-terra-esc">O prazo para devolver venceu. Combine a devolução com a loja.</span>}
                    {emAberto > 0 && <span className="block font-semibold text-terra-esc">{emAberto} mês(es) de aluguel em aberto.</span>}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}

function Atalho({ href, titulo, texto }: { href: string; titulo: string; texto: string }) {
  return (
    <Link href={href} className="flex min-h-20 flex-col gap-1 rounded-[var(--raio-botao,16px)] border border-borda bg-white p-3.5">
      <b className="text-sm">{titulo}</b>
      <span className="text-xs text-tinta-suave">{texto}</span>
    </Link>
  );
}
