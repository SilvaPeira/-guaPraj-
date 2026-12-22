import { dadosEmbalagem } from "@/lib/embalagem";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { and, asc, eq, inArray } from "drizzle-orm";
import { schema } from "@/db";
import { exigirCliente } from "@/lib/cliente";
import { podeVender } from "@/lib/catalogo";
import { categoriaDo, mapaCategorias } from "@/lib/categorias";
import { distanciaKm, RAIO_RETIRADA_KM } from "@/lib/geo";
import { datasDisponiveis, regrasParaCliente } from "@/lib/opcoes-pedido";
import { Topo, Vazio } from "@/components/ui";
import { aceitaOnline } from "@/lib/mercadopago";
import { ehExtra, recursosDaLoja, lojaNoAr } from "@/lib/planos-app";
import FormPedido from "./FormPedido";
import { aluguelLigado, comodatoLigado, type RegrasCasco } from "@/lib/cascos";
import { emprestadosAoCliente } from "@/lib/cascos-loja";
import { urlFoto } from "@/components/FotoProduto";

export const metadata: Metadata = { title: "Fazer pedido" };

export default async function Pedir({ params, searchParams }: PageProps<"/pedir/[lojaId]">) {
  const { lojaId } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(lojaId)) notFound();
  const { usuario, endereco, db } = await exigirCliente();
  const [loja] = await db.select().from(schema.lojas).where(and(eq(schema.lojas.id, lojaId), eq(schema.lojas.status, "aprovada"), eq(schema.lojas.oculta, false))).limit(1);
  if (!loja) notFound();

  // Compra adicional de assinante: galão pelo preço do plano.
  let assinaturaId: string | null = null;
  let precoGalaoPlano: number | null = null;
  let saldo = 0;
  if (typeof sp.assinatura === "string") {
    const [a] = await db
      .select({ id: schema.assinaturas.id, preco: schema.planos.precoCentavos, galoes: schema.planos.galoesMes, saldo: schema.assinaturas.saldoAcumulado })
      .from(schema.assinaturas)
      .innerJoin(schema.planos, eq(schema.planos.id, schema.assinaturas.planoId))
      .where(and(eq(schema.assinaturas.id, sp.assinatura), eq(schema.assinaturas.clienteId, usuario.id), eq(schema.assinaturas.lojaId, loja.id), inArray(schema.assinaturas.status, ["ativa", "pausada"])))
      .limit(1);
    if (a) {
      assinaturaId = a.id;
      precoGalaoPlano = Math.round(a.preco / a.galoes);
      saldo = a.saldo;
    }
  }
  // Loja fora do ar: pedido avulso não; compra adicional de quem já assina continua.
  if (!assinaturaId && !(await lojaNoAr(loja.id))) redirect("/lojas?indisponivel=1");

  const produtos = await db.select().from(schema.produtos).where(eq(schema.produtos.lojaId, loja.id)).orderBy(asc(schema.produtos.ordem), asc(schema.produtos.nome));
  const galao = produtos.find((p) => p.categoria === "agua_galao" && podeVender(p));
  const casco = produtos.find((p) => p.categoria === "casco" && podeVender(p));
  // Comodato/aluguel do casco: só o que a loja ligou, e quantos o cliente já tem.
  const rc = loja.regrasCasco ?? {};
  const regrasCasco: RegrasCasco = { comodato: comodatoLigado(rc) ? rc.comodato : undefined, aluguel: aluguelLigado(rc) ? rc.aluguel : undefined };
  const jaEmprestados = {
    comodato: regrasCasco.comodato ? await emprestadosAoCliente(db, loja.id, usuario.id, "comodato") : 0,
    aluguel: regrasCasco.aluguel ? await emprestadosAoCliente(db, loja.id, usuario.id, "aluguel") : 0,
  };
  const { produtosExtras } = await recursosDaLoja(loja.id);
  const mapa = await mapaCategorias();
  const extras = produtos
    .filter((p) => podeVender(p) && p.categoria !== "agua_galao" && p.categoria !== "casco" && (!p.alcoolico || loja.vendeAlcool) && (p.categoria !== "gas" || loja.vendeGas) && (produtosExtras || !ehExtra(p.categoria)))
    .map((p) => ({
      id: p.id,
      nome: p.nome,
      marca: p.marca,
      grupo: categoriaDo(p, mapa).nome,
      ordemGrupo: categoriaDo(p, mapa).ordem,
      precoCentavos: p.precoCentavos,
      precoLiquidoCentavos: p.precoLiquidoCentavos,
      embalagem: dadosEmbalagem(p),
      alcoolico: p.alcoolico,
      estoque: p.estoque,
      categoria: p.categoria,
      fotoUrl: urlFoto(p),
    }));
  const itemInicial = typeof sp.item === "string" && extras.some((x) => x.id === sp.item) ? sp.item : null;

  const km = distanciaKm(endereco, loja);
  const podeEntregar = loja.fazEntrega && km <= loja.raioKm;
  const podeRetirar = loja.fazRetirada && km <= RAIO_RETIRADA_KM;
  const datas = datasDisponiveis(loja.regrasHorario);
  const pagaOnline = await aceitaOnline(loja.id);

  return (
    <>
      <Topo titulo={assinaturaId ? "Carrinho · compra adicional" : "Carrinho"} subtitulo={loja.nome} voltar={assinaturaId ? "/assinatura" : `/lojas/${loja.id}`} />
      <main className="conteudo">
        {!galao && !extras.length ? (
          <Vazio>Esta loja está sem produtos disponíveis agora.</Vazio>
        ) : !podeEntregar && !podeRetirar ? (
          <Vazio>Esta loja não atende o seu endereço.</Vazio>
        ) : !datas.length ? (
          <Vazio>A loja não tem horários nos próximos dias.</Vazio>
        ) : (
          <FormPedido
            lojaId={loja.id}
            lojaNome={loja.nome}
            linkCarrinho={assinaturaId ? `/pedir/${loja.id}?assinatura=${assinaturaId}` : `/pedir/${loja.id}`}
            assinaturaId={assinaturaId}
            precoGalaoCentavos={precoGalaoPlano ?? galao?.precoCentavos ?? 0}
            precoCascoCentavos={casco?.precoCentavos ?? null}
            regrasCasco={regrasCasco}
            jaEmprestados={jaEmprestados}
            produtos={extras}
            podeEntregar={podeEntregar}
            podeRetirar={podeRetirar}
            taxaEntregaCentavos={loja.taxaEntregaCentavos}
            regras={regrasParaCliente(loja.regrasHorario)}
            datas={datas}
            galoesInicial={galao && !itemInicial ? (assinaturaId ? 1 : 2) : 0}
            galaoFotoUrl={galao ? urlFoto(galao) : null}
            itemInicial={itemInicial}
            saldoGaloes={saldo}
            pagaOnline={pagaOnline}
            temPix={!!loja.pixChave}
          />
        )}
      </main>
    </>
  );
}
