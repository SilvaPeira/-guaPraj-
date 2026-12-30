import type { Metadata } from "next";
import { exigirLoja } from "@/lib/loja";
import { Topo } from "@/components/ui";
import BotaoAjuda from "@/components/BotaoAjuda";
import { sair } from "@/app/entrar/actions";
import FormAjustes from "./FormAjustes";
import Link from "next/link";
import { situacaoDaLoja } from "@/lib/planos-app";
import BotaoInstalar from "@/components/BotaoInstalar";
import { mostrarGuia } from "../guia-actions";
import FormCnpj from "./FormCnpj";
import { documentoDaLoja } from "@/lib/documento";

export const metadata: Metadata = { title: "Ajustes da loja" };

export default async function Ajustes() {
  const { loja } = await exigirLoja();
  const plano = await situacaoDaLoja(loja.id);
  return (
    <>
      <Topo largo
        titulo="Ajustes"
        subtitulo={loja.nome}
        acao={
          <div className="flex items-center gap-3">
            <form action={sair}>
              <button className="link-texto">Sair</button>
            </form>
            <BotaoAjuda slug="entrega-horarios" titulo="Configurar entrega e horários" />
          </div>
        }
      />
      <main className="conteudo largo">
        <Link href="/loja/dados" className="cartao flex items-center justify-between gap-2">
          <span>
            <b className="block">Dados da loja</b>
            <span className="text-sm text-tinta-suave">Nome, responsável, WhatsApp, endereço e celular de entrada</span>
          </span>
          <span aria-hidden="true">›</span>
        </Link>
        <Link href="/loja/pagamentos" className="cartao flex items-center justify-between gap-2">
          <span>
            <b className="block">Pagamentos: Pix e Mercado Pago</b>
            <span className="text-sm text-tinta-suave">Sua chave Pix para receber na entrega e o pagamento pelo app</span>
          </span>
          <span aria-hidden="true">›</span>
        </Link>
        <Link href="/loja/plano" className="cartao flex items-center justify-between gap-2">
          <span>
            <b className="block">Meu plano AJTech</b>
            <span className="text-sm text-tinta-suave">{plano.vigente?.nome ?? "Fase de testes"}{plano.vencido ? " · aguardando pagamento" : ""}</span>
          </span>
          <span aria-hidden="true">›</span>
        </Link>
        <Link href="/loja/cascos/regras" className="cartao flex items-center justify-between gap-2">
          <span>
            <b className="block">Cascos: comodato, aluguel e validade</b>
            <span className="text-sm text-tinta-suave">Empréstimo e aluguel de cascos, prazos, caução e validade dos galões</span>
          </span>
          <span aria-hidden="true">›</span>
        </Link>
        <Link href="/loja/ajuda" className="cartao flex items-center justify-between gap-2">
          <span>
            <b className="block">Aprenda a usar</b>
            <span className="text-sm text-tinta-suave">Passo a passo do catálogo, planos, agenda, entregadores e mais</span>
          </span>
          <span aria-hidden="true">›</span>
        </Link>
        <Link href="/loja/divulgar" className="cartao flex items-center justify-between gap-2">
          <span>
            <b className="block">Divulgar para os clientes</b>
            <span className="text-sm text-tinta-suave">Mensagens prontas, status do WhatsApp e cartaz com QR code</span>
          </span>
          <span aria-hidden="true">›</span>
        </Link>
        {loja.guia?.oculto && (
          <form action={mostrarGuia}>
            <button className="cartao flex w-full items-center justify-between gap-2 text-left">
              <span>
                <b className="block">Primeiros passos</b>
                <span className="text-sm text-tinta-suave">Mostrar de novo o guia no Início</span>
              </span>
              <span aria-hidden="true">›</span>
            </button>
          </form>
        )}
        <Link href="/conta/senha" className="cartao flex items-center justify-between gap-2">
          <span>
            <b className="block">Alterar senha</b>
            <span className="text-sm text-tinta-suave">A senha que você usa para entrar no app</span>
          </span>
          <span aria-hidden="true">›</span>
        </Link>
        <section className="cartao pilha">
          <b>App AJTech</b>
          <p className="text-sm text-tinta-suave">
            Instale no celular ou no computador para abrir a agenda com um toque e receber os avisos de pedido. Seus entregadores instalam o mesmo
            app e entram com o celular deles.
          </p>
          <BotaoInstalar nome="AJTech" />
        </section>
        {loja.tipoDocumento === "cpf" ? (
          <FormCnpj cpfMascarado={documentoDaLoja(loja)} />
        ) : (
          <p className="text-sm text-tinta-suave">Documento da loja: {documentoDaLoja(loja)}</p>
        )}
        <FormAjustes
          fazEntrega={loja.fazEntrega}
          fazRetirada={loja.fazRetirada}
          raioKm={loja.raioKm}
          taxaEntregaCentavos={loja.taxaEntregaCentavos}
          vendeAlcool={loja.vendeAlcool}
          vendeGas={loja.vendeGas}
          gasAutorizacaoAnp={loja.gasAutorizacaoAnp}
          semCnpj={loja.tipoDocumento === "cpf"}
          confirmaAutomatico={loja.confirmaAutomatico}
          regras={loja.regrasHorario}
        />
      </main>
    </>
  );
}
