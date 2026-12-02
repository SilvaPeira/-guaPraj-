CREATE TABLE "mensalidades" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"loja_id" uuid NOT NULL,
	"plano_app_id" uuid NOT NULL,
	"valor_centavos" integer NOT NULL,
	"status" text DEFAULT 'pendente' NOT NULL,
	"pagamento_id" text,
	"meio" text,
	"pago_ate" date,
	"pago_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "mensalidades" ADD CONSTRAINT "mensalidades_loja_id_lojas_id_fk" FOREIGN KEY ("loja_id") REFERENCES "public"."lojas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mensalidades" ADD CONSTRAINT "mensalidades_plano_app_id_planos_app_id_fk" FOREIGN KEY ("plano_app_id") REFERENCES "public"."planos_app"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mensalidades_loja_idx" ON "mensalidades" USING btree ("loja_id");