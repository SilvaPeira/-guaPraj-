import { IconeMarca } from "@/components/ui";
import type { Marca } from "@/lib/marca";

/** Logo da loja no cabeçalho (ou as iniciais, se ela não enviou logo). */
export function LogoLoja({ marca, tamanho = 40 }: { marca: Pick<Marca, "slug" | "nome" | "temLogo">; tamanho?: number }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      {marca.temLogo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/l/${marca.slug}/logo`} alt="" width={tamanho} height={tamanho} className="flex-none rounded-xl bg-white object-contain p-0.5" style={{ width: tamanho, height: tamanho }} />
      ) : null}
      <span className="truncate font-titulo text-[20px] font-extrabold">{marca.nome}</span>
    </span>
  );
}

/** Assinatura discreta da AJTech no rodapé dos sites das lojas. */
export function SeloAguaPraja({ comFolgaDoMenu = false }: { comFolgaDoMenu?: boolean }) {
  return (
    <footer className={`flex items-center justify-center gap-1 pt-2 text-[11px] text-tinta-suave/70 ${comFolgaDoMenu ? "pb-[86px] lg:pb-5" : "pb-5"}`}>
      <span>feito com</span>
      <IconeMarca tamanho={13} cor="#1d6a8a" />
      <a href="/ir-para-aguapraja" className="font-semibold underline-offset-2 hover:underline" title="Ver todas as distribuidoras na AJTech">
        AJTech
      </a>
    </footer>
  );
}
