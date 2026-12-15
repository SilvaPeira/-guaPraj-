-- "O quanto antes" é a opção paga e a mais rápida: lojas ainda no padrão antigo (60 min) passam para 20 min.
-- Quem já mudou o prazo nos Ajustes fica como está.
UPDATE "lojas"
SET "regras_horario" = jsonb_set("regras_horario", '{prazoImediatoMin}', '20'::jsonb)
WHERE ("regras_horario"->>'prazoImediatoMin') = '60';
