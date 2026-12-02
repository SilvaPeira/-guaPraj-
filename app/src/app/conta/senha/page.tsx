import type { Metadata } from "next";
import { exigirUsuario } from "@/lib/sessao";
import { Topo } from "@/components/ui";
import FormSenha from "./FormSenha";

export const metadata: Metadata = { title: "Alterar senha" };

const VOLTAR = { admin: "/admin", loja: "/loja/ajustes", entregador: "/entregas", cliente: "/cadastro" } as const;

export default async function AlterarSenha() {
  const u = await exigirUsuario();
  return (
    <>
      <Topo titulo="Alterar senha" subtitulo={u.nome ?? undefined} voltar={VOLTAR[u.papel]} />
      <main className="conteudo">
        <FormSenha temSenha={!!u.senhaHash} />
        <p className="text-sm text-tinta-suave">
          {u.papel === "entregador"
            ? "Esqueceu a senha? Peça para a distribuidora redefinir na tela Entregadores."
            : "Esqueceu a senha atual? Saia e use “Esqueci a senha” na tela de entrar."}
        </p>
      </main>
    </>
  );
}
