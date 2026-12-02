import type { Metadata } from "next";
import { agendaDoDia, exigirOperador, garantirEntregasDaLoja } from "@/lib/operacao";
import { paraCartao } from "@/lib/cartao-pedido";
import { agoraLocal, dataBonita, somarDias } from "@/lib/tempo";
import { Topo, Vazio } from "@/components/ui";
import AgendaLoja from "@/components/AgendaLoja";
import AtivarAvisos from "@/components/AtivarAvisos";
import BotaoInstalar from "@/components/BotaoInstalar";
import { chavePublicaPush } from "@/lib/notificar";
import { sair } from "../entrar/actions";

export const metadata: Metadata = { title: "Entregas" };

// Tela do entregador: as entregas de hoje já confirmadas pela loja que são dele,
// e as que ainda estão sem entregador (ele pode pegar).
export default async function Entregas() {
  const { loja, db, usuario } = await exigirOperador();
  const hoje = agoraLocal().data;
  await garantirEntregasDaLoja(db, loja.id, hoje);
  const pedidos = (await agendaDoDia(db, loja.id, hoje))
    .filter((p) => p.modo === "entrega" && ["confirmado", "separacao", "saiu", "entregue", "nao_entregue"].includes(p.status))
    .filter((p) => p.entregadorId === usuario.id || p.entregadorId === null)
    .map(paraCartao);
  const minhas = pedidos.filter((p) => p.entregadorId === usuario.id);
  const livres = pedidos.filter((p) => p.entregadorId === null);
  const pendentes = minhas.filter((p) => ["confirmado", "separacao", "saiu"].includes(p.status)).length;
  const amanha = somarDias(hoje, 1);

  return (
    <>
      <Topo
        titulo={`Entregas · ${dataBonita(hoje, hoje)}`}
        subtitulo={`${usuario.nome ?? "Entregador"} · ${loja.nome}`}
        acao={
          <form action={sair}>
            <button className="link-texto">Sair</button>
          </form>
        }
      />
      <main className="conteudo">
        <AtivarAvisos chavePublica={chavePublicaPush()} para="entregador" soConvite />
        <BotaoInstalar nome="ÁguaPrajá" />

        <h2 className="titulo-secao">Suas entregas</h2>
        <p className="aviso-info text-sm">
          {pendentes ? `${pendentes} entrega(s) para fazer.` : minhas.length ? "Tudo entregue por hoje." : "A loja ainda não passou nenhuma entrega para você hoje."} Só aparecem as
          entregas que a loja já confirmou.
        </p>
        {minhas.length > 0 && <AgendaLoja pedidos={minhas} ehDono={false} amanha={amanha} meuId={usuario.id} />}

        <h2 className="titulo-secao">Sem entregador</h2>
        {livres.length === 0 ? (
          <Vazio>Nenhuma entrega sem entregador.</Vazio>
        ) : (
          <>
            <p className="text-sm text-tinta-suave">Vai fazer alguma destas? Toque em “Pegar esta entrega” para ela ficar com você.</p>
            <AgendaLoja pedidos={livres} ehDono={false} amanha={amanha} meuId={usuario.id} />
          </>
        )}
      </main>
    </>
  );
}
