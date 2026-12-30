import type { Metadata } from "next";
import Link from "next/link";
import CartazLoja from "@/components/CartazLoja";
import { cartazModelo } from "@/lib/cartaz";
import { urlBase } from "@/lib/url";

export const metadata: Metadata = {
  title: "Modelo do cartaz",
  description: "Veja o cartaz com QR code que a distribuidora recebe pronto na AJTech para divulgar o app aos clientes.",
};

/** Página pública: o modelo do cartaz em tamanho grande (no celular, arraste para o lado para ler). */
export default async function ModeloCartaz() {
  const d = await cartazModelo(await urlBase());
  return (
    <main className="mx-auto flex max-w-[210mm] flex-col gap-4 bg-white px-4 py-6">
      <Link href="/#divulgacao" className="link-texto self-start">
        ← Voltar ao site
      </Link>
      <p className="aviso-info">
        <b>Modelo de exemplo.</b> A loja e os preços são fictícios. No cartaz da sua distribuidora entram o seu nome, a sua logo, as suas cores, os seus planos e o QR code
        do seu app. <span className="sm:hidden">Arraste para o lado para ver tudo.</span>
      </p>
      <div className="overflow-x-auto" role="region" aria-label="Cartaz de exemplo" tabIndex={0}>
        <div className="min-w-[680px] border border-borda">
          <CartazLoja d={d} />
        </div>
      </div>
      <Link href="/entrar?para=loja" className="botao">
        Cadastrar minha distribuidora
      </Link>
    </main>
  );
}
