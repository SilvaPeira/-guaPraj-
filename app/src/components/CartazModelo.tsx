import CartazLoja from "@/components/CartazLoja";
import { cartazModelo } from "@/lib/cartaz";
import { urlBase } from "@/lib/url";

/** Modelo do cartaz no site: a mesma arte que a loja imprime, com uma loja fictícia. Toque = ver grande. */
export default async function CartazModelo() {
  const d = await cartazModelo(await urlBase());
  return (
    <a
      href="/modelo-cartaz"
      aria-label="Ver o modelo do cartaz em tamanho grande"
      className="mx-auto block w-full max-w-[420px] overflow-hidden rounded-2xl border border-borda shadow-xl"
    >
      <div aria-hidden="true" inert>
        <CartazLoja d={d} />
      </div>
    </a>
  );
}
