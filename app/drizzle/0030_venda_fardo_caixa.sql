ALTER TABLE "itens_pedido" ADD COLUMN "unidades_por_item" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN "embalagem_tipo" text;--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN "embalagem_unidades" integer;--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN "embalagem_preco_centavos" integer;