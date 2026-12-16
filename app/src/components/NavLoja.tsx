"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import SairMenu from "./SairMenu";

const ITENS = [
  { href: "/loja", rotulo: "Agenda", d: "M3 4h18v18H3zM16 2v4M8 2v4M3 10h18" },
  { href: "/loja/produtos", rotulo: "Catálogo", d: "M3 9l1-5h16l1 5M3 9h18v11H3zM9 20v-6h6v6" },
  { href: "/loja/planos", rotulo: "Planos", d: "M12 2.5C8.5 7 6 10.2 6 13.5a6 6 0 0 0 12 0C18 10.2 15.5 7 12 2.5z" },
  { href: "/loja/marca", rotulo: "Meu app", d: "M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2" },
  { href: "/loja/ajustes", rotulo: "Ajustes", d: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12h2M3 12h2M12 3v2M12 19v2M17 7l1.5-1.5M5.5 18.5L7 17M17 17l1.5 1.5M5.5 5.5L7 7" },
];

/** Gestão: no computador ficam na barra lateral; no celular seguem como cartões no fim da Agenda. */
const GESTAO = [
  { href: "/loja/cascos", rotulo: "Cascos", d: "M9 2h6v3l2 2v13a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V7l2-2zM7 11h10" },
  { href: "/loja/financeiro", rotulo: "Financeiro", d: "M3 3v18h18M7 15l4-4 3 3 5-6" },
  { href: "/loja/avaliacoes", rotulo: "Avaliações", d: "M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" },
  { href: "/loja/equipe", rotulo: "Entregadores", d: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 11a3 3 0 1 0 0-6M22 21a6 6 0 0 0-4-5.6" },
  { href: "/loja/divulgar", rotulo: "Divulgar", d: "M3 11v2a1 1 0 0 0 1 1h3l5 4V6L7 10H4a1 1 0 0 0-1 1zM16 8a5 5 0 0 1 0 8M19 5a9 9 0 0 1 0 14" },
];

export default function NavLoja({ aConfirmar = 0 }: { aConfirmar?: number }) {
  const atual = usePathname();
  return (
    <nav className="menu-app print:hidden" aria-label="Menu da loja">
      <ul className="menu-app-lista grid-cols-5">
        <li className="menu-app-marca" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2.5C8.5 7 6 10.2 6 13.5a6 6 0 0 0 12 0C18 10.2 15.5 7 12 2.5z" />
          </svg>
          ÁguaPrajá
        </li>
        {ITENS.map((i) => {
          const ativo = i.href === "/loja" ? atual === "/loja" : atual.startsWith(i.href);
          return (
            <li key={i.href}>
              <Link
                href={i.href}
                aria-current={ativo ? "page" : undefined}
                className={`menu-app-item ${ativo ? "text-verde lg:text-white" : "text-tinta-suave lg:text-white/80"}`}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={i.d} />
                </svg>
                <span className="relative">
                  {i.rotulo}
                  {i.href === "/loja" && aConfirmar > 0 && (
                    <span className="menu-app-contador" aria-label={`${aConfirmar} pedidos a confirmar`}>
                      {aConfirmar > 99 ? "99+" : aConfirmar}
                    </span>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
        <li className="hidden lg:mt-4 lg:block lg:px-3 lg:pb-1 lg:text-xs lg:font-bold lg:uppercase lg:tracking-wide lg:text-white/60" aria-hidden="true">
          Gestão
        </li>
        {GESTAO.map((i) => {
          const ativo = atual.startsWith(i.href);
          return (
            <li key={i.href} className="hidden lg:block">
              <Link href={i.href} aria-current={ativo ? "page" : undefined} className={`menu-app-item ${ativo ? "lg:text-white" : "lg:text-white/80"}`}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={i.d} />
                </svg>
                {i.rotulo}
              </Link>
            </li>
          );
        })}
        <SairMenu />
      </ul>
    </nav>
  );
}
