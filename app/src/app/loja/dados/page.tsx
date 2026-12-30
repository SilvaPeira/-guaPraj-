import type { Metadata } from "next";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { schema } from "@/db";
import { Topo } from "@/components/ui";
import { cidadesParaEndereco } from "@/lib/cidades";
import { formatarDocumento } from "@/lib/documento";
import { separarEndereco } from "@/lib/endereco-loja";
import { exigirLoja } from "@/lib/loja";
import { formatarTelefone } from "@/lib/telefone";
import FormDados from "./FormDados";

export const metadata: Metadata = { title: "Dados da loja" };

export default async function DadosDaLoja() {
  const { usuario, loja, db } = await exigirLoja();
  const [dono] = await db
    .select({ nome: schema.usuarios.nome, telefone: schema.usuarios.telefone })
    .from(schema.usuarios)
    .where(eq(schema.usuarios.id, loja.donoId))
    .limit(1);
  return (
    <>
      <Topo largo titulo="Dados da loja" subtitulo={loja.nome} voltar="/loja/ajustes" />
      <main className="conteudo largo">
        <FormDados
          nome={loja.nome}
          responsavel={loja.responsavelNome ?? dono?.nome ?? ""}
          telefone={formatarTelefone(loja.telefone)}
          marcasAgua={loja.marcasAgua ?? ""}
          cnpj={loja.tipoDocumento === "cnpj" ? formatarDocumento(loja.documento) : null}
          endereco={{ ...separarEndereco(loja.endereco), bairro: loja.bairro, cidade: loja.cidade, cep: loja.cep, lat: loja.lat, lng: loja.lng }}
          cidades={await cidadesParaEndereco()}
        />
        {/* No modo suporte, a conta logada é a do admin: o celular de entrada do dono só o dono troca. */}
        {usuario.id === loja.donoId && (
          <Link href="/conta/celular" className="cartao flex items-center justify-between gap-2">
            <span>
              <b className="block">Celular para entrar no app</b>
              <span className="text-sm text-tinta-suave">{formatarTelefone(usuario.telefone)} · toque para trocar</span>
            </span>
            <span aria-hidden="true">›</span>
          </Link>
        )}
      </main>
    </>
  );
}
