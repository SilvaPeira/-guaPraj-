import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { chave, type Usuario } from "./sessao";

// Modo suporte: o administrador abre o painel de qualquer loja e mexe em tudo como se fosse o dono.
// Um cookie assinado guarda qual loja está aberta; vale só para o admin que o criou e por poucas horas.

const COOKIE = "aguapraja_suporte";
const DURACAO_H = 12;

export async function abrirSuporte(adminId: string, lojaId: string) {
  const token = await new SignJWT({ loja: lojaId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(adminId)
    .setIssuedAt()
    .setExpirationTime(`${DURACAO_H}h`)
    .sign(chave());
  const c = await cookies();
  c.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACAO_H * 3600,
  });
}

export async function fecharSuporte() {
  const c = await cookies();
  c.delete(COOKIE);
}

/** Id da loja aberta pelo admin no modo suporte (null se não for admin ou não houver loja aberta). */
export async function lojaEmSuporte(u: Pick<Usuario, "id" | "papel"> | null): Promise<string | null> {
  if (u?.papel !== "admin") return null;
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, chave(), { algorithms: ["HS256"] });
    return payload.sub === u.id && typeof payload.loja === "string" ? payload.loja : null;
  } catch {
    return null;
  }
}
