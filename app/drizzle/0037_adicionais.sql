CREATE TABLE "adicionais_assinantes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"loja_id" uuid NOT NULL,
	"assinatura_id" uuid NOT NULL,
	"ciclo_inicio" date NOT NULL,
	"preco_plano_centavos" integer NOT NULL,
	"percentual" double precision NOT NULL,
	"valor_centavos" integer NOT NULL,
	"pago_em" timestamp with time zone,
	"mensalidade_id" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "lojas" ADD COLUMN "adicional_ativo" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "lojas" ADD COLUMN "adicional_aceite_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "lojas" ADD COLUMN "adicional_percentual" double precision;--> statement-breakpoint
ALTER TABLE "lojas" ADD COLUMN "adicional_desde" date;--> statement-breakpoint
ALTER TABLE "lojas" ADD COLUMN "adicional_aviso_em" date;--> statement-breakpoint
ALTER TABLE "mensalidades" ADD COLUMN "adicionais_centavos" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "mensalidades" ADD COLUMN "adicionais_ids" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "planos_app" ADD COLUMN "adicional_percentual" double precision;--> statement-breakpoint
ALTER TABLE "adicionais_assinantes" ADD CONSTRAINT "adicionais_assinantes_loja_id_lojas_id_fk" FOREIGN KEY ("loja_id") REFERENCES "public"."lojas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "adicionais_assinantes" ADD CONSTRAINT "adicionais_assinantes_assinatura_id_assinaturas_id_fk" FOREIGN KEY ("assinatura_id") REFERENCES "public"."assinaturas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "adicionais_assinantes" ADD CONSTRAINT "adicionais_assinantes_mensalidade_id_mensalidades_id_fk" FOREIGN KEY ("mensalidade_id") REFERENCES "public"."mensalidades"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "adicionais_assinatura_ciclo_idx" ON "adicionais_assinantes" USING btree ("assinatura_id","ciclo_inicio");--> statement-breakpoint
CREATE INDEX "adicionais_loja_idx" ON "adicionais_assinantes" USING btree ("loja_id","pago_em");