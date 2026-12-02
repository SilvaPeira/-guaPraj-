"use server";

import { exigirUsuario } from "@/lib/sessao";
import { definirSenha, entrarComSenha, validarSenhaNova } from "@/lib/senha";

export type EstadoSenha = { erro?: string; ok?: string };

/** Qualquer pessoa logada troca a própria senha (precisa da atual; erros contam para o bloqueio). */
export async function alterarSenha(_: EstadoSenha, form: FormData): Promise<EstadoSenha> {
  const u = await exigirUsuario();
  if (u.senhaHash) {
    const atual = String(form.get("atual") ?? "");
    if (!atual) return { erro: "Digite a sua senha atual." };
    const r = await entrarComSenha(u, atual);
    if (!r.ok) return { erro: r.erro === "Senha errada." ? "A senha atual não confere." : r.erro };
  }
  const nova = String(form.get("nova") ?? "");
  const erro = validarSenhaNova(nova, String(form.get("nova2") ?? ""));
  if (erro) return { erro };
  await definirSenha(u.id, nova);
  return { ok: "Senha alterada. Use a nova senha na próxima vez que entrar." };
}
