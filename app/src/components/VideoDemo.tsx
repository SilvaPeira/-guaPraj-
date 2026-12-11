import type { VideoDemo as Video } from "@/lib/videos";

/** Vídeo de demonstração (celular em pé). Só baixa quando a pessoa toca no play. */
export default function VideoDemo({ v, comTexto = true }: { v: Video; comTexto?: boolean }) {
  return (
    <figure className="flex flex-col gap-2">
      <video
        className="aspect-[390/844] w-full max-w-[300px] self-center rounded-2xl border border-borda bg-floresta shadow-sm"
        controls
        playsInline
        preload="none"
        poster={`/videos/${v.arquivo}.jpg`}
        aria-label={`Vídeo: ${v.titulo}`}
      >
        <source src={`/videos/${v.arquivo}.mp4`} type="video/mp4" />
      </video>
      {comTexto && (
        <figcaption className="text-center">
          <b className="block">{v.titulo}</b>
          <span className="text-sm text-tinta-suave">{v.texto}</span>
        </figcaption>
      )}
    </figure>
  );
}
