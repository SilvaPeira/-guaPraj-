/* eslint-disable @next/next/no-img-element -- a foto vem de uma rota própria, já pequena */
import type { Metadata } from "next";
import { eq, sql } from "drizzle-orm";
import { schema } from "@/db";
import { exigirLoja } from "@/lib/loja";
import { formatarTelefone } from "@/lib/telefone";
import { cpfMascarado, urlFotoEntregador } from "@/lib/foto";
import { Topo, Vazio } from "@/components/ui";
import BotaoAjuda from "@/components/BotaoAjuda";
import { removerEntregador } from "../operacao-actions";
import FormEntregador, { EditarEntregador } from "./FormEntregador";

export const metadata: Metadata = { title: "Entregadores" };

export default async function Equipe() {
  const { loja, db } = await exigirLoja();
  const equipe = await db
    .select({
      id: schema.entregadores.id,
      cpf: schema.entregadores.cpf,
      foto: schema.entregadores.foto,
      nome: schema.usuarios.nome,
      telefone: schema.usuarios.telefone,
      temSenha: sql<boolean>`${schema.usuarios.senhaHash} is not null`,
    })
    .from(schema.entregadores)
    .innerJoin(schema.usuarios, eq(schema.usuarios.id, schema.entregadores.usuarioId))
    .where(eq(schema.entregadores.lojaId, loja.id));

  return (
    <>
      <Topo largo titulo="Entregadores" subtitulo={loja.nome} voltar="/loja" acao={<BotaoAjuda slug="entregadores" titulo="Cadastrar entregadores" />} />
      <main className="conteudo largo">
        <p className="aviso-info text-sm">
          O entregador entra no app com o celular e a senha que você criar (dá para instalar o app ÁguaPrajá na tela inicial). Ele vê as entregas
          que você passar para ele e as que estão sem entregador. Na agenda, escolha o entregador de cada entrega ou selecione várias e toque em
          “Atribuir entregas”: ele recebe um aviso no celular.
        </p>
        {equipe.length === 0 && <Vazio>Nenhum entregador cadastrado. Você também pode fazer as entregas pela agenda.</Vazio>}
        <ul className="pilha">
          {equipe.map((e) => {
            const fotoUrl = urlFotoEntregador(e);
            const incompleto = !e.cpf || !e.foto || !e.temSenha;
            return (
              <li key={e.id} className="cartao pilha">
                <div className="flex items-center gap-3">
                  {fotoUrl ? (
                    <img src={fotoUrl} alt={`Foto de ${e.nome ?? "entregador"}`} className="size-14 flex-none rounded-full border border-borda object-cover" />
                  ) : (
                    <span className="flex size-14 flex-none items-center justify-center rounded-full border-2 border-dashed border-borda2 text-xs text-tinta-suave">sem foto</span>
                  )}
                  <div className="min-w-0 flex-1">
                    <b>{e.nome}</b>
                    <p className="text-sm text-tinta-suave">
                      {formatarTelefone(e.telefone)} · CPF {cpfMascarado(e.cpf)}
                    </p>
                    {incompleto && <span className="selo selo-terra mt-1 inline-block">Cadastro incompleto</span>}
                  </div>
                  <form action={removerEntregador}>
                    <input type="hidden" name="id" value={e.id} />
                    <button className="botao-peq-perigo">Remover</button>
                  </form>
                </div>
                <details open={incompleto}>
                  <summary className="cursor-pointer text-sm font-semibold text-verde">{incompleto ? "Completar cadastro" : "Editar ou redefinir a senha"}</summary>
                  <EditarEntregador id={e.id} nome={e.nome ?? ""} cpf={e.cpf} fotoUrl={fotoUrl} temSenha={e.temSenha} />
                </details>
              </li>
            );
          })}
        </ul>
        <FormEntregador />
      </main>
    </>
  );
}
