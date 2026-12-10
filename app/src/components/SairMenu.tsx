import { sair } from "@/app/entrar/actions";

/** "Sair" no pé da barra lateral (só no computador; no celular fica no topo da tela inicial). */
export default function SairMenu() {
  return (
    <li className="menu-app-sair">
      <form action={sair}>
        <button className="menu-app-item w-full text-tinta-suave lg:text-white/80">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
          </svg>
          Sair
        </button>
      </form>
    </li>
  );
}
