// Teste do envio de WhatsApp (Evolution). Rodar: npm run test:whatsapp
// Envio de verdade (opcional): WHATSAPP_TESTE_PARA=94999999999 WHATSAPP_URL=... WHATSAPP_CHAVE=... npm run test:whatsapp
import { enviarWhatsApp } from "../src/lib/mensagens";

let falhas = 0;
function confere(nome: string, obtido: unknown, esperado: unknown) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? "OK   " : "FALHA"} ${nome}${ok ? "" : ` → obtido ${JSON.stringify(obtido)}, esperado ${JSON.stringify(esperado)}`}`);
}

type Chamada = { url: string; init: RequestInit };
const fetchOriginal = globalThis.fetch;
const envOriginal = { ...process.env };
const env = process.env as Record<string, string | undefined>;

function simular(resposta: () => Response | Promise<Response>): Chamada[] {
  const chamadas: Chamada[] = [];
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    chamadas.push({ url: String(url), init: init ?? {} });
    return resposta();
  }) as typeof fetch;
  return chamadas;
}

async function main() {
  const real = { para: env.WHATSAPP_TESTE_PARA, url: env.WHATSAPP_URL, chave: env.WHATSAPP_CHAVE };
  const silencio = console.error;
  console.error = () => {};
  try {
    // Sem provedor: console fora de produção, erro em produção
    env.WHATSAPP_PROVEDOR = "";
    env.NODE_ENV = "development";
    const info = console.info;
    console.info = () => {};
    confere("sem provedor em desenvolvimento: só console", await enviarWhatsApp("94991229794", "oi"), { ok: true, modo: "console" });
    console.info = info;
    env.NODE_ENV = "production";
    env.OTP_MODO_TESTE = "";
    confere("sem provedor em produção: erro", (await enviarWhatsApp("94991229794", "oi")).ok, false);

    // Evolution
    env.WHATSAPP_PROVEDOR = "evolution";
    env.WHATSAPP_URL = "";
    env.WHATSAPP_CHAVE = "";
    confere("evolution sem URL/chave: erro, não chama a rede", (await enviarWhatsApp("94991229794", "oi")).ok, false);

    env.WHATSAPP_URL = "https://exemplo.test/wa/aguapraja/enviar";
    env.WHATSAPP_CHAVE = "chave-de-teste";
    let ch = simular(() => new Response("{}", { status: 201 }));
    confere("evolution 201: ok", await enviarWhatsApp("94991229794", "Seu código é 123456"), { ok: true, modo: "provedor" });
    confere("chama a URL configurada", ch[0]?.url, "https://exemplo.test/wa/aguapraja/enviar");
    confere("método POST", ch[0]?.init.method, "POST");
    confere("cabeçalho apikey", (ch[0]?.init.headers as Record<string, string>).apikey, "chave-de-teste");
    confere("corpo com 55 + número e texto", JSON.parse(String(ch[0]?.init.body)), { number: "5594991229794", text: "Seu código é 123456" });

    ch = simular(() => new Response("{}", { status: 201 }));
    await enviarWhatsApp("(94) 9 9122-9794", "x");
    confere("número formatado vira só dígitos", JSON.parse(String(ch[0]?.init.body)).number, "5594991229794");
    ch = simular(() => new Response("{}", { status: 201 }));
    await enviarWhatsApp("5594991229794", "x");
    confere("não duplica o 55", JSON.parse(String(ch[0]?.init.body)).number, "5594991229794");

    simular(() => new Response('{"status":401}', { status: 401 }));
    const r401 = await enviarWhatsApp("94991229794", "x");
    confere("chave errada (401): erro amigável", !r401.ok && r401.erro.includes("Tente de novo"), true);
    simular(() => {
      throw new Error("rede fora");
    });
    confere("falha de rede: erro, sem exceção", (await enviarWhatsApp("94991229794", "x")).ok, false);

    env.WHATSAPP_PROVEDOR = "zapi";
    confere("provedor desconhecido: erro", (await enviarWhatsApp("94991229794", "x")).ok, false);
  } finally {
    console.error = silencio;
    globalThis.fetch = fetchOriginal;
    for (const k of Object.keys(process.env)) if (!(k in envOriginal)) delete env[k];
    Object.assign(process.env, envOriginal);
  }

  // Envio de verdade, só se pedir
  if (real.para && real.url && real.chave) {
    env.NODE_ENV = "production";
    env.WHATSAPP_PROVEDOR = "evolution";
    const r = await enviarWhatsApp(real.para, `Teste do ÁguaPrajá: o WhatsApp está ligado ✅ (${new Date().toLocaleString("pt-BR", { timeZone: "America/Belem" })})`);
    confere(`envio de verdade para ${real.para}`, r, { ok: true, modo: "provedor" });
  }

  console.log(falhas ? `\n${falhas} falha(s)` : "\nTudo certo");
  process.exit(falhas ? 1 : 0);
}

main();
