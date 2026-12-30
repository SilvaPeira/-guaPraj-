"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_LETRAS_MARCA, MAX_MARCAS, separarMarcas } from "@/lib/marcas-agua";

/** Marcas de água que a loja vende: uma por linha. Vai no formulário como um texto só (campo "marcasAgua"). */
export default function CampoMarcas({ inicial = "", editando = true }: { inicial?: string; editando?: boolean }) {
  const proximo = useRef(1);
  const [linhas, setLinhas] = useState(() => {
    const marcas = separarMarcas(inicial);
    return (marcas.length ? marcas : [""]).map((texto, i) => ({ id: -i, texto }));
  });
  const [focar, setFocar] = useState<number | null>(null);
  const campos = useRef(new Map<number, HTMLInputElement>());
  useEffect(() => {
    if (focar !== null) campos.current.get(focar)?.focus();
  }, [focar]);

  function adicionar() {
    const id = proximo.current++;
    setLinhas((l) => [...l, { id, texto: "" }]);
    setFocar(id);
  }

  return (
    <div className="campo">
      <span>Marcas de água que vende</span>
      <input type="hidden" name="marcasAgua" value={linhas.map((l) => l.texto).join(",")} />
      {linhas.map((l, i) => (
        <div key={l.id} className="flex items-center gap-2">
          <input
            ref={(el) => {
              if (el) campos.current.set(l.id, el);
              else campos.current.delete(l.id);
            }}
            className="entrada min-w-0 flex-1"
            aria-label={i === 0 ? "Marcas de água que vende" : `Marca ${i + 1}`}
            maxLength={MAX_LETRAS_MARCA}
            value={l.texto}
            placeholder={i === 0 ? "Ex.: Cristal" : "Nome da outra marca"}
            onChange={(e) => {
              const texto = e.target.value;
              setLinhas((ls) => ls.map((x) => (x.id === l.id ? { ...x, texto } : x)));
            }}
          />
          {editando && linhas.length > 1 && (
            <button
              type="button"
              className="botao-peq-perigo shrink-0"
              aria-label={`Tirar ${l.texto.trim() || `marca ${i + 1}`}`}
              onClick={() => setLinhas((ls) => ls.filter((x) => x.id !== l.id))}
            >
              Tirar
            </button>
          )}
        </div>
      ))}
      {editando && linhas.length < MAX_MARCAS && (
        <button type="button" className="botao-peq-sec self-start" onClick={adicionar}>
          + Adicionar outra marca
        </button>
      )}
    </div>
  );
}
