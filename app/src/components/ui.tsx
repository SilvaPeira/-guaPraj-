import Link from "next/link";
import type { ReactNode } from "react";

export function IconeGota({ tamanho = 24, cor = "#7fc8e3" }: { tamanho?: number; cor?: string }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke={cor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2.5C8.5 7 6 10.2 6 13.5a6 6 0 0 0 12 0C18 10.2 15.5 7 12 2.5z" />
    </svg>
  );
}

/** Símbolo da AJTech: três pontos ligados ("tecnologia que conecta"). */
export const MARCA_LINHAS = "M10.8 7.3 6.2 16.2M13.2 7.3l4.6 8.9M7.6 18.5h8.8";
export const MARCA_PONTOS = [
  [12, 5],
  [5, 18.5],
  [19, 18.5],
] as const;

export function IconeMarca({ tamanho = 24, cor = "#7fc8e3", className }: { tamanho?: number; cor?: string; /** Tamanho por tela (ex.: "size-11 md:size-16"), no lugar de tamanho. */ className?: string }) {
  return (
    <svg width={className ? undefined : tamanho} height={className ? undefined : tamanho} className={className} viewBox="0 0 24 24" fill="none" stroke={cor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={MARCA_LINHAS} />
      {MARCA_PONTOS.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="2.6" />
      ))}
    </svg>
  );
}

/** Nome da marca com o símbolo; com slogan, embaixo em letra menor. */
export function Logo({ slogan = false }: { slogan?: boolean }) {
  return (
    <span className="flex items-center gap-2 font-titulo text-[22px] font-extrabold">
      <IconeMarca tamanho={28} />
      <span className="flex flex-col leading-none">
        AJTech
        {slogan && <span className="mt-1 text-[11px] font-semibold tracking-wide opacity-80">Tecnologia que conecta</span>}
      </span>
    </span>
  );
}

/** Barra superior das telas internas (botão voltar + título). */
export function Topo({ titulo, subtitulo, voltar, acao, largo = false }: { titulo: string; subtitulo?: string; voltar?: string; acao?: ReactNode; /** Usa a largura de painel no computador. */ largo?: boolean }) {
  return (
    <header className={`largura flex items-center gap-3 px-4 pt-4 lg:px-6 lg:pt-6 ${largo ? "largo" : ""}`}>
      {voltar && (
        <Link href={voltar} aria-label="Voltar" className="flex h-11 w-11 flex-none items-center justify-center rounded-full border border-borda bg-white">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </Link>
      )}
      <div className="min-w-0 flex-1">
        {subtitulo && <p className="truncate text-sm text-tinta-suave">{subtitulo}</p>}
        <h1 className="truncate text-xl font-bold">{titulo}</h1>
      </div>
      {acao}
    </header>
  );
}

/** Cabeçalho verde-floresta usado nas telas de entrada. */
export function Hero({ children, largo = false }: { children: ReactNode; /** Usa a largura de painel no computador. */ largo?: boolean }) {
  return (
    <header className={`bg-floresta pb-16 pt-5 text-white ${largo ? "lg:pb-8" : ""}`}>
      <div className={`largura px-4 lg:px-6 ${largo ? "largo" : ""}`}>{children}</div>
    </header>
  );
}

export function Campo({ rotulo, dica, children }: { rotulo: string; dica?: string; children: ReactNode }) {
  return (
    <label className="campo">
      {rotulo}
      {children}
      {dica && <span className="text-xs font-normal text-tinta-suave">{dica}</span>}
    </label>
  );
}

export function Vazio({ children }: { children: ReactNode }) {
  return <div className="cartao py-8 text-center text-tinta-suave">{children}</div>;
}

/** Ícones de traço (24×24) usados nos indicadores e atalhos. */
export const ICONES = {
  entrega: "M3 7h11v9H3zM14 10h4l3 3v3h-7M7.5 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM17.5 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z",
  retirada: "M4 9l1.5-5h13L20 9M4 9h16v11H4zM9 20v-6h6v6",
  galao: "M12 2.5C8.5 7 6 10.2 6 13.5a6 6 0 0 0 12 0C18 10.2 15.5 7 12 2.5z",
  dinheiro: "M3 6h18v12H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 9v.01M18 15v.01",
  grafico: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  casco: "M9 2h6v3l2 3v12a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V8l2-3z",
  calendario: "M3 4h18v18H3zM16 2v4M8 2v4M3 10h18",
  pedido: "M9 3h6v4H9zM6 5H4v16h16V5h-2M8 12h8M8 16h5",
  relogio: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2",
  megafone: "M3 11v2a1 1 0 0 0 1 1h3l5 4V6L7 10H4a1 1 0 0 0-1 1zM16 8.5a5 5 0 0 1 0 7M19 5.5a9 9 0 0 1 0 13",
  estrela: "M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z",
  pessoas: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a6 6 0 0 1 12 0v1M16 3.5a4 4 0 0 1 0 7.5M22 21v-1a6 6 0 0 0-4-5.6",
} as const;
export type Icone = keyof typeof ICONES;

const TONS = {
  azul: "bg-verde-claro text-verde",
  rio: "bg-rio-claro text-rio-esc",
  sucesso: "bg-sucesso-claro text-sucesso",
  terra: "bg-terra-claro text-terra-esc",
  acai: "bg-acai-claro text-acai",
} as const;

export function IconeCirculo({ icone, tom = "azul", tamanho = 44 }: { icone: Icone; tom?: keyof typeof TONS; tamanho?: number }) {
  return (
    <span className={`flex flex-none items-center justify-center rounded-full ${TONS[tom]}`} style={{ width: tamanho, height: tamanho }} aria-hidden="true">
      <svg width={tamanho * 0.5} height={tamanho * 0.5} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={ICONES[icone]} />
      </svg>
    </span>
  );
}

/** Cartão de número do painel: ícone em círculo colorido, valor grande e rótulo. */
export function Indicador({
  valor,
  rotulo,
  icone,
  tom,
  empilhado = false,
  destaque = false,
}: {
  valor: string;
  rotulo: string;
  icone: Icone;
  tom?: keyof typeof TONS;
  /** Ícone sempre em cima do número (grades de 3 colunas no celular). */
  empilhado?: boolean;
  /** Borda laranja: pede atenção. */
  destaque?: boolean;
}) {
  return (
    <div className={`cartao flex gap-3 p-3 lg:flex-col lg:items-start lg:gap-2 lg:p-4 ${empilhado ? "flex-col items-start gap-2" : "items-center"} ${destaque ? "border-2 border-terra" : ""}`}>
      <IconeCirculo icone={icone} tom={tom} tamanho={empilhado ? 36 : 44} />
      <div className="min-w-0">
        <b className={`block whitespace-nowrap font-titulo leading-tight ${empilhado ? "text-base sm:text-lg" : "text-xl"}`}>{valor}</b>
        <span className="text-xs text-tinta-suave">{rotulo}</span>
      </div>
    </div>
  );
}
