// Endereço a partir da coordenada (geocodificação reversa) pelo Nominatim (OpenStreetMap).
// Roda no navegador: uma consulta por toque em "Usar minha localização".

export type EnderecoEncontrado = {
  rua: string | null;
  numero: string | null;
  bairro: string | null;
  cidade: string | null;
  /** Sigla (PA) quando o Nominatim informa; senão, o nome do estado. */
  estado: string | null;
  cep: string | null;
  pais: string | null;
};

type RespostaNominatim = {
  address?: Record<string, string | undefined>;
};

const primeiro = (a: Record<string, string | undefined>, chaves: string[]) => {
  for (const k of chaves) {
    const v = a[k]?.trim();
    if (v) return v;
  }
  return null;
};

/** Interpreta a resposta do Nominatim (/reverse com addressdetails). */
export function lerEnderecoNominatim(r: RespostaNominatim): EnderecoEncontrado {
  const a = r.address ?? {};
  const cepDigitos = (a.postcode ?? "").replace(/\D/g, "");
  const uf = (a["ISO3166-2-lvl4"] ?? "").match(/^BR-([A-Z]{2})$/)?.[1] ?? null;
  return {
    rua: primeiro(a, ["road", "pedestrian", "residential", "footway", "path"]),
    numero: primeiro(a, ["house_number"]),
    bairro: primeiro(a, ["suburb", "neighbourhood", "quarter", "city_district", "hamlet"]),
    cidade: primeiro(a, ["city", "town", "village", "municipality"]),
    estado: uf ?? primeiro(a, ["state"]),
    cep: cepDigitos.length === 8 ? `${cepDigitos.slice(0, 5)}-${cepDigitos.slice(5)}` : null,
    pais: primeiro(a, ["country"]),
  };
}

export async function enderecoDaCoordenada(lat: number, lng: number): Promise<EnderecoEncontrado | null> {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=${lat}&lon=${lng}`, {
      headers: { "Accept-Language": "pt-BR" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) return null;
    return lerEnderecoNominatim((await r.json()) as RespostaNominatim);
  } catch {
    return null;
  }
}

/** Compara nomes de cidade sem acento e sem maiúsculas ("Canaã dos Carajás" = "canaa dos carajas"). */
export function mesmaCidade(a: string, b: string): boolean {
  const n = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
  return n(a) === n(b);
}
