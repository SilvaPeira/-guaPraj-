"use client";

import { useState } from "react";
import { ESTADOS_CASCO } from "@/lib/cascos";
import { removerCasco, salvarCasco } from "./actions";

/** Um casco do local (número, validade, estado): bloqueado até tocar em "Editar". */
export default function LinhaCasco({ localId, c, perto }: { localId: string; c: { id: string; codigo: string | null; validade: string | null; estado: string }; perto: boolean }) {
  const [editando, setEditando] = useState(false);
  const [chave, setChave] = useState(0);
  return (
    <li className="flex flex-wrap items-end gap-2">
      <form
        key={chave}
        action={async (fd) => {
          await salvarCasco(fd);
          setEditando(false);
        }}
        className="flex flex-wrap items-end gap-2"
      >
        <input type="hidden" name="localId" value={localId} />
        <input type="hidden" name="cascoId" value={c.id} />
        <fieldset disabled={!editando} className="flex flex-wrap items-end gap-2">
          <input name="codigo" defaultValue={c.codigo ?? ""} placeholder="Nº" aria-label="Número do casco" className="entrada w-20 disabled:bg-fundo" />
          <input name="validade" type="date" defaultValue={c.validade ?? ""} aria-label="Validade" className={`entrada w-40 disabled:bg-fundo ${perto ? "border-terra" : ""}`} />
          <select name="estado" defaultValue={c.estado} aria-label="Estado" className="entrada w-32 disabled:bg-fundo">
            {ESTADOS_CASCO.map(([v, n]) => (
              <option key={v} value={v}>
                {n}
              </option>
            ))}
          </select>
        </fieldset>
        {editando ? (
          <>
            <button type="button" className="botao-peq-sec" onClick={() => (setEditando(false), setChave((k) => k + 1))}>
              Cancelar
            </button>
            <button className="botao-peq">Salvar</button>
          </>
        ) : (
          <button type="button" className="botao-peq-sec" onClick={() => setEditando(true)}>
            Editar
          </button>
        )}
      </form>
      <form action={removerCasco}>
        <input type="hidden" name="localId" value={localId} />
        <input type="hidden" name="cascoId" value={c.id} />
        <button className="link-texto text-sm">Tirar</button>
      </form>
    </li>
  );
}
