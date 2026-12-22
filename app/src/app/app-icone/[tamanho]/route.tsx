import { ImageResponse } from "next/og";
import { MARCA_LINHAS, MARCA_PONTOS } from "@/components/ui";

// Ícone do app AJTech instalável (192, 512, 180 p/ iPhone; "-mascara" = área segura p/ Android).
const TAMANHOS = new Set([180, 192, 512]);

export async function GET(_: Request, ctx: RouteContext<"/app-icone/[tamanho]">) {
  const { tamanho: t } = await ctx.params;
  const mascara = t.endsWith("-mascara");
  const tamanho = Number(t.replace("-mascara", ""));
  if (!TAMANHOS.has(tamanho)) return new Response("Tamanho inválido", { status: 400 });
  const lado = tamanho * (mascara ? 0.52 : 0.64);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#1a4fc4", borderRadius: mascara ? 0 : tamanho * 0.18 }}>
        <svg width={lado} height={lado} viewBox="0 0 24 24" fill="none" stroke="#7fc8e3" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d={MARCA_LINHAS} />
          {MARCA_PONTOS.map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="2.6" fill="#ffffff" stroke="#ffffff" />
          ))}
        </svg>
      </div>
    ),
    { width: tamanho, height: tamanho, headers: { "Cache-Control": "public, max-age=86400" } },
  );
}
