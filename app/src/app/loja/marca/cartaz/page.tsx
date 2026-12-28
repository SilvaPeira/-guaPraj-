import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { exigirLoja } from "@/lib/loja";
import { recursosDaLoja } from "@/lib/planos-app";
import { dadosDoCartaz } from "@/lib/cartaz";
import CartazLoja from "@/components/CartazLoja";
import BotaoImprimir from "./BotaoImprimir";

export const metadata: Metadata = { title: "Cartaz do app" };

/** Cartaz A4 com as cores do app da loja, os 3 primeiros planos e o QR code: imprimir e colar na parede, no balcão ou no caminhão. */
export default async function Cartaz() {
  const { loja } = await exigirLoja();
  const { appProprio } = await recursosDaLoja(loja.id);
  if (!appProprio || !loja.slug) {
    return (
      <main className="conteudo largo">
        <p className="aviso-info">O cartaz com QR code vem junto com o app próprio (plano Completo).</p>
        <Link href="/loja/plano" className="botao">
          Ver planos
        </Link>
      </main>
    );
  }
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const base = `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}`;
  const d = await dadosDoCartaz({ ...loja, slug: loja.slug }, base);

  return (
    <main className="mx-auto flex max-w-[210mm] flex-col gap-4 bg-white px-4 py-6 print:m-0 print:w-[210mm] print:p-0">
      {/* Folha inteira, sem as margens do navegador. */}
      <style>{"@page { size: A4 portrait; margin: 0 }"}</style>
      <div className="flex w-full flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href="/loja/divulgar" className="link-texto">
          ← Voltar
        </Link>
        <BotaoImprimir />
      </div>
      <div className="shadow-lg print:shadow-none">
        <CartazLoja d={d} />
      </div>
      <p className="text-center text-sm text-tinta-suave print:hidden">
        Dica: imprima em A4 colorido. Mudou um preço ou plano? Imprima de novo. As cores vêm de{" "}
        <Link href="/loja/marca" className="underline">
          Meu app
        </Link>
        .
      </p>
    </main>
  );
}
