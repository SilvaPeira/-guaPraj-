// Testes: ordem da rota do entregador e links do Google Maps.
// Rodar: npm run test:rota
import { linksDaRota, ordenarRota } from "../src/lib/rota";

let falhas = 0;
function confere(nome: string, obtido: unknown, esperado: unknown) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? "OK   " : "FALHA"} ${nome}${ok ? "" : ` → obtido ${JSON.stringify(obtido)}, esperado ${JSON.stringify(esperado)}`}`);
}

const loja = { lat: 0, lng: 0 };
// Pontos numa linha: A (1 km), B (2 km), C (3 km) da loja.
const A = { nome: "A", lat: 0.009, lng: 0, horaInicio: "08:00" };
const B = { nome: "B", lat: 0.018, lng: 0, horaInicio: "08:00" };
const C = { nome: "C", lat: 0.027, lng: 0, horaInicio: "08:00" };
const nomes = (l: { nome: string }[]) => l.map((x) => x.nome).join("");

confere("mesmo horário: da loja para a mais perto, uma depois da outra", nomes(ordenarRota(loja, [C, A, B])), "ABC");
confere("horário mais cedo vem antes, mesmo mais longe", nomes(ordenarRota(loja, [A, B, { ...C, horaInicio: "07:00" }])), "CBA");
confere("sem a posição da loja: mantém o horário", nomes(ordenarRota(null, [{ ...B, horaInicio: "13:00" }, A])), "AB");
confere("lista vazia", ordenarRota(loja, []), []);
confere("não muda a lista original", nomes([C, A, B]), "CAB");

const um = linksDaRota([A]);
confere("1 parada: 1 link, só destino", um.length, 1);
confere("1 parada: sem waypoints", um[0].includes("waypoints"), false);
confere("1 parada: destino é A", new URL(um[0]).searchParams.get("destination"), "0.009,0");

const doze = Array.from({ length: 12 }, (_, i) => ({ lat: i + 1, lng: 0 }));
const links = linksDaRota(doze);
confere("12 paradas: 2 links", links.length, 2);
const p1 = new URL(links[0]).searchParams;
confere("parte 1: sai de onde o entregador está", p1.get("origin"), null);
confere("parte 1: 9 paradas no caminho", p1.get("waypoints")?.split("|").length, 9);
confere("parte 1: termina na 10ª", p1.get("destination"), "10,0");
const p2 = new URL(links[1]).searchParams;
confere("parte 2: sai da 10ª", p2.get("origin"), "10,0");
confere("parte 2: passa na 11ª e termina na 12ª", [p2.get("waypoints"), p2.get("destination")], ["11,0", "12,0"]);

if (falhas) {
  console.log(`\n${falhas} falha(s).`);
  process.exit(1);
}
console.log("\nTudo certo.");
