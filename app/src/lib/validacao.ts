import { z } from "zod";


const texto = (min: number, max: number, msg: string) => z.string().trim().min(min, msg).max(max);
const opcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));
// Campo vazio NÃO pode virar 0 (z.coerce faria "" → 0, um ponto no oceano): sem pino marcado, recusa.
const coord = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
    z.number({ message: "Marque o ponto no mapa." }).refine((v) => Number.isFinite(v) && v >= min && v <= max && v !== 0, "Marque o ponto no mapa."),
  );

export const esquemaEndereco = z.object({
  logradouro: texto(3, 120, "Informe a rua."),
  numero: opcional(20),
  complemento: opcional(80),
  bairro: texto(2, 80, "Informe o bairro."),
  // A lista de cidades atendidas fica no banco (painel admin); a action confere com erroCidade().
  cidade: z.string().trim().min(2, "Escolha a cidade.").max(80),
  referencia: opcional(160),
  cep: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ?? "").replace(/\D/g, ""))
    .refine((v) => v === "" || v.length === 8, "CEP com 8 números (ex.: 68537-000), ou deixe em branco.")
    .transform((v) => (v ? `${v.slice(0, 5)}-${v.slice(5)}` : null)),
  lat: coord(-90, 90),
  lng: coord(-180, 180),
});

/** Converte reais digitados ("15", "15,50", "R$ 2,00") em centavos. */
export function reaisParaCentavos(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const s = String(v).replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 && n < 100000 ? Math.round(n * 100) : null;
}

export function formatarReais(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** Primeiro erro de um parse do zod, para mostrar ao usuário. */
export function primeiroErro(e: z.ZodError): string {
  return e.issues[0]?.message ?? "Confira os dados.";
}
