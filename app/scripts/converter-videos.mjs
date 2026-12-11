// Converte os vídeos gravados (videos-resultados/brutos/*.webm) para MP4 leve em public/videos,
// com uma imagem de capa (poster). Precisa do ffmpeg instalado.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const origem = path.join("videos-resultados", "brutos");
const destino = path.join("public", "videos");
fs.mkdirSync(destino, { recursive: true });
const nomes = fs.readdirSync(origem).filter((f) => f.endsWith(".webm") && !/^[0-9a-f]{32}\.webm$/.test(f));
for (const arq of nomes) {
  const nome = arq.replace(/\.webm$/, "");
  const mp4 = path.join(destino, `${nome}.mp4`);
  const jpg = path.join(destino, `${nome}.jpg`);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", path.join(origem, arq), "-vf", "scale=720:-2,fps=30", "-c:v", "libx264", "-preset", "slow", "-crf", "27", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", mp4]);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", "1.2", "-i", mp4, "-frames:v", "1", "-vf", "scale=480:-2", "-q:v", "4", jpg]);
  const dur = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp4]).toString().trim();
  console.log(`${nome}.mp4  ${(fs.statSync(mp4).size / 1e6).toFixed(1)} MB  ${Math.round(Number(dur))} s`);
}
