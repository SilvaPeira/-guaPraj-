// Converte os vídeos gravados (videos-resultados/brutos/*.webm) para MP4 leve em public/videos,
// com uma imagem de capa (poster). Precisa do ffmpeg instalado.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const origem = path.join("videos-resultados", "brutos");
const destino = path.join("public", "videos");
fs.mkdirSync(destino, { recursive: true });
const nomes = fs.readdirSync(origem).filter((f) => f.endsWith(".webm") && !/^[0-9a-f]{32}\.webm$/.test(f));

/**
 * O app tem que ocupar o vídeo inteiro. Em vários momentos, olha as faixas da direita e de baixo:
 * se forem cinza liso (a sobra que o gravador coloca), a tela ficou só num pedaço do vídeo.
 */
const [L, A] = [390, 844];
function conferirTamanho(mp4, dur) {
  const tam = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v", "-show_entries", "stream=width,height", "-of", "csv=p=0", mp4]).toString().trim();
  if (tam !== `${L},${A}`) throw new Error(`${mp4}: tamanho ${tam}, esperado ${L},${A}`);
  for (let i = 1; i <= 8; i++) {
    const px = execFileSync("ffmpeg", ["-loglevel", "error", "-ss", String((dur * i) / 9), "-i", mp4, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { maxBuffer: 1e8 });
    const cinza = (x, y) => {
      const p = (y * L + x) * 3;
      const [r, g, b] = [px[p], px[p + 1], px[p + 2]];
      return Math.max(r, g, b) - Math.min(r, g, b) < 6 && r > 90 && r < 200;
    };
    const direita = Array.from({ length: A }, (_, y) => cinza(L - 4, y)).filter(Boolean).length / A;
    const baixo = Array.from({ length: L }, (_, x) => cinza(x, A - 4)).filter(Boolean).length / L;
    if (direita > 0.9 || baixo > 0.9) throw new Error(`${mp4}: sobra cinza em volta do app (momento ${i} de 8)`);
  }
}

for (const arq of nomes) {
  const nome = arq.replace(/\.webm$/, "");
  const mp4 = path.join(destino, `${nome}.mp4`);
  const jpg = path.join(destino, `${nome}.jpg`);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", path.join(origem, arq), "-vf", "fps=30", "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", mp4]);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", "1.2", "-i", mp4, "-frames:v", "1", "-vf", "scale=480:-2", "-q:v", "4", jpg]);
  const dur = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp4]).toString().trim();
  conferirTamanho(mp4, Number(dur));
  console.log(`${nome}.mp4  ${(fs.statSync(mp4).size / 1e6).toFixed(1)} MB  ${Math.round(Number(dur))} s`);
}
