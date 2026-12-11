"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { enderecoDaCoordenada, mesmaCidade } from "@/lib/geocodificar";

const MapaPin = dynamic(() => import("./MapaPin"), {
  ssr: false,
  loading: () => <div className="h-72 w-full animate-pulse rounded-2xl bg-borda" />,
});

export type EnderecoInicial = {
  logradouro?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  referencia?: string | null;
  cep?: string | null;
  lat?: number | null;
  lng?: number | null;
};

export type CidadeEndereco = { nome: string; uf: string; lat: number; lng: number };

type Aviso = { preenchidos: string[]; faltando: string[]; cidadeFora?: string | null; falhou?: boolean };

/** Campos de endereço + mapa. Usado pelo cliente e pela loja. As cidades vêm do painel admin. */
export default function CamposEndereco({
  inicial,
  comReferencia = true,
  cidades,
}: {
  inicial?: EnderecoInicial | null;
  comReferencia?: boolean;
  cidades: CidadeEndereco[];
}) {
  const posSalva = inicial?.lat != null && inicial?.lng != null ? { lat: inicial.lat, lng: inicial.lng } : null;
  const atendida = cidades.find((c) => c.nome === inicial?.cidade);
  const [nomeCidade, setNomeCidade] = useState(atendida?.nome ?? cidades[0]?.nome ?? "");
  // Onde o mapa abre: o ponto salvo (na cidade salva) ou o achado pelo GPS.
  const [pino, setPino] = useState<{ cidade: string; lat: number; lng: number } | null>(posSalva && atendida ? { cidade: atendida.nome, ...posSalva } : null);
  const [bairro, setBairro] = useState(inicial?.bairro ?? "");
  const [rua, setRua] = useState(inicial?.logradouro ?? "");
  const [numero, setNumero] = useState(inicial?.numero ?? "");
  const [cep, setCep] = useState(inicial?.cep ?? "");
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const cidade = cidades.find((c) => c.nome === nomeCidade);

  /** GPS achou a posição: busca o endereço daquele ponto e preenche o que vier. */
  async function aoLocalizar(lat: number, lng: number): Promise<string | null> {
    const e = await enderecoDaCoordenada(lat, lng);
    if (!e) {
      setAviso({ preenchidos: [], faltando: [], falhou: true });
      return null;
    }
    const preenchidos: string[] = [];
    const faltando: string[] = [];
    let cidadeFora: string | null = null;

    if (e.cidade) {
      const c = cidades.find((x) => mesmaCidade(x.nome, e.cidade!));
      if (c) {
        preenchidos.push("cidade");
        setPino({ cidade: c.nome, lat, lng });
        setNomeCidade(c.nome);
      } else {
        cidadeFora = e.cidade;
      }
    } else faltando.push("cidade");
    if (e.bairro) {
      setBairro(e.bairro);
      preenchidos.push("bairro");
    } else faltando.push("bairro");
    if (e.rua) {
      setRua(e.rua);
      preenchidos.push("rua");
    } else faltando.push("rua");
    if (e.numero) {
      setNumero(e.numero);
      preenchidos.push("número");
    } else faltando.push("número");
    if (e.cep) {
      setCep(e.cep);
      preenchidos.push("CEP");
    } else faltando.push("CEP");
    setAviso({ preenchidos, faltando, cidadeFora });
    return null;
  }

  return (
    <>
      <div className="grid grid-cols-[1fr_auto] gap-3">
        <label className="campo">
          Cidade
          <select
            className="entrada"
            name="cidade"
            value={nomeCidade}
            onChange={(e) => {
              setNomeCidade(e.target.value);
              setPino(null);
            }}
            required
          >
            {!cidades.length && <option value="">Nenhuma cidade atendida ainda</option>}
            {cidades.map((c) => (
              <option key={c.nome} value={c.nome}>
                {c.nome} – {c.uf}
              </option>
            ))}
          </select>
        </label>
        <div className="campo">
          Estado / País
          <span className="flex min-h-12 items-center rounded-[var(--raio-campo,12px)] bg-fundo px-3.5 font-normal" aria-live="polite">
            {cidade ? `${cidade.uf} · Brasil` : "—"}
          </span>
        </div>
      </div>
      {inicial?.cidade && !atendida && (
        <span className="-mt-1 text-xs font-normal text-terra-esc">Ainda não atendemos {inicial.cidade}. Escolha uma das cidades da lista.</span>
      )}
      <div className="campo">
        Onde fica? Marque no mapa
        {/* Trocar a cidade reabre o mapa no centro dela; se a troca veio do GPS, abre no ponto achado. */}
        <MapaPin
          key={nomeCidade}
          inicial={pino && pino.cidade === nomeCidade ? { lat: pino.lat, lng: pino.lng } : null}
          cidade={cidade?.nome}
          uf={cidade?.uf}
          centro={cidade ? { lat: cidade.lat, lng: cidade.lng } : undefined}
          aoLocalizar={aoLocalizar}
        />
      </div>
      {aviso && <AvisoLocalizacao aviso={aviso} />}
      <div className="grid grid-cols-[1fr_9rem] gap-3">
        <label className="campo">
          Bairro
          <input className="entrada" name="bairro" required maxLength={80} value={bairro} onChange={(e) => setBairro(e.target.value)} placeholder="Ex.: Novo Brasil" />
        </label>
        <label className="campo">
          CEP
          <input
            className="entrada"
            name="cep"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={9}
            value={cep}
            onChange={(e) => setCep(e.target.value)}
            placeholder="00000-000"
          />
        </label>
      </div>
      <label className="campo">
        Rua
        <input className="entrada" name="logradouro" required maxLength={120} autoComplete="address-line1" value={rua} onChange={(e) => setRua(e.target.value)} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="campo">
          Número
          <input className="entrada" name="numero" maxLength={20} value={numero} onChange={(e) => setNumero(e.target.value)} placeholder="ou S/N" />
        </label>
        <label className="campo">
          Complemento
          <input className="entrada" name="complemento" maxLength={80} defaultValue={inicial?.complemento ?? ""} />
        </label>
      </div>
      {comReferencia && (
        <label className="campo">
          Ponto de referência
          <input className="entrada" name="referencia" maxLength={160} defaultValue={inicial?.referencia ?? ""} placeholder="Ex.: portão verde, ao lado da igreja" />
          <span className="text-xs font-normal text-tinta-suave">Ajuda muito o entregador em rua sem número.</span>
        </label>
      )}
    </>
  );
}

function AvisoLocalizacao({ aviso }: { aviso: Aviso }) {
  if (aviso.falhou) {
    return <p className="aviso-erro text-sm">Marcamos o ponto no mapa, mas não conseguimos buscar o endereço agora. Preencha os campos abaixo.</p>;
  }
  const lista = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} e ${xs.at(-1)}` : xs[0]);
  return (
    <div className={`${aviso.faltando.length || aviso.cidadeFora ? "aviso-info" : "aviso-ok"} pilha text-sm`} role="status">
      {aviso.preenchidos.length > 0 && <span>Preenchemos {lista(aviso.preenchidos)} pela sua localização. Confira abaixo.</span>}
      {aviso.cidadeFora && (
        <span className="font-semibold text-terra-esc">Pela localização você está em {aviso.cidadeFora}, que ainda não atendemos. Escolha uma das cidades da lista.</span>
      )}
      {aviso.faltando.length > 0 && (
        <span>
          <b>Não encontramos {lista(aviso.faltando)} nesse ponto</b>
          {aviso.faltando.includes("número") ? ". Digite o número da casa (ou S/N) e um ponto de referência." : ". Preencha à mão."}
        </span>
      )}
    </div>
  );
}
