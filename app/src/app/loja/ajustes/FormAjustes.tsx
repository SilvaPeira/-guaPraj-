"use client";

import { useActionState, useState } from "react";
import type { RegrasHorario } from "@/db/schema";
import { salvarAjustes, type EstadoForm } from "./actions";
import { BotoesEdicao, useEdicao } from "@/components/Edicao";
import { enviarSemLimpar } from "@/lib/formulario";

const DIAS = [
  [1, "Seg"],
  [2, "Ter"],
  [3, "Qua"],
  [4, "Qui"],
  [5, "Sex"],
  [6, "Sáb"],
  [0, "Dom"],
] as const;

type Props = {
  fazEntrega: boolean;
  fazRetirada: boolean;
  raioKm: number;
  taxaEntregaCentavos: number;
  vendeAlcool: boolean;
  vendeGas: boolean;
  /** Número da autorização da ANP já informado (opcional). */
  gasAutorizacaoAnp: string | null;
  /** Loja sem CNPJ (CPF do responsável): não pode vender álcool. */
  semCnpj: boolean;
  confirmaAutomatico: boolean;
  regras: RegrasHorario;
};

const reais = (c: number) => (c / 100).toFixed(2).replace(".", ",");

function Marcar({ nome, rotulo, ligado, bloqueado = false, children }: { nome: string; rotulo: string; ligado: boolean; bloqueado?: boolean; children?: React.ReactNode }) {
  return (
    <label className="escolha items-start">
      <input type="checkbox" name={nome} defaultChecked={ligado} disabled={bloqueado} className="mt-1 h-5 w-5 shrink-0 accent-verde" />
      <span className="flex flex-col gap-0.5">
        <span className="font-semibold">{rotulo}</span>
        {children && <span className="text-sm text-tinta-suave">{children}</span>}
      </span>
    </label>
  );
}

/** Gás de cozinha (GLP): exige a declaração de autorização da ANP; o número é opcional. */
function SecaoGas({ vendeGas, anp }: { vendeGas: boolean; anp: string | null }) {
  const [ligado, setLigado] = useState(vendeGas);
  return (
    <section className="cartao pilha">
      <h2 className="titulo-secao">Gás de cozinha (GLP)</h2>
      <label className="escolha items-start">
        <input type="checkbox" name="vendeGas" checked={ligado} onChange={(e) => setLigado(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-verde" />
        <span className="flex flex-col gap-0.5">
          <span className="font-semibold">Vendo gás de cozinha</span>
          <span className="text-sm text-tinta-suave">Os clientes veem os botijões no app, com troca (entregam o vazio) ou completo. Ao desligar, o gás sai do catálogo.</span>
        </span>
      </label>
      {ligado && (
        <>
          <label className="escolha items-start bg-terra-claro">
            <input type="checkbox" name="gasDeclaracao" defaultChecked={vendeGas} required className="mt-1 h-5 w-5 shrink-0 accent-verde" />
            <span className="text-sm">
              <b>Declaro</b> que a loja tem autorização da ANP (Agência Nacional do Petróleo) para revenda de GLP, válida e em dia, e que segue as normas de
              armazenamento, transporte e segurança dos botijões. A responsabilidade por essa informação é da loja.
            </span>
          </label>
          <label className="campo">
            Nº da autorização da ANP (opcional)
            <input className="entrada" name="gasAnp" maxLength={40} defaultValue={anp ?? ""} placeholder="Ex.: 123456" />
            <span className="text-xs font-normal text-tinta-suave">Uma segurança a mais: ajuda o ÁguaPrajá a confirmar a sua revenda, se for preciso.</span>
          </label>
        </>
      )}
    </section>
  );
}

export default function FormAjustes(p: Props) {
  const [estado, enviar, enviando] = useActionState<EstadoForm, FormData>(salvarAjustes, {});
  const ed = useEdicao(estado);
  const r = p.regras;
  return (
    <form key={ed.chave} onSubmit={enviarSemLimpar(enviar)} className="pilha">
      {!ed.editando && <BotoesEdicao ed={ed} textoEditar="Editar ajustes" />}
      <fieldset disabled={!ed.editando} className="pilha">
      <section className="cartao pilha">
        <h2 className="titulo-secao">Atendimento</h2>
        <Marcar nome="fazEntrega" rotulo="Faço entrega" ligado={p.fazEntrega} />
        <Marcar nome="fazRetirada" rotulo="Cliente pode retirar no balcão" ligado={p.fazRetirada} />
        <div className="grid grid-cols-2 gap-3">
          <label className="campo">
            Entrego até (km)
            <input className="entrada" name="raioKm" inputMode="decimal" defaultValue={String(p.raioKm).replace(".", ",")} />
          </label>
          <label className="campo">
            Taxa de entrega (R$)
            <input className="entrada" name="taxaEntrega" inputMode="decimal" defaultValue={reais(p.taxaEntregaCentavos)} />
          </label>
        </div>
      </section>

      <section className="cartao pilha">
        <h2 className="titulo-secao">Funcionamento</h2>
        <div className="flex flex-wrap gap-2">
          {DIAS.map(([v, t]) => (
            <label key={v} className="chip">
              <input type="checkbox" name="dias" value={v} defaultChecked={r.dias.includes(v)} className="sr-only" />
              {t}
            </label>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="campo">
            Abre
            <input className="entrada" type="time" name="abre" defaultValue={r.abre} />
          </label>
          <label className="campo">
            Fecha
            <input className="entrada" type="time" name="fecha" defaultValue={r.fecha} />
          </label>
        </div>
      </section>

      <section className="cartao pilha">
        <h2 className="titulo-secao">Horários que o cliente pode escolher</h2>
        <p className="text-sm text-tinta-suave">Período (manhã/tarde) e janela sempre ficam disponíveis. Prometa só o que consegue cumprir.</p>
        <Marcar nome="aceitaImediato" rotulo="Aceito pedido “o quanto antes”" ligado={r.aceitaImediato}>
          Para quem ficou sem água agora.
        </Marcar>
        <label className="campo">
          Prazo máximo do “o quanto antes” (minutos)
          <input className="entrada" name="prazoImediatoMin" inputMode="numeric" defaultValue={r.prazoImediatoMin} />
          <span className="text-xs font-normal text-tinta-suave">
            Quem escolhe paga a taxa extra, então é a opção mais rápida: o cliente espera algo como 20 a 30 minutos.
          </span>
        </label>
        <Marcar nome="aceitaExato" rotulo="Aceito horário exato (ex.: 10h20)" ligado={r.aceitaExato}>
          Para quem só está em casa no intervalo do trabalho.
        </Marcar>
        <div className="grid grid-cols-2 gap-3">
          <label className="campo">
            Tamanho mínimo da janela (min)
            <input className="entrada" name="janelaMinimaMin" inputMode="numeric" defaultValue={r.janelaMinimaMin} />
          </label>
          <label className="campo">
            Entregas por janela
            <input className="entrada" name="capacidadePorJanela" inputMode="numeric" defaultValue={r.capacidadePorJanela} />
          </label>
        </div>
        <p className="-mt-1 text-xs text-tinta-suave">
          A janela é o intervalo que o cliente escolhe para receber, como “entre 14h e 15h”. Não é prazo de entrega: ela começa, no mínimo, 1 hora
          depois do pedido.
        </p>
        <label className="campo">
          Taxa extra para imediato / horário exato (R$)
          <input className="entrada" name="taxaExtra" inputMode="decimal" defaultValue={reais(r.taxaExtraCentavos)} />
          <span className="text-xs font-normal text-tinta-suave">Compensa sair fora da rota. Pode ser 0.</span>
        </label>
      </section>

      <section className="cartao pilha">
        <h2 className="titulo-secao">Planos</h2>
        <label className="campo">
          Galões não usados que passam para o mês seguinte
          <input className="entrada" name="limiteAcumulo" inputMode="numeric" defaultValue={r.limiteAcumulo ?? 4} />
          <span className="text-xs font-normal text-tinta-suave">Use 0 para não acumular.</span>
        </label>
      </section>

      <section className="cartao pilha">
        <h2 className="titulo-secao">Confirmação dos pedidos</h2>
        <Marcar nome="confirmaAutomatico" rotulo="Confirmar os pedidos automaticamente" ligado={p.confirmaAutomatico}>
          Pedido novo e entrega do plano já chegam confirmados: o cliente recebe a confirmação na hora e, se você tem um entregador só, a entrega vai
          direto para ele. Desligado, você confirma cada pedido na agenda.
        </Marcar>
      </section>

      <section className="cartao pilha">
        <h2 className="titulo-secao">Bebida alcoólica</h2>
        <Marcar nome="vendeAlcool" rotulo="Vendo bebidas alcoólicas (18+)" ligado={p.vendeAlcool && !p.semCnpj} bloqueado={p.semCnpj}>
          {p.semCnpj
            ? "Precisa de CNPJ: o alvará para bebida alcoólica exige CNPJ. Informe o CNPJ da loja acima para liberar."
            : "Tenho alvará, e o entregador confere documento com foto. Ao desligar, os itens alcoólicos saem do catálogo."}
        </Marcar>
      </section>

      <SecaoGas vendeGas={p.vendeGas} anp={p.gasAutorizacaoAnp} />

      </fieldset>
      {estado.erro && <p role="alert" className="aviso-erro">{estado.erro}</p>}
      {estado.ok && <p role="status" className="aviso-ok">{estado.ok}</p>}
      {ed.editando && <BotoesEdicao ed={ed} salvando={enviando} textoSalvar="Salvar ajustes" />}
    </form>
  );
}
