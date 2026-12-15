"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import CamposEndereco, { type CidadeEndereco } from "@/components/CamposEndereco";
import { cadastrarLoja, type EstadoForm } from "./actions";
import { enviarSemLimpar } from "@/lib/formulario";
import { DECLARACAO_SEM_CNPJ } from "@/lib/documento";

const DIAS = [
  [1, "Seg"],
  [2, "Ter"],
  [3, "Qua"],
  [4, "Qui"],
  [5, "Sex"],
  [6, "Sáb"],
  [0, "Dom"],
] as const;

export default function FormLoja({ cidades }: { cidades: CidadeEndereco[] }) {
  const [estado, enviar, enviando] = useActionState<EstadoForm, FormData>(cadastrarLoja, {});
  const [semCnpj, setSemCnpj] = useState(false);
  return (
    <form onSubmit={enviarSemLimpar(enviar)} className="pilha">
      <section className="cartao pilha">
        <h2 className="titulo-secao">Dados da loja</h2>
        <label className="campo">
          Nome da loja
          <input className="entrada" name="nome" required maxLength={80} placeholder="Ex.: Distribuidora Serra Sul" />
        </label>
        {!semCnpj && (
          <label className="campo">
            CNPJ (o MEI também tem CNPJ)
            <input className="entrada" name="documento" required inputMode="numeric" maxLength={20} placeholder="00.000.000/0000-00" />
          </label>
        )}
        <label className="escolha items-center">
          <input type="checkbox" name="semCnpj" checked={semCnpj} onChange={(e) => setSemCnpj(e.target.checked)} className="h-5 w-5 shrink-0 accent-verde" />
          Meu negócio ainda não tem CNPJ
        </label>
        {semCnpj && (
          <div className="pilha rounded-xl bg-cinza-claro p-3">
            <p className="text-sm text-tinta-suave">
              Sem problema: muitos negócios começam assim. Informe os dados de quem é o responsável pela loja. Só a equipe do ÁguaPrajá vê o CPF.
            </p>
            <label className="campo">
              Nome completo do responsável
              <input className="entrada" name="responsavelNome" required maxLength={100} autoComplete="name" />
            </label>
            <label className="campo">
              CPF do responsável
              <input className="entrada" name="cpf" required inputMode="numeric" maxLength={14} placeholder="000.000.000-00" />
            </label>
            <label className="escolha items-start">
              <input type="checkbox" name="declaracao" required className="mt-1 h-5 w-5 shrink-0 accent-verde" />
              <span className="text-sm">{DECLARACAO_SEM_CNPJ}</span>
            </label>
            <p className="text-xs text-tinta-suave">
              Dica: abrir um MEI é grátis e leva poucos minutos no gov.br. Quando tiver o CNPJ, é só informar em Ajustes.
            </p>
          </div>
        )}
        <label className="campo">
          WhatsApp da loja
          <input className="entrada" name="telefone" required inputMode="tel" placeholder="(94) 9 9999-9999" />
        </label>
        <label className="campo">
          Marcas de água que vende
          <input className="entrada" name="marcasAgua" maxLength={120} placeholder="Ex.: Cristal, Fonte Viva" />
        </label>
      </section>

      <section className="cartao pilha">
        <h2 className="titulo-secao">Endereço da loja</h2>
        <CamposEndereco comReferencia={false} cidades={cidades} />
      </section>

      <section className="cartao pilha">
        <h2 className="titulo-secao">Como você atende</h2>
        <label className="escolha items-center">
          <input type="checkbox" name="fazEntrega" defaultChecked className="h-5 w-5 shrink-0 accent-verde" />
          Faço entrega
        </label>
        <label className="escolha items-center">
          <input type="checkbox" name="fazRetirada" defaultChecked className="h-5 w-5 shrink-0 accent-verde" />
          Cliente pode retirar no balcão
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="campo">
            Entrego até (km)
            <input className="entrada" name="raioKm" inputMode="decimal" defaultValue="5" required />
          </label>
          <label className="campo">
            Taxa de entrega (R$)
            <input className="entrada" name="taxaEntrega" inputMode="decimal" defaultValue="0" required />
          </label>
        </div>
      </section>

      <section className="cartao pilha">
        <h2 className="titulo-secao">Preços</h2>
        <div className="grid grid-cols-2 gap-3">
          <label className="campo">
            Galão 20 L avulso (R$)
            <input className="entrada" name="precoGalao" inputMode="decimal" placeholder="15,00" required />
          </label>
          <label className="campo">
            Casco vazio (R$)
            <input className="entrada" name="precoCasco" inputMode="decimal" placeholder="25,00" required />
          </label>
        </div>
        <p className="text-sm text-tinta-suave">
          Depois, no painel, você cria seus planos mensais (a quantidade e o preço que quiser) e cadastra bebidas.
        </p>
      </section>

      <section className="cartao pilha">
        <h2 className="titulo-secao">Funcionamento</h2>
        <div className="flex flex-wrap gap-2">
          {DIAS.map(([v, t]) => (
            <label key={v} className="chip">
              <input type="checkbox" name="dias" value={v} defaultChecked={v !== 0} className="sr-only" />
              {t}
            </label>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="campo">
            Abre
            <input className="entrada" type="time" name="abre" defaultValue="07:00" required />
          </label>
          <label className="campo">
            Fecha
            <input className="entrada" type="time" name="fecha" defaultValue="19:00" required />
          </label>
        </div>
      </section>

      <section className="cartao pilha">
        <h2 className="titulo-secao">Regularização</h2>
        <label className="escolha items-start">
          <input type="checkbox" name="seloFiscal" className="mt-1 h-5 w-5 shrink-0 accent-verde" />
          <span className="text-sm">
            A água que vendo tem o <b>Selo Fiscal de Controle e Qualidade do Pará</b> (Lei 9.084/2020) e vasilhames dentro da validade.
          </span>
        </label>
        <label className="escolha items-start">
          <input type="checkbox" name="vendeAlcool" disabled={semCnpj} className="mt-1 h-5 w-5 shrink-0 accent-verde" />
          <span className="text-sm">
            Vendo <b>bebidas alcoólicas</b>, tenho alvará para isso e o entregador vai conferir documento com foto. Proibida a venda a menores de 18 anos.
            {semCnpj && <span className="block text-tinta-suave">Precisa de CNPJ: o alvará para bebida alcoólica exige CNPJ.</span>}
          </span>
        </label>
        <label className="escolha items-start">
          <input type="checkbox" name="termos" className="mt-1 h-5 w-5 shrink-0 accent-verde" />
          <span className="text-sm">
            Aceito os <Link href="/termos" target="_blank" className="font-semibold text-verde underline">termos de uso</Link>. A loja é responsável pela venda, nota fiscal e entrega.
          </span>
        </label>
      </section>

      {estado.erro && <p role="alert" className="aviso-erro">{estado.erro}</p>}
      <button className="botao" disabled={enviando}>
        {enviando ? "Enviando…" : "Enviar cadastro para análise"}
      </button>
    </form>
  );
}
