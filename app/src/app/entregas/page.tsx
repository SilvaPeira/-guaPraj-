import type { Metadata } from "next";
import Link from "next/link";
import { agendaDoDia, exigirOperador, garantirEntregasDaLoja } from "@/lib/operacao";
import { paraCartao } from "@/lib/cartao-pedido";
import { agoraLocal, dataBonita, somarDias } from "@/lib/tempo";
import { linksDaRota, ordenarRota } from "@/lib/rota";
import { Topo, Vazio } from "@/components/ui";
import AgendaLoja from "@/components/AgendaLoja";
import AtivarAvisos from "@/components/AtivarAvisos";
import BotaoInstalar from "@/components/BotaoInstalar";
import { chavePublicaPush } from "@/lib/notificar";
import { sair } from "../entrar/actions";
import RotaEntregas from "./RotaEntregas";

export const metadata: Metadata = { title: "Entregas" };

const A_FAZER = ["confirmado", "separacao", "saiu", "chegou"];

// Tela do entregador: as entregas de hoje já confirmadas pela loja que são dele,
// a rota para fazê-las, e as que ainda estão sem entregador (ele pode pegar).
export default async function Entregas() {
  const { loja, db, usuario } = await exigirOperador();
  const agora = agoraLocal();
  const hoje = agora.data;
  await garantirEntregasDaLoja(db, loja.id, hoje);
  const pedidos = (await agendaDoDia(db, loja.id, hoje))
    .filter((p) => p.modo === "entrega" && ["confirmado", "separacao", "saiu", "chegou", "entregue", "nao_entregue"].includes(p.status))
    .filter((p) => p.entregadorId === usuario.id || p.entregadorId === null)
    .map(paraCartao);
  const livres = pedidos.filter((p) => p.entregadorId === null);
  const minhas = pedidos.filter((p) => p.entregadorId === usuario.id);

  // Rota: só as que ainda faltam fazer, com endereço no mapa. Sai da loja.
  const fazer = minhas.filter((p) => A_FAZER.includes(p.status) && p.endereco);
  const rota = ordenarRota(
    loja.lat && loja.lng ? { lat: loja.lat, lng: loja.lng } : null,
    fazer.map((p) => ({ ...p, lat: p.endereco!.lat, lng: p.endereco!.lng })),
  );
  // Os cartões seguem a ordem da rota; as já feitas vão para o fim.
  const ordemRota = new Map(rota.map((p, i) => [p.id, i]));
  const minhasOrdenadas = [...minhas].sort((a, b) => (ordemRota.get(a.id) ?? 999) - (ordemRota.get(b.id) ?? 999));
  const pendentes = minhas.filter((p) => A_FAZER.includes(p.status)).length;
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

        <RotaEntregas
          paradas={rota.map((p) => ({
            id: p.id,
            numero: p.numero,
            cliente: p.clienteNome,
            endereco: p.endereco!.linha,
            bairro: p.endereco!.bairro,
            horario: p.tipoHorario === "imediato" ? `até ${p.horaFim}` : p.horaInicio === p.horaFim ? p.horaInicio : `${p.horaInicio}–${p.horaFim}`,
          }))}
          links={linksDaRota(rota.map((p) => ({ lat: p.endereco!.lat, lng: p.endereco!.lng })))}
          geradaAs={agora.hora}
        />

        <div className="flex items-center justify-between gap-2">
          <h2 className="titulo-secao">Suas entregas</h2>
          <span className="flex gap-3">
            <Link href="/entregas/feitas" className="link-texto text-sm">
              Entregas feitas
            </Link>
            <Link href="/conta/senha" className="link-texto text-sm">
              Alterar senha
            </Link>
          </span>
        </div>
        <p className="aviso-info text-sm">
          {pendentes ? `${pendentes} entrega(s) para fazer.` : minhas.length ? "Tudo entregue por hoje." : "A loja ainda não passou nenhuma entrega para você hoje."} Só aparecem as
          entregas que a loja já confirmou.
        </p>
        {minhas.length > 0 && <AgendaLoja pedidos={minhasOrdenadas} ehDono={false} amanha={amanha} meuId={usuario.id} />}

        <h2 className="titulo-secao">Sem entregador</h2>
        {livres.length === 0 ? (
          <Vazio>Nenhuma entrega sem entregador.</Vazio>
        ) : (
          <>
            <p className="text-sm text-tinta-suave">Vai fazer alguma destas? Toque em “Pegar esta entrega” para ela ficar com você e entrar na sua rota.</p>
            <AgendaLoja pedidos={livres} ehDono={false} amanha={amanha} meuId={usuario.id} />
          </>
        )}
      </main>
    </>
  );
}
