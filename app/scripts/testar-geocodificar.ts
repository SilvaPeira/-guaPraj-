// Teste do endereço pela localização. Rodar: npm run test:geocodificar
import { lerEnderecoNominatim, mesmaCidade } from "../src/lib/geocodificar";
import { esquemaEndereco } from "../src/lib/validacao";

let falhas = 0;
function confere(nome: string, obtido: unknown, esperado: unknown) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? "OK   " : "FALHA"} ${nome}${ok ? "" : ` → obtido ${JSON.stringify(obtido)}, esperado ${JSON.stringify(esperado)}`}`);
}

async function main() {
  confere(
    "endereço completo",
    lerEnderecoNominatim({
      address: { house_number: "45", road: "Rua das Flores", suburb: "Centro", city: "Canaã dos Carajás", state: "Pará", "ISO3166-2-lvl4": "BR-PA", postcode: "68537000", country: "Brasil" },
    }),
    { rua: "Rua das Flores", numero: "45", bairro: "Centro", cidade: "Canaã dos Carajás", estado: "PA", cep: "68537-000", pais: "Brasil" },
  );
  confere(
    "sem número, bairro em neighbourhood, cidade em town, CEP com traço",
    lerEnderecoNominatim({ address: { road: "Avenida Weyne Cavalcante", neighbourhood: "Novo Brasil", town: "Parauapebas", state: "Pará", postcode: "68515-000", country: "Brasil" } }),
    { rua: "Avenida Weyne Cavalcante", numero: null, bairro: "Novo Brasil", cidade: "Parauapebas", estado: "Pará", cep: "68515-000", pais: "Brasil" },
  );
  confere("CEP incompleto é ignorado", lerEnderecoNominatim({ address: { postcode: "685" } }).cep, null);
  confere("resposta vazia", lerEnderecoNominatim({}), { rua: null, numero: null, bairro: null, cidade: null, estado: null, cep: null, pais: null });
  confere("cidade sem acento", mesmaCidade("Canaã dos Carajás", "canaa dos carajas"), true);
  confere("cidade diferente", mesmaCidade("Canaã dos Carajás", "Parauapebas"), false);

  // Resposta real do Nominatim para o centro de Canaã (-6.4966, -49.8783), dez/2026: sem rua nem número.
  confere(
    "resposta real do centro de Canaã",
    lerEnderecoNominatim({
      address: { suburb: "Cidade Nova", city_district: "Canaã dos Carajás", town: "Canaã dos Carajás", state: "Pará", "ISO3166-2-lvl4": "BR-PA", region: "Região Norte", postcode: "68354-495", country: "Brasil", country_code: "br" },
    }),
    { rua: null, numero: null, bairro: "Cidade Nova", cidade: "Canaã dos Carajás", estado: "PA", cep: "68354-495", pais: "Brasil" },
  );
  // CEP no cadastro: aceita com ou sem traço, guarda 00000-000; vazio vira null; incompleto é recusado.
  const base = { logradouro: "Rua A", bairro: "Centro", cidade: "Canaã dos Carajás", lat: "-6.5", lng: "-49.8" };
  const cep = (v: string) => {
    const r = esquemaEndereco.safeParse({ ...base, cep: v });
    return r.success ? r.data.cep : "recusado";
  };
  confere("CEP com traço", cep("68537-000"), "68537-000");
  confere("CEP só números", cep("68537000"), "68537-000");
  confere("CEP vazio", cep(""), null);
  confere("CEP incompleto", cep("123"), "recusado");

  console.log(falhas ? `\n${falhas} falha(s)` : "\nTudo certo");
  process.exit(falhas ? 1 : 0);
}

main();
