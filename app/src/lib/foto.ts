const FOTO_MAX = 300_000; // caracteres do data URL (~220 KB); a foto chega já reduzida no aparelho

/** Foto enviada pelo CampoFoto: undefined = não mexe; null = remover; string = nova (data URL). */
export function lerFoto(form: FormData): { ok: true; valor: string | null | undefined } | { ok: false; erro: string } {
  if (form.get("remover_foto") === "1") return { ok: true, valor: null };
  const v = String(form.get("foto") ?? "");
  if (!v) return { ok: true, valor: undefined };
  if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v)) return { ok: false, erro: "Formato de foto inválido. Escolha a foto de novo." };
  if (v.length > FOTO_MAX) return { ok: false, erro: "A foto ficou grande demais. Tente outra." };
  return { ok: true, valor: v };
}

/** Endereço da foto do entregador (ou null). A versão muda quando a foto muda. */
export function urlFotoEntregador(e: { id: string; foto: string | null }): string | null {
  if (!e.foto) return null;
  let h = 0;
  for (let i = 0; i < e.foto.length; i += 97) h = (h * 31 + e.foto.charCodeAt(i)) | 0;
  return `/f/entregador/${e.id}?v=${(h >>> 0).toString(36)}${e.foto.length.toString(36)}`;
}

/** CPF mascarado para listas: ***.456.789-** */
export function cpfMascarado(cpf: string | null): string {
  if (!cpf || cpf.length !== 11) return "sem CPF";
  return `***.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-**`;
}
