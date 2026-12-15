// Teste de CPF e CNPJ da distribuidora. Rodar: npm run test:documento
import { cnpjValido, cpfValido, documentoDaLoja, formatarDocumento, mascararCpf } from "../src/lib/documento";

let falhas = 0;
function confere(nome: string, obtido: unknown, esperado: unknown) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? "OK   " : "FALHA"} ${nome}${ok ? "" : ` → obtido ${JSON.stringify(obtido)}, esperado ${JSON.stringify(esperado)}`}`);
}

confere("CPF válido", cpfValido("529.982.247-25"), true);
confere("CPF válido só números", cpfValido("12345678909"), true);
confere("CPF dígito errado", cpfValido("529.982.247-26"), false);
confere("CPF repetido", cpfValido("111.111.111-11"), false);
confere("CPF curto", cpfValido("1234567890"), false);
confere("CNPJ válido", cnpjValido("11.222.333/0001-81"), true);
confere("CNPJ válido só números", cnpjValido("11444777000161"), true);
confere("CNPJ dígito errado", cnpjValido("11.222.333/0001-82"), false);
confere("CNPJ repetido", cnpjValido("00000000000000"), false);
confere("CPF não passa como CNPJ", cnpjValido("52998224725"), false);
confere("formata CPF", formatarDocumento("52998224725"), "529.982.247-25");
confere("formata CNPJ", formatarDocumento("11222333000181"), "11.222.333/0001-81");
confere("máscara CPF", mascararCpf("52998224725"), "***.982.247-**");
confere("loja CPF na lista", documentoDaLoja({ documento: "52998224725", tipoDocumento: "cpf" }), "CPF ***.982.247-**");
confere("loja CPF no detalhe", documentoDaLoja({ documento: "52998224725", tipoDocumento: "cpf" }, true), "CPF 529.982.247-25");
confere("loja CNPJ", documentoDaLoja({ documento: "11222333000181", tipoDocumento: "cnpj" }), "CNPJ 11.222.333/0001-81");

if (falhas) {
  console.error(`\n${falhas} falha(s).`);
  process.exit(1);
}
console.log("\nTudo certo.");
