import type { Metadata } from "next";
import Link from "next/link";
import { exigirLoja } from "@/lib/loja";
import { GRUPOS, TUTORIAIS } from "@/lib/tutoriais";
import { Topo } from "@/components/ui";
import { telefoneSuporte } from "@/lib/destino";
import { linkWhatsApp } from "@/lib/telefone";

export const metadata: Metadata = { title: "Aprenda a usar" };

export default async function Ajuda() {
  const { loja } = await exigirLoja();
  const suporte = telefoneSuporte();
  return (
    <>
      <Topo largo titulo="Aprenda a usar" subtitulo="Passo a passo de cada parte do painel" voltar="/loja" />
      <main className="conteudo largo">
        {GRUPOS.map((g) => (
          <section key={g.id} className="pilha" aria-labelledby={`grupo-${g.id}`}>
            <div>
              <h2 id={`grupo-${g.id}`} className="font-titulo text-lg font-bold">
                {g.titulo}
              </h2>
              <p className="text-sm text-tinta-suave">{g.texto}</p>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {TUTORIAIS.filter((t) => t.grupo === g.id).map((t) => (
                <Link key={t.slug} href={`/loja/ajuda/${t.slug}`} className="cartao flex items-center justify-between gap-2 hover:border-verde">
                  <span>
                    <b className="block">{t.titulo}</b>
                    <span className="text-sm text-tinta-suave">{t.resumo}</span>
                  </span>
                  <span aria-hidden="true">›</span>
                </Link>
              ))}
            </div>
          </section>
        ))}
        <section className="cartao-elevado pilha">
          <b>Ainda com dúvida?</b>
          <p className="text-sm text-tinta-suave">Fale com a gente no WhatsApp. Ajudamos a configurar a sua loja.</p>
          {suporte && (
            <a
              className="botao-peq self-start"
              href={linkWhatsApp(suporte, `Olá! Sou da ${loja.nome} e preciso de ajuda com o painel do ÁguaPrajá.`)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Falar com o suporte
            </a>
          )}
        </section>
      </main>
    </>
  );
}
