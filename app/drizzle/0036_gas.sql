ALTER TYPE "public"."categoria_produto" ADD VALUE 'gas';--> statement-breakpoint
ALTER TABLE "lojas" ADD COLUMN "vende_gas" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "lojas" ADD COLUMN "gas_declarado_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "lojas" ADD COLUMN "gas_autorizacao_anp" text;