"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import type { RegrasHorario } from "@/db/schema";
import { exigirUsuario } from "@/lib/sessao";
import { slugLivre } from "@/lib/marca";
import { normalizarTelefone } from "@/lib/telefone";
import { esquemaEndereco, primeiroErro, reaisParaCentavos } from "@/lib/validacao";
import { erroCidade } from "@/lib/cidades";
import { avisarAdmins } from "@/lib/avisos-admin";
import { juntarEndereco } from "@/lib/endereco-loja";
import { arrumarMarcas } from "@/lib/marcas-agua";
import { cnpjValido, cpfValido, soDigitos } from "@/lib/documento";

export type EstadoForm = { erro?: string };

const hora = z.string().regex(/^\d{2}:\d{2}$/, "Horário inválido.");
const marcado = z.literal("on").optional().transform((v) => v === "on");
const dinheiro = (msg: string) =>
  z.unknown().transform((v, ctx) => {
    const c = reaisParaCentavos(v);
    if (c === null) {
      ctx.addIssue({ code: "custom", message: msg });
      return z.NEVER;
    }
    return c;
  });

const esquema = esquemaEndereco.omit({ referencia: true }).extend({
  nome: z.string().trim().min(2, "Informe o nome da loja.").max(80),
  semCnpj: marcado,
  documento: z.string().trim().max(20).optional(),
  cpf: z.string().trim().max(20).optional(),
  responsavelNome: z.string().trim().max(100).optional(),
  declaracao: marcado,
  telefone: z.string().transform((v, ctx) => {
    const t = normalizarTelefone(v);
    if (!t) {
      ctx.addIssue({ code: "custom", message: "WhatsApp da loja inválido." });
      return z.NEVER;
    }
    return t;
  }),
  marcasAgua: z.string().max(500).optional().transform(arrumarMarcas),
  fazEntrega: marcado,
  fazRetirada: marcado,
  raioKm: z.coerce.number().min(0.5, "Raio mínimo de 0,5 km.").max(30, "Raio máximo de 30 km."),
  taxaEntrega: dinheiro("Taxa de entrega inválida."),
  precoGalao: dinheiro("Informe o preço do galão avulso."),
  precoCasco: dinheiro("Informe o preço do casco (vasilhame)."),
  abre: hora,
  fecha: hora,
  dias: z.array(z.coerce.number().int().min(0).max(6)).min(1, "Marque ao menos um dia de funcionamento."),
  vendeAlcool: marcado,
  seloFiscal: z.literal("on", { message: "A água precisa ter o selo fiscal do Pará para entrar no app." }),
  termos: z.literal("on", { message: "Aceite os termos para continuar." }),
});

export async function cadastrarLoja(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirUsuario(["cliente", "loja"]);
  const bruto = { ...Object.fromEntries(form), dias: form.getAll("dias") };
  const r = esquema.safeParse(bruto);
  if (!r.success) return { erro: primeiroErro(r.error) };
  const d = r.data;
  const semCidade = await erroCidade(d.cidade);
  if (semCidade) return { erro: semCidade };
  if (!d.fazEntrega && !d.fazRetirada) return { erro: "Marque entrega, retirada ou os dois." };
  if (d.abre >= d.fecha) return { erro: "O horário de fechar precisa ser depois do de abrir." };
  if (d.precoGalao <= 0) return { erro: "Informe o preço do galão avulso." };

  // Documento: CNPJ (inclui MEI) ou, para negócio informal, CPF do responsável com declaração.
  let documento: string;
  if (d.semCnpj) {
    if (!d.responsavelNome || d.responsavelNome.split(/\s+/).length < 2) return { erro: "Informe o nome completo do responsável." };
    if (!d.cpf || !cpfValido(d.cpf)) return { erro: "CPF do responsável inválido. Confira os números." };
    if (!d.declaracao) return { erro: "Sem CNPJ, é preciso aceitar a declaração de responsabilidade." };
    if (d.vendeAlcool) return { erro: "Para vender bebida alcoólica é preciso alvará, e o alvará exige CNPJ. Desmarque essa opção ou informe o CNPJ." };
    documento = soDigitos(d.cpf);
  } else {
    if (!d.documento || !cnpjValido(d.documento)) return { erro: "CNPJ inválido. Confira os números (o MEI também tem CNPJ). Se ainda não tem, marque \"Meu negócio ainda não tem CNPJ\"." };
    documento = soDigitos(d.documento);
  }

  const db = await getDb();
  const [jaTem] = await db.select({ id: schema.lojas.id }).from(schema.lojas).where(eq(schema.lojas.donoId, u.id)).limit(1);
  if (jaTem) redirect("/loja");

  const regras: RegrasHorario = {
    abre: d.abre,
    fecha: d.fecha,
    dias: [...new Set(d.dias)].sort(),
    aceitaImediato: true,
    prazoImediatoMin: 20,
    aceitaExato: true,
    janelaMinimaMin: 30,
    capacidadePorJanela: 4,
    taxaExtraCentavos: 200,
  };

  const slug = await slugLivre(d.nome); // fora da transação (PGlite usa uma conexão só)
  await db.transaction(async (tx) => {
    const [loja] = await tx
      .insert(schema.lojas)
      .values({
        donoId: u.id,
        nome: d.nome,
        documento,
        tipoDocumento: d.semCnpj ? "cpf" : "cnpj",
        responsavelNome: d.semCnpj ? d.responsavelNome! : null,
        declaracaoEm: d.semCnpj ? new Date() : null,
        telefone: d.telefone,
        endereco: juntarEndereco(d),
        bairro: d.bairro,
        cidade: d.cidade,
        cep: d.cep,
        lat: d.lat,
        lng: d.lng,
        raioKm: d.raioKm,
        marcasAgua: d.marcasAgua,
        fazEntrega: d.fazEntrega,
        fazRetirada: d.fazRetirada,
        taxaEntregaCentavos: d.taxaEntrega,
        regrasHorario: regras,
        vendeAlcool: d.vendeAlcool,
        seloFiscalDeclarado: true,
        slug,
      })
      .returning();
    await tx
      .insert(schema.produtos)
      .values({
        lojaId: loja.id,
        nome: "Galão de água 20 L",
        marca: d.marcasAgua,
        categoria: "agua_galao",
        retornavel: true,
        precoCentavos: d.precoGalao,
        ordem: 0,
      })
      .returning();
    await tx.insert(schema.produtos).values({ lojaId: loja.id, nome: "Casco (vasilhame 20 L)", categoria: "casco", precoCentavos: d.precoCasco, ordem: 99 });
    await tx.update(schema.usuarios).set({ papel: "loja", aceitouTermosEm: u.aceitouTermosEm ?? new Date(), nome: u.nome ?? d.nome }).where(eq(schema.usuarios.id, u.id));
  });

  await avisarAdmins({
    titulo: "Loja nova para aprovar",
    texto: `🆕 Loja nova para aprovar: ${d.nome} (${d.bairro}, ${d.cidade})${d.semCnpj ? ", sem CNPJ (CPF do responsável)" : ""}. Toque para ver e aprovar:`,
    link: "/admin",
  }).catch((e) => console.error("[cadastro] aviso ao admin", e));

  redirect("/loja");
}
