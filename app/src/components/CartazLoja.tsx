import type { CSSProperties } from "react";
import type { DadosCartaz, IconeCartaz } from "@/lib/cartaz";

/** Medidas pensadas numa folha de 1240 px: viram proporção da largura, e a mesma arte serve para o A4, o celular e a miniatura. */
const u = (px: number) => `${(px / 12.4).toFixed(3)}cqw`;
const letra = (px: number, linha = 1.25): CSSProperties => ({ fontSize: u(px), lineHeight: linha });

const ICONES: Record<IconeCartaz, string> = {
  relogio: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3.500 2",
  mapa: "M12 21s7-6.200 7-11.500a7 7 0 0 0-14 0C5 14.800 12 21 12 21zM12 7a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z",
  cartao: "M5 6h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM3 10.500h18M7 15h4",
  garrafa: "M10 2h4v4l2 3v11a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V9l2-3zM8 13h8",
  gas: "M9 3h6v3H9zM8 8h8a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-6a3 3 0 0 1 3-3zM8 22h8",
  celular: "M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2",
};

/** Arte do cartaz A4 da loja (tela de imprimir e miniatura em Divulgar). */
export default function CartazLoja({ d }: { d: DadosCartaz }) {
  const n = d.planos.length;
  // Preços sempre do mesmo tamanho nos cartões.
  const precoLongo = d.planos.some((p) => p.preco.length > 7);
  return (
    <div style={{ ...d.tema, containerType: "inline-size", printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" } as CSSProperties} className="w-full">
      <div className="relative flex w-full flex-col overflow-hidden bg-white text-left text-tinta" style={{ aspectRatio: "1240 / 1752", ...letra(28) }}>
        <div
          className={`relative flex flex-col overflow-hidden text-white ${n ? "" : "flex-1"}`}
          style={{ background: "linear-gradient(160deg, var(--color-verde), var(--color-floresta))", padding: `${u(60)} ${u(80)} ${u(46)}` }}
        >
          <div className="absolute rounded-full bg-white/10" style={{ width: u(780), height: u(780), right: u(-230), top: u(-120) }} />
          <div className="relative flex items-center" style={{ gap: u(22), minHeight: u(96) }}>
            {d.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={d.logo} alt="" className="flex-none bg-white object-contain" style={{ height: u(110), maxWidth: u(260), padding: u(8), borderRadius: u(22) }} />
            ) : null}
            <h1 className="line-clamp-2 font-titulo font-extrabold" style={letra(d.nome.length > 28 ? 36 : 46, 1.1)}>
              {d.nome}
            </h1>
          </div>
          <div className={`relative flex items-center justify-between ${n ? "" : "flex-1"}`} style={{ gap: u(30), marginTop: u(28) }}>
            <div>
              <span className="inline-block rounded-full bg-white font-bold text-floresta" style={{ ...letra(27), padding: `${u(11)} ${u(28)}` }}>
                {d.local}
              </span>
              <p className="font-titulo font-extrabold" style={{ ...letra(n ? 84 : 100, 1.05), letterSpacing: "-0.03em", marginTop: u(22) }}>
                {d.frase}
              </p>
              <p style={{ ...letra(32), marginTop: u(18) }}>Peça pelo nosso app, a qualquer hora.</p>
            </div>
            <Galao largura={n ? 290 : 360} />
          </div>
          <ul className="relative grid grid-cols-4" style={{ gap: u(14), marginTop: u(30) }}>
            {d.vantagens.map((v) => (
              <li key={v.titulo} className="bg-white/15" style={{ ...letra(22), padding: u(18), borderRadius: u(22) }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ width: u(42), height: u(42), marginBottom: u(8) }}>
                  <path d={ICONES[v.icone]} />
                </svg>
                <b className="block" style={letra(25)}>
                  {v.titulo}
                </b>
                {v.texto}
              </li>
            ))}
          </ul>
        </div>

        {n > 0 && (
          <div style={{ padding: `${u(34)} ${u(80)} 0` }}>
            <h2 className="font-titulo font-extrabold" style={{ ...letra(42, 1.15), letterSpacing: "-0.02em" }}>
              Assine e nunca mais fique sem água
            </h2>
            <ul className="grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, gap: u(20), marginTop: u(20) }}>
              {d.planos.map((p) => (
                <li key={p.id} className="border-verde-desligado text-tinta-suave" style={{ ...letra(24), borderWidth: u(3), borderStyle: "solid", borderRadius: u(26), padding: `${u(22)} ${u(26)}` }}>
                  <b className="block font-titulo text-tinta" style={letra(32)}>
                    {p.titulo}
                  </b>
                  {p.frequencia}
                  <span className="block whitespace-nowrap font-titulo font-extrabold text-floresta" style={{ ...letra(precoLongo ? 46 : 56, 1.2), letterSpacing: "-0.03em" }}>
                    {p.preco}
                  </span>
                  {p.economia && (
                    <span className="inline-block rounded-full bg-acai font-bold text-white" style={{ ...letra(22), padding: `${u(5)} ${u(16)}`, marginTop: u(8) }}>
                      Economize {p.economia}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <p className="text-tinta-suave" style={{ ...letra(23), marginTop: u(12) }}>
              {d.taxaPlano ? `${d.taxaPlano}. ` : ""}Pule uma entrega, mude o dia ou cancele quando quiser.{d.maisPlanos ? " Mais planos no app." : ""}
            </p>
          </div>
        )}

        <div className="mt-auto" style={{ padding: `${u(24)} ${u(80)} ${u(22)}` }}>
          <div className="flex items-center bg-verde-claro" style={{ gap: u(40), borderRadius: u(34), padding: u(28) }}>
            <div
              className="flex-none bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
              style={{ width: u(n ? 310 : 400), padding: u(8), borderRadius: u(22) }}
              role="img"
              aria-label={`QR code do app da ${d.nome}`}
              // SVG gerado no servidor pela biblioteca qrcode (só o link da própria loja).
              dangerouslySetInnerHTML={{ __html: d.qr }}
            />
            <div className="min-w-0">
              <h2 className="font-titulo font-extrabold" style={{ ...letra(42, 1.15), letterSpacing: "-0.02em" }}>
                Aponte a câmera e peça agora
              </h2>
              <p style={{ ...letra(27), marginTop: u(10) }}>Abra o link, escolha o que quer e o horário. É grátis e não precisa de loja de aplicativos.</p>
              <p className="break-all font-bold text-floresta" style={{ ...letra(27), marginTop: u(10) }}>
                {d.link}
              </p>
              {d.whatsapp && (
                <p className="font-bold" style={{ ...letra(27), marginTop: u(8) }}>
                  WhatsApp {d.whatsapp}
                </p>
              )}
            </div>
          </div>
          <div className="flex justify-between text-tinta-suave" style={{ ...letra(20), marginTop: u(16), gap: u(20) }}>
            <span>{d.horario}</span>
            <span>{n ? `Preços de ${d.dataPrecos} · ` : ""}Tecnologia AJTech</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Galao({ largura }: { largura: number }) {
  return (
    <svg viewBox="0 0 300 430" aria-hidden="true" className="flex-none" style={{ width: u(largura) }}>
      <defs>
        <linearGradient id="agua-cartaz" x1="0" x2="1">
          <stop offset="0" stopColor="#8fd3f5" />
          <stop offset=".3" stopColor="#d9f2fd" />
          <stop offset="1" stopColor="#4fa9dc" />
        </linearGradient>
      </defs>
      <ellipse cx="150" cy="412" rx="130" ry="14" opacity=".22" />
      <rect x="112" y="8" width="76" height="40" rx="10" fill="#fff" />
      <path d="M120 44h60v32c8 28 88 28 88 74v234a28 28 0 0 1-28 28H60a28 28 0 0 1-28-28V150c0-46 80-46 88-74z" fill="url(#agua-cartaz)" />
      <path d="M34 178h232M34 214h232M34 344h232M34 378h232" stroke="#fff" strokeWidth="8" opacity=".6" />
      <path d="M32 232h236v94H32z" fill="#fff" />
      <path d="M150 244c18 24 26 34 26 48a26 26 0 0 1-52 0c0-14 8-24 26-48z" fill="#2f9bd8" />
      <path d="M56 146v36" stroke="#fff" strokeWidth="12" strokeLinecap="round" opacity=".9" />
    </svg>
  );
}
