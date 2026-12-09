import "server-only";

// Envio de mensagens por WhatsApp. Sem WHATSAPP_PROVEDOR, só registra no console
// (desenvolvimento). Provedor "evolution": Evolution API (gratuita, não oficial) na VPS
// do MineirinApp, instância "aguapraja" — ver README.

export type ResultadoEnvio = { ok: true; modo: "console" | "provedor" } | { ok: false; erro: string };

const ERRO_ENVIO = "Não consegui enviar a mensagem pelo WhatsApp agora. Tente de novo em instantes.";

export async function enviarWhatsApp(telefone: string, texto: string): Promise<ResultadoEnvio> {
  const provedor = process.env.WHATSAPP_PROVEDOR?.trim().toLowerCase();
  if (!provedor) {
    if (process.env.NODE_ENV === "production" && process.env.OTP_MODO_TESTE !== "1") {
      return { ok: false, erro: "Envio de mensagens ainda não configurado." };
    }
    console.info(`[whatsapp → ${telefone}] ${texto}`);
    return { ok: true, modo: "console" };
  }
  if (provedor === "evolution") return enviarEvolution(telefone, texto);
  return { ok: false, erro: `Provedor ${provedor} não existe.` };
}

/**
 * Evolution API v2: POST /message/sendText/{instância}, cabeçalho apikey (token da instância).
 * WHATSAPP_URL é o endereço completo de envio (o nginx da VPS só expõe esta rota).
 */
async function enviarEvolution(telefone: string, texto: string): Promise<ResultadoEnvio> {
  const url = process.env.WHATSAPP_URL?.trim();
  const chave = process.env.WHATSAPP_CHAVE?.trim();
  if (!url || !chave) {
    console.error("[whatsapp] faltam WHATSAPP_URL/WHATSAPP_CHAVE");
    return { ok: false, erro: "Envio de mensagens ainda não configurado." };
  }
  const numero = telefone.replace(/\D/g, "");
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: chave },
      body: JSON.stringify({ number: numero.startsWith("55") && numero.length >= 12 ? numero : `55${numero}`, text: texto }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!r.ok) {
      console.error(`[whatsapp] Evolution respondeu ${r.status}: ${(await r.text().catch(() => "")).slice(0, 300)}`);
      return { ok: false, erro: ERRO_ENVIO };
    }
    return { ok: true, modo: "provedor" };
  } catch (e) {
    console.error("[whatsapp] falha ao chamar a Evolution", e);
    return { ok: false, erro: ERRO_ENVIO };
  }
}
