import type { Metadata } from "next";
import Link from "next/link";
import { IconeMarca } from "@/components/ui";
import VideoDemo from "@/components/VideoDemo";
import { VIDEOS } from "@/lib/videos";

export const metadata: Metadata = {
  title: "Como funciona",
  description: "Veja em vídeos curtos como a distribuidora usa a AJTech e como o cliente pede e assina um plano. Sem precisar criar conta.",
};

/** Página pública com os vídeos de demonstração: dá para ver que é fácil antes de criar conta. */
export default async function ComoFunciona({ searchParams }: PageProps<"/como-funciona">) {
  const { para } = await searchParams;
  const grupos = [
    { id: "distribuidora", aba: "Para distribuidoras", titulo: "Para a distribuidora", texto: "Do cadastro ao primeiro pedido, tudo pelo celular." },
    { id: "cliente", aba: "Para clientes", titulo: "Para o cliente", texto: "Como pedir, assinar um plano e instalar o app." },
  ] as const;
  const g = grupos.find((x) => x.id === para) ?? grupos[0];
  return (
    <div className="min-h-dvh bg-white">
      <header className="bg-floresta text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-4">
          <Link href="/" className="flex items-center gap-2 font-titulo text-xl font-extrabold">
            <IconeMarca tamanho={26} />
            AJTech
          </Link>
          <Link href="/entrar" className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-floresta">
            Entrar
          </Link>
        </div>
        <div className="mx-auto max-w-5xl px-4 pb-12 pt-6">
          <h1 className="text-3xl font-bold sm:text-4xl">Veja como é fácil</h1>
          <p className="mt-3 max-w-2xl text-lg text-hero-texto">
            Vídeos curtos, gravados no próprio app, com uma loja de exemplo. Assista sem precisar criar conta.
          </p>
        </div>
      </header>
      <main className="mx-auto flex max-w-5xl flex-col gap-14 px-4 py-12">
        <nav aria-label="Escolha os vídeos" className="-mb-6 grid grid-cols-2 gap-2 rounded-full bg-fundo p-1.5 sm:max-w-md">
          {grupos.map((x) => (
            <Link
              key={x.id}
              href={`/como-funciona?para=${x.id}`}
              scroll={false}
              aria-current={x.id === g.id ? "page" : undefined}
              className={`flex min-h-11 items-center justify-center rounded-full px-3 text-center text-sm font-bold ${x.id === g.id ? "bg-verde text-white" : "text-tinta"}`}
            >
              {x.aba}
            </Link>
          ))}
        </nav>
          <section key={g.id} aria-labelledby={`videos-${g.id}`}>
            <h2 id={`videos-${g.id}`} className="text-2xl font-bold">
              {g.titulo}
            </h2>
            <p className="mt-1 text-tinta-suave">{g.texto}</p>
            <div className="mt-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {VIDEOS.filter((v) => v.publico === g.id).map((v) => (
                <VideoDemo key={v.arquivo} v={v} />
              ))}
            </div>
          </section>
        <section className="rounded-3xl bg-verde-claro px-6 py-8 text-center">
          <h2 className="text-2xl font-bold">Gostou?</h2>
          <p className="mt-2 text-tinta-suave">Teste grátis por 30 dias, com implantação assistida: nossa equipe acompanha os cadastros iniciais da sua distribuidora, sem custo adicional. Para o cliente, a AJTech é sempre gratuita.</p>
          <Link href="/entrar?para=loja" className="mt-5 inline-block rounded-full bg-verde px-6 py-3.5 font-bold text-white">
            Cadastrar minha distribuidora
          </Link>
        </section>
      </main>
    </div>
  );
}
