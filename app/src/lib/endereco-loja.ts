// O endereço da loja é guardado num texto só: "Rua, número, complemento".

export function juntarEndereco(e: { logradouro: string; numero?: string | null; complemento?: string | null }): string {
  return [e.logradouro, e.numero, e.complemento].filter(Boolean).join(", ");
}

/** Separa para os campos de edição. Juntar de novo dá sempre o mesmo texto. */
export function separarEndereco(texto: string): { logradouro: string; numero: string | null; complemento: string | null } {
  const [logradouro, segundo, ...resto] = texto.split(", ");
  if (segundo === undefined) return { logradouro, numero: null, complemento: null };
  const ehNumero = segundo.length <= 20 && (/^\d/.test(segundo) || /^s\/?n/i.test(segundo));
  return ehNumero
    ? { logradouro, numero: segundo, complemento: resto.join(", ") || null }
    : { logradouro, numero: null, complemento: [segundo, ...resto].join(", ") };
}
