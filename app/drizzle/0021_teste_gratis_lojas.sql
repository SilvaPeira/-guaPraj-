-- Fim do plano grátis: loja sem plano pago em dia sai do ar para os clientes.
-- Para não derrubar quem já está aprovado, essas lojas ganham o teste de 30 dias
-- (a partir de hoje) com o plano mais completo (app próprio), como uma loja nova.
-- Não mexe em quem está pago em dia nem em quem já teve teste/cortesia.
UPDATE "lojas" SET
  "plano_app_id" = COALESCE("plano_app_id", (SELECT "id" FROM "planos_app" WHERE "ativo" AND "preco_centavos" > 0 ORDER BY "app_proprio" DESC, "ordem" DESC LIMIT 1)),
  "gratis_ate" = (CURRENT_DATE + 29)
WHERE "status" = 'aprovada'
  AND "gratis_ate" IS NULL
  AND ("plano_app_pago_ate" IS NULL OR "plano_app_pago_ate" < CURRENT_DATE)
  AND EXISTS (SELECT 1 FROM "planos_app" WHERE "ativo" AND "preco_centavos" > 0);
