import Link from "next/link";

/** "?" no topo das telas do painel da loja: abre o tutorial daquela tela. */
export default function BotaoAjuda({ slug, titulo }: { slug: string; titulo: string }) {
  return (
    <Link
      href={`/loja/ajuda/${slug}`}
      className="flex size-11 flex-none items-center justify-center rounded-full border border-borda2 bg-white text-lg font-bold text-verde hover:border-verde print:hidden"
      aria-label={`Ajuda: ${titulo}`}
      title="Como usar esta tela"
    >
      ?
    </Link>
  );
}
