/** Marcas de água da loja: ficam num texto só, separadas por vírgula ("Cristal, Fonte Viva"). */
export const MAX_MARCAS = 10;
export const MAX_LETRAS_MARCA = 40;

export function separarMarcas(texto: string | null | undefined): string[] {
  const vistas = new Set<string>();
  return (texto ?? "")
    .split(/[,;\n]/)
    .map((m) => m.trim().replace(/\s+/g, " "))
    .filter((m) => {
      const chave = m.toLocaleLowerCase("pt-BR");
      if (!m || vistas.has(chave)) return false;
      vistas.add(chave);
      return true;
    });
}

/** Tira vazias e repetidas. Sem nenhuma marca, devolve null. */
export function arrumarMarcas(texto: string | null | undefined): string | null {
  return separarMarcas(texto).join(", ") || null;
}
