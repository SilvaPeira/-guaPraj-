import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { COOKIE_MARCA } from "@/lib/marca";

// Sai do site/app de uma loja e volta para o ÁguaPrajá (todas as distribuidoras).
// Sem isso, quem tocou em "Entrar" ou "Pedir" no site de uma loja ficava preso nele.
export async function GET(req: Request) {
  const c = await cookies();
  c.delete(COOKIE_MARCA);
  return NextResponse.redirect(new URL("/", req.url));
}
