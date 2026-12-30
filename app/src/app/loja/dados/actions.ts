"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { schema } from "@/db";
import { erroCidade } from "@/lib/cidades";
import { cnpjValido, soDigitos } from "@/lib/documento";
import { juntarEndereco } from "@/lib/endereco-loja";
import { arrumarMarcas } from "@/lib/marcas-agua";
import { exigirLoja } from "@/lib/loja";
import { normalizarTelefone } from "@/lib/telefone";
import { esquemaEndereco, primeiroErro } from "@/lib/validacao";

export type EstadoForm = { erro?: string; ok?: string };

const esquema = esquemaEndereco.omit({ referencia: true }).extend({
  nome: z.string().trim().min(2, "Informe o nome da loja.").max(80),
  responsavel: z.string().trim().min(2, "Informe o nome do responsável.").max(100),
  telefone: z.string(),
  cnpj: z.string().trim().max(20).optional(),
  marcasAgua: z.string().max(500).optional().transform(arrumarMarcas),
});

/** Dados cadastrais da loja. O endereço do site (/l/…) não muda junto com o nome: o link já divulgado continua valendo. */
export async function salvarDadosLoja(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const { loja, db } = await exigirLoja();
  const r = esquema.safeParse(Object.fromEntries(form));
  if (!r.success) return { erro: primeiroErro(r.error) };
  const d = r.data;
  const telefone = normalizarTelefone(d.telefone);
  if (!telefone) return { erro: "WhatsApp da loja inválido. Digite com DDD, ex.: (94) 9 9999-9999." };
  const semCnpj = loja.tipoDocumento === "cpf";
  // Só confere o CNPJ se ele mudou: cadastro antigo não trava a edição do resto.
  const cnpj = soDigitos(d.cnpj ?? "");
  const cnpjMudou = !semCnpj && cnpj !== soDigitos(loja.documento);
  if (cnpjMudou && !cnpjValido(cnpj)) return { erro: "CNPJ inválido. Confira os números." };
  if (semCnpj && d.responsavel.split(/\s+/).length < 2) return { erro: "Informe o nome completo do responsável." };
  const semCidade = await erroCidade(d.cidade);
  if (semCidade) return { erro: semCidade };

  await db.transaction(async (tx) => {
    await tx
      .update(schema.lojas)
      .set({
        nome: d.nome,
        telefone,
        marcasAgua: d.marcasAgua,
        endereco: juntarEndereco(d),
        bairro: d.bairro,
        cidade: d.cidade,
        cep: d.cep,
        lat: d.lat,
        lng: d.lng,
        ...(semCnpj ? { responsavelNome: d.responsavel } : {}),
        ...(cnpjMudou ? { documento: cnpj } : {}),
      })
      .where(eq(schema.lojas.id, loja.id));
    await tx.update(schema.usuarios).set({ nome: d.responsavel }).where(eq(schema.usuarios.id, loja.donoId));
  });
  revalidatePath("/", "layout");
  return { ok: "Dados da loja salvos." };
}
