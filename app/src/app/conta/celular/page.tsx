import type { Metadata } from "next";
import { exigirUsuario } from "@/lib/sessao";
import { Topo } from "@/components/ui";
import { formatarTelefone } from "@/lib/telefone";
import FormCelular from "./FormCelular";

export const metadata: Metadata = { title: "Trocar celular" };

export default async function TrocarCelular() {
  const u = await exigirUsuario(["cliente", "loja"]);
  return (
    <>
      <Topo titulo="Trocar celular" subtitulo="O número que você usa para entrar" voltar={u.papel === "loja" ? "/loja/dados" : "/cadastro"} />
      <main className="conteudo">
        <FormCelular atual={formatarTelefone(u.telefone)} temSenha={!!u.senhaHash} />
        <p className="text-sm text-tinta-suave">
          Seus pedidos, planos e dados continuam os mesmos.
          {u.papel === "loja" && " O WhatsApp que o cliente vê é outro campo: mude em Dados da loja."}
        </p>
      </main>
    </>
  );
}
