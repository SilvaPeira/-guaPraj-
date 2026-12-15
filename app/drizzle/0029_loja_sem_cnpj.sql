ALTER TABLE "lojas" ADD COLUMN "tipo_documento" text DEFAULT 'cnpj' NOT NULL;--> statement-breakpoint
ALTER TABLE "lojas" ADD COLUMN "responsavel_nome" text;--> statement-breakpoint
ALTER TABLE "lojas" ADD COLUMN "declaracao_em" timestamp with time zone;