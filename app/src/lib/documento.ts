/**
 * CPF e CNPJ da distribuidora: checagem dos dígitos verificadores e formatação.
 * Negócio informal (sem CNPJ) se cadastra com o CPF do responsável.
 */

export type TipoDocumento = "cnpj" | "cpf";

export const soDigitos = (v: string) => v.replace(/\D/g, "");

export function cpfValido(v: string): boolean {
  const d = soDigitos(v);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  for (const n of [9, 10]) {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
    const dv = ((soma * 10) % 11) % 10;
    if (dv !== Number(d[n])) return false;
  }
  return true;
}

export function cnpjValido(v: string): boolean {
  const d = soDigitos(v);
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  for (const n of [12, 13]) {
    let soma = 0;
    let peso = n - 7;
    for (let i = 0; i < n; i++) {
      soma += Number(d[i]) * peso;
      peso = peso === 2 ? 9 : peso - 1;
    }
    const resto = soma % 11;
    const dv = resto < 2 ? 0 : 11 - resto;
    if (dv !== Number(d[n])) return false;
  }
  return true;
}

/** 12345678909 → 123.456.789-09 · 11222333000181 → 11.222.333/0001-81 (outros tamanhos ficam como estão). */
export function formatarDocumento(v: string): string {
  const d = soDigitos(v);
  if (d.length === 11) return d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
  if (d.length === 14) return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
  return v;
}

/** CPF parcial para listas (LGPD): ***.456.789-** */
export function mascararCpf(v: string): string {
  const d = soDigitos(v);
  if (d.length !== 11) return "***";
  return `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**`;
}

/** Como mostrar o documento da loja: CNPJ completo; CPF mascarado, a não ser que `completo`. */
export function documentoDaLoja(l: { documento: string; tipoDocumento: TipoDocumento }, completo = false): string {
  if (l.tipoDocumento === "cpf") return `CPF ${completo ? formatarDocumento(l.documento) : mascararCpf(l.documento)}`;
  return `CNPJ ${formatarDocumento(l.documento)}`;
}

/** Texto que o responsável de negócio sem CNPJ aceita no cadastro (guardado com data e hora). */
export const DECLARACAO_SEM_CNPJ =
  "Declaro que sou o responsável por este negócio, que as informações que dei são verdadeiras e que respondo pessoalmente pelos produtos que vendo e pelas entregas.";
