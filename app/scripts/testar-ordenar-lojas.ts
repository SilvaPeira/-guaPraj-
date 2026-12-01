// Testes: ordem da lista de distribuidoras (mais perto, avulso mais barato, plano mais barato).
// Rodar: npm run test:ordenar-lojas
import { custoMensalPlano, lerOrdem, melhoresPrecos, ordenarLojas } from "../src/lib/ordenar-lojas";

let falhas = 0;
function confere(nome: string, obtido: unknown, esperado: unknown) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? "OK   " : "FALHA"} ${nome}${ok ? "" : ` → obtido ${JSON.stringify(obtido)}, esperado ${JSON.stringify(esperado)}`}`);
}

const plano = (galoesMes: number, precoCentavos: number, ativo = true) => ({ galoesMes, precoCentavos, ativo });
const lojas = [
  // Perto, avulso caro, plano de 12 caro.
  { nome: "A", distanciaKm: 1, entregaAqui: true, precoGalaoCentavos: 1300, planos: [plano(8, 9000), plano(12, 13000)] },
  // Longe, avulso barato, só plano de 8 (não cobre 12: faltam 4 avulsos).
  { nome: "B", distanciaKm: 5, entregaAqui: true, precoGalaoCentavos: 800, planos: [plano(8, 6000)] },
  // Médio, avulso médio, plano de 12 barato.
  { nome: "C", distanciaKm: 3, entregaAqui: true, precoGalaoCentavos: 1000, planos: [plano(12, 10000), plano(16, 13000)] },
  // Mais perto de todas, mas só retirada (não entrega aqui) e sem plano.
  { nome: "D", distanciaKm: 0.5, entregaAqui: false, precoGalaoCentavos: 900, planos: [] },
];
const nomes = (l: { nome: string }[]) => l.map((x) => x.nome).join("");

confere("ordem desconhecida vira distância", lerOrdem("xyz"), "distancia");
confere("ordem 'plano' é lida", lerOrdem("plano"), "plano");

confere("mais perto: quem entrega primeiro, depois a distância", nomes(ordenarLojas(lojas, "distancia", 12)), "ACBD");
confere("avulso mais barato", nomes(ordenarLojas(lojas, "avulso", 12)), "BDCA");
// 12 galões/mês: A = R$ 130; B = R$ 60 + 4 × R$ 8 = R$ 92; C = R$ 100; D sem plano vai para o fim.
confere("plano mais barato para 12 galões (conta os avulsos que faltam)", nomes(ordenarLojas(lojas, "plano", 12)), "BCAD");
// 8 galões/mês: A = R$ 90; B = R$ 60; C = R$ 100 (menor plano que cobre é o de 12).
confere("plano mais barato para 8 galões", nomes(ordenarLojas(lojas, "plano", 8)), "BACD");

confere("custo: plano cobre tudo", custoMensalPlano([plano(12, 10000)], 10, 1000), { plano: plano(12, 10000), faltam: 0, totalCentavos: 10000 });
confere("custo: plano não cobre, soma avulsos", custoMensalPlano([plano(8, 6000)], 12, 800), { plano: plano(8, 6000), faltam: 4, totalCentavos: 9200 });
confere("custo: plano inativo não conta", custoMensalPlano([plano(8, 6000, false)], 8, 800), null);
confere("não muda a lista original", nomes(lojas), "ABCD");

const m12 = melhoresPrecos(lojas, 12);
confere("destaque avulso: B (R$ 8)", nomes([...m12.avulso.keys()]), "B");
// Média das outras: (13 + 10 + 9) / 3 = R$ 10,67 → R$ 8 é 25% mais barato.
confere("avulso: % mais barato que a média das outras", [...m12.avulso.values()], [25]);
confere("destaque plano p/ 12: B (R$ 92 com avulsos)", nomes([...m12.plano.keys()]), "B");
// Outras com plano: A R$ 130 e C R$ 100 (média R$ 115) → R$ 92 é 20% mais barato.
confere("plano: % mais barato que a média das outras", [...m12.plano.values()], [20]);
confere("destaque plano p/ 8: B (R$ 60)", nomes([...melhoresPrecos(lojas, 8).plano.keys()]), "B");
const empate = [lojas[0], { ...lojas[2], nome: "E", precoGalaoCentavos: 1300 }, lojas[1]];
confere("empate no menor avulso: destaca as duas", nomes([...melhoresPrecos([lojas[1], { ...lojas[3], nome: "F", precoGalaoCentavos: 800 }, lojas[0]], 12).avulso.keys()]), "BF");
confere("lojas com preços diferentes: só a menor", nomes([...melhoresPrecos(empate, 12).avulso.keys()]), "B");
confere("todas com o mesmo preço: sem destaque", melhoresPrecos([lojas[0], { ...lojas[2], precoGalaoCentavos: 1300 }], 12).avulso.size, 0);
confere("uma loja só: sem destaque", melhoresPrecos([lojas[0]], 12).avulso.size, 0);
confere("sem consumo calculado: sem destaque de plano", melhoresPrecos(lojas, 0).plano.size, 0);

if (falhas) {
  console.log(`\n${falhas} falha(s).`);
  process.exit(1);
}
console.log("\nTudo certo.");
