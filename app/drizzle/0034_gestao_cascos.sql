CREATE TABLE "cascos_local" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"local_id" uuid NOT NULL,
	"codigo" text,
	"validade" date,
	"estado" text DEFAULT 'bom' NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "emprestimos_casco" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"loja_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"pedido_id" uuid,
	"modalidade" text NOT NULL,
	"qtd" integer NOT NULL,
	"caucao_centavos" integer DEFAULT 0 NOT NULL,
	"valor_mensal_centavos" integer,
	"inicio" date NOT NULL,
	"prazo" date,
	"pago_ate" date,
	"termo" text,
	"termo_em" timestamp with time zone,
	"fechado_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "locais_casco" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"loja_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"assinatura_id" uuid,
	"onde" text NOT NULL,
	"qtd" integer NOT NULL,
	"no_bebedouro" boolean DEFAULT false NOT NULL,
	"validade_lote" date,
	"estado_lote" text DEFAULT 'bom' NOT NULL,
	"ultima_troca_em" timestamp with time zone,
	"ultima_troca_por_id" uuid,
	"recolher_ate" date,
	"encerrado_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "movimentos_casco" ALTER COLUMN "cliente_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "lojas" ADD COLUMN "cascos_total" integer;--> statement-breakpoint
ALTER TABLE "lojas" ADD COLUMN "regras_casco" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "movimentos_casco" ADD COLUMN "tipo" text DEFAULT 'ajuste' NOT NULL;--> statement-breakpoint
ALTER TABLE "movimentos_casco" ADD COLUMN "por_usuario_id" uuid;--> statement-breakpoint
ALTER TABLE "pedidos" ADD COLUMN "emprestimo_casco" jsonb;--> statement-breakpoint
ALTER TABLE "cascos_local" ADD CONSTRAINT "cascos_local_local_id_locais_casco_id_fk" FOREIGN KEY ("local_id") REFERENCES "public"."locais_casco"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "emprestimos_casco" ADD CONSTRAINT "emprestimos_casco_loja_id_lojas_id_fk" FOREIGN KEY ("loja_id") REFERENCES "public"."lojas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "emprestimos_casco" ADD CONSTRAINT "emprestimos_casco_cliente_id_usuarios_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "emprestimos_casco" ADD CONSTRAINT "emprestimos_casco_pedido_id_pedidos_id_fk" FOREIGN KEY ("pedido_id") REFERENCES "public"."pedidos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "locais_casco" ADD CONSTRAINT "locais_casco_loja_id_lojas_id_fk" FOREIGN KEY ("loja_id") REFERENCES "public"."lojas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "locais_casco" ADD CONSTRAINT "locais_casco_cliente_id_usuarios_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "locais_casco" ADD CONSTRAINT "locais_casco_assinatura_id_assinaturas_id_fk" FOREIGN KEY ("assinatura_id") REFERENCES "public"."assinaturas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "locais_casco" ADD CONSTRAINT "locais_casco_ultima_troca_por_id_usuarios_id_fk" FOREIGN KEY ("ultima_troca_por_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "emprestimos_casco_loja_idx" ON "emprestimos_casco" USING btree ("loja_id","fechado_em");--> statement-breakpoint
ALTER TABLE "movimentos_casco" ADD CONSTRAINT "movimentos_casco_por_usuario_id_usuarios_id_fk" FOREIGN KEY ("por_usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- Dados que já existiam: o saldo de cada cliente vira um empréstimo "não devolveu na troca".
UPDATE "movimentos_casco" SET "tipo" = CASE WHEN "delta" > 0 THEN 'emprestimo' ELSE 'devolucao' END;--> statement-breakpoint
INSERT INTO "emprestimos_casco" ("loja_id", "cliente_id", "modalidade", "qtd", "inicio")
SELECT "loja_id", "cliente_id", 'pendente', SUM("delta")::int, (MIN("criado_em") AT TIME ZONE 'America/Belem')::date
FROM "movimentos_casco" WHERE "cliente_id" IS NOT NULL
GROUP BY "loja_id", "cliente_id" HAVING SUM("delta") > 0;
