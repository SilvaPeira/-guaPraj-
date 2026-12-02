// Rota das entregas do entregador: ordem das paradas e links do Google Maps.
import { distanciaKm } from "./geo";

type Ponto = { lat: number; lng: number };

/**
 * Ordena as paradas: primeiro pelo horário combinado (quem tem horário mais cedo vem antes);
 * dentro do mesmo horário, sempre a parada mais perto de onde o entregador está (vizinho mais próximo),
 * começando pela loja.
 */
export function ordenarRota<T extends Ponto & { horaInicio: string }>(origem: Ponto | null, paradas: T[]): T[] {
  const horarios = [...new Set(paradas.map((p) => p.horaInicio))].sort();
  const ordem: T[] = [];
  let atual: Ponto | null = origem;
  for (const h of horarios) {
    const falta = paradas.filter((p) => p.horaInicio === h);
    while (falta.length) {
      let melhor = 0;
      if (atual) {
        let menor = Infinity;
        falta.forEach((p, i) => {
          const d = distanciaKm(atual!, p);
          if (d < menor) {
            menor = d;
            melhor = i;
          }
        });
      }
      const [prox] = falta.splice(melhor, 1);
      ordem.push(prox);
      atual = prox;
    }
  }
  return ordem;
}

/** Paradas por link: o Google Maps aceita o destino mais 9 paradas no caminho. */
export const PARADAS_POR_LINK = 10;

/**
 * Links do Google Maps com a rota, em partes de até 10 paradas.
 * A 1ª parte sai de onde o entregador está; as seguintes saem da última parada da parte anterior.
 */
export function linksDaRota(paradas: Ponto[], porLink = PARADAS_POR_LINK): string[] {
  const p = (x: Ponto) => `${x.lat},${x.lng}`;
  const links: string[] = [];
  for (let i = 0; i < paradas.length; i += porLink) {
    const parte = paradas.slice(i, i + porLink);
    const q = new URLSearchParams({ api: "1", destination: p(parte[parte.length - 1]), travelmode: "driving" });
    if (i > 0) q.set("origin", p(paradas[i - 1]));
    if (parte.length > 1) q.set("waypoints", parte.slice(0, -1).map(p).join("|"));
    links.push(`https://www.google.com/maps/dir/?${q}`);
  }
  return links;
}
