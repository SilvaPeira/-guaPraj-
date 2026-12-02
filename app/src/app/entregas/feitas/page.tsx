import type { Metadata } from "next";
import { and, desc, eq, gte, inArray } from "drizzle-orm";
import { schema } from "@/db";
import { exigirOperador } from "@/lib/operacao";
import { agoraLocal, dataBonita, somarDias } from "@/lib/tempo";
import { formatarReais } from "@/lib/validacao";
import { Topo, Vazio } from "@/components/ui";

export const metadata: Metadata = { title: "Entregas feitas" };

const DIAS = 30;

// Histórico do entregador: o que ele entregou (ou não conseguiu entregar) nos últimos 30 dias.
// Mostra só o bairro, sem o endereço completo: a entrega já foi feita.
export default async function EntregasFeitas() {
  const { loja, db, usuario } = await exigirOperador();
  const hoje = agoraLocal().data;
  const linhas = await db
    .select({
      id: schema.pedidos.id,
      numero: schema.pedidos.numero,
      data: schema.pedidos.data,
      status: schema.pedidos.status,
      totalCentavos: schema.pedidos.totalCentavos,
      motivo: schema.pedidos.motivo,
      cliente: schema.usuarios.nome,
      telefone: schema.usuarios.telefone,
      bairro: schema.enderecos.bairro,
    })
    .from(schema.pedidos)
    .innerJoin(schema.usuarios, eq(schema.usuarios.id, schema.pedidos.clienteId))
    .leftJoin(schema.enderecos, eq(schema.enderecos.id, schema.pedidos.enderecoId))
    .where(
      and(
        eq(schema.pedidos.lojaId, loja.id),
        eq(schema.pedidos.entregadorId, usuario.id),
        inArray(schema.pedidos.status, ["entregue", "nao_entregue"]),
        gte(schema.pedidos.data, somarDias(hoje, -DIAS)),
      ),
    )
    .orderBy(desc(schema.pedidos.data), desc(schema.pedidos.numero));

  const dias = [...new Set(linhas.map((l) => l.data))];
  const entregues = linhas.filter((l) => l.status === "entregue").length;

  return (
    <>
      <Topo titulo="Entregas feitas" subtitulo={`${usuario.nome ?? "Entregador"} · últimos ${DIAS} dias`} voltar="/entregas" />
      <main className="conteudo">
        {linhas.length === 0 ? (
          <Vazio>Nenhuma entrega feita nos últimos {DIAS} dias.</Vazio>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              <div className="cartao p-3">
                <b className="block font-titulo text-xl">{entregues}</b>
                <span className="text-xs text-tinta-suave">entregues</span>
              </div>
              <div className="cartao p-3">
                <b className="block font-titulo text-xl">{linhas.length - entregues}</b>
                <span className="text-xs text-tinta-suave">não entregues</span>
              </div>
            </div>
            {dias.map((d) => {
              const doDia = linhas.filter((l) => l.data === d);
              return (
                <section key={d} className="pilha">
                  <h2 className="titulo-secao">
                    {dataBonita(d, hoje)} · {doDia.filter((l) => l.status === "entregue").length} entregue(s)
                  </h2>
                  <ul className="cartao divide-y divide-borda p-0">
                    {doDia.map((l) => (
                      <li key={l.id} className="flex items-start justify-between gap-2 p-3 text-sm">
                        <span>
                          <b>{l.telefone.startsWith("excluido:") ? "Conta excluída" : (l.cliente ?? "Cliente")}</b> · #{l.numero}
                          <br />
                          <span className="text-tinta-suave">
                            {l.bairro ?? "—"}
                            {l.status === "nao_entregue" && l.motivo ? ` · ${l.motivo}` : ""}
                          </span>
                        </span>
                        <span className="flex flex-col items-end gap-1">
                          <span className={`selo ${l.status === "entregue" ? "selo-verde" : "selo-terra"}`}>{l.status === "entregue" ? "Entregue" : "Não entregue"}</span>
                          {l.totalCentavos > 0 && <span className="text-xs text-tinta-suave">{formatarReais(l.totalCentavos)}</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </>
        )}
      </main>
    </>
  );
}
