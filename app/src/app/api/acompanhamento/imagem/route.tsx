import { ImageResponse } from "next/og";

// Imagem da barra de progresso que vai na notificação do pedido (o Android mostra ao expandir).
// Só depende da etapa e do tipo (entrega/retirada): nenhum dado do cliente.
const ETAPAS = {
  entrega: ["Recebido", "Confirmado", "A caminho", "Na porta", "Entregue"],
  retirada: ["Recebido", "Confirmado", "Pronto", "Retirado"],
};
const AZUL = "#1a4fc4";
const CINZA = "#d6dde8";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const modo = u.searchParams.get("modo") === "retirada" ? "retirada" : "entrega";
  const nomes = ETAPAS[modo];
  const etapa = Math.min(nomes.length, Math.max(1, Number(u.searchParams.get("etapa")) || 1));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", gap: 28, padding: "0 56px", background: "#ffffff" }}>
        <div style={{ display: "flex", fontSize: 40, fontWeight: 700, color: "#0f1b33" }}>{nomes[etapa - 1]}</div>
        <div style={{ display: "flex", alignItems: "center" }}>
          {nomes.map((_, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", flex: i < nomes.length - 1 ? 1 : 0 }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  background: i < etapa ? AZUL : "#ffffff",
                  border: `6px solid ${i < etapa ? AZUL : CINZA}`,
                  display: "flex",
                }}
              />
              {i < nomes.length - 1 && <div style={{ flex: 1, height: 10, margin: "0 6px", borderRadius: 5, background: i < etapa - 1 ? AZUL : CINZA, display: "flex" }} />}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 24, color: "#5b6b85" }}>
          {nomes.map((n, i) => (
            <div key={n} style={{ display: "flex", color: i < etapa ? AZUL : "#5b6b85", fontWeight: i === etapa - 1 ? 700 : 400 }}>
              {n}
            </div>
          ))}
        </div>
      </div>
    ),
    { width: 720, height: 360, headers: { "Cache-Control": "public, max-age=604800, immutable" } },
  );
}
