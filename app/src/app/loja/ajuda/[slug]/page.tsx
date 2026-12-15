import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirLoja } from "@/lib/loja";
import { TUTORIAIS, tutorial } from "@/lib/tutoriais";
import { Topo } from "@/components/ui";
import VideoDemo from "@/components/VideoDemo";
import { videoDoTutorial } from "@/lib/videos";

export async function generateMetadata({ params }: PageProps<"/loja/ajuda/[slug]">): Promise<Metadata> {
  return { title: tutorial((await params).slug)?.titulo ?? "Ajuda" };
}

export default async function TutorialLoja({ params }: PageProps<"/loja/ajuda/[slug]">) {
  await exigirLoja();
  const t = tutorial((await params).slug);
  if (!t) notFound();
  const video = videoDoTutorial(t.slug);
  const doGrupo = TUTORIAIS.filter((x) => x.grupo === t.grupo && x.slug !== t.slug);

  return (
    <>
      <Topo largo titulo={t.titulo} subtitulo="Aprenda a usar" voltar="/loja/ajuda" />
      <main className="conteudo largo">
        <section className="cartao-elevado pilha">
          <p className="text-tinta-suave">{t.resumo}</p>
          <ol className="flex flex-col gap-3">
            {t.passos.map((p, i) => (
              <li key={i} className="flex gap-3">
                <span className="flex size-7 flex-none items-center justify-center rounded-full bg-verde text-sm font-bold text-white" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="pt-0.5 text-sm">{p}</span>
              </li>
            ))}
          </ol>
          <Link href={t.href} className="botao self-start">
            {t.acao}
          </Link>
        </section>
        {video && (
          <section className="cartao-elevado pilha">
            <b>Veja no vídeo</b>
            <VideoDemo v={video} comTexto={false} />
          </section>
        )}
        {t.dicas && (
          <section className="aviso-info pilha text-sm">
            <b>Dicas</b>
            <ul className="list-disc pl-5">
              {t.dicas.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </section>
        )}
        {doGrupo.length > 0 && (
          <section className="pilha">
            <b>Veja também</b>
            {doGrupo.map((x) => (
              <Link key={x.slug} href={`/loja/ajuda/${x.slug}`} className="cartao flex items-center justify-between gap-2 hover:border-verde">
                <span className="text-sm font-semibold">{x.titulo}</span>
                <span aria-hidden="true">›</span>
              </Link>
            ))}
          </section>
        )}
      </main>
    </>
  );
}
