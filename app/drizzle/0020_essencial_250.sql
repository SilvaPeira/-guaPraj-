-- Plano Essencial da plataforma: até 250 assinantes (era 100) e sem a frase
-- "Assinantes ilimitados" na descrição (o ilimitado é só do Completo).
-- Só mexe se ainda estiver como antes, para não desfazer uma edição feita no admin.
UPDATE "planos_app" SET "limite_assinantes" = 250 WHERE "nome" = 'Essencial' AND "limite_assinantes" = 100;--> statement-breakpoint
UPDATE "planos_app" SET "descricao" = 'Pedidos, assinaturas e pagamento pelo app (Pix e cartão).' WHERE "nome" = 'Essencial' AND "descricao" ILIKE '%ilimitad%';
