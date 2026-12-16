ALTER TABLE "locais_casco" ADD COLUMN "cobranca" text DEFAULT 'gratis' NOT NULL;--> statement-breakpoint
ALTER TABLE "locais_casco" ADD COLUMN "valor_mensal_centavos" integer;--> statement-breakpoint
ALTER TABLE "locais_casco" ADD COLUMN "pago_ate" date;--> statement-breakpoint
ALTER TABLE "pedidos" ADD COLUMN "avaliado_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "pedidos" ADD COLUMN "resposta_loja" text;--> statement-breakpoint
ALTER TABLE "pedidos" ADD COLUMN "respondido_em" timestamp with time zone;