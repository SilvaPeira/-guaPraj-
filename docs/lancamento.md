# O que falta para lançar o ÁguaPrajá

Atualizado em: 09/12/2026 · Legenda: ✅ feito · 🟡 parcial · ⬜ falta

## Já resolvido (desde a última revisão)

- ✅ App em produção (águaprajá.tech, Vercel São Paulo), último deploy = último commit (09/12, `73130d6`). O deploy é manual (`vercel deploy --prod` em `app/`): o push no GitHub não publica sozinho
- ✅ **WhatsApp ligado (09/12)**: código de "esqueci a senha" e avisos de pedido saem pelo número (94) 9 9122-9794, via Evolution API gratuita na VPS do MineirinApp (instância `aguapraja`). Envio de verdade testado
- ✅ Testes completos rodados em 09/12: `test:unit` (13 grupos, inclusive o novo `test:whatsapp`) e `test:e2e` (87 de 87)
- ✅ Credenciais do Mercado Pago cadastradas na Vercel (02/12)
- ✅ Taxa do ÁguaPrajá (2%) só na venda avulsa paga pelo app
- ✅ Mensalidade da loja paga pelo app (Pix/cartão na conta do ÁguaPrajá), com confirmação automática e lembrete de vencimento
- ✅ 30 dias de teste para a loja; loja sai do ar sem plano pago
- ✅ Entregadores: CPF, foto, senha criada pela loja, rota do dia, atribuição de entregas
- ✅ Notificações no celular (VAPID configurado) e avisos no app
- ✅ Backup diário do banco no Blob (30 dias) + script de restauração
- ✅ Termos de uso e privacidade completos (controlador, encarregado, foro em Canaã)
- ✅ Verificação em duas etapas na conta Vercel

## Bloqueia o lançamento

1. ⬜ **Mercado Pago de verdade**
   - Conferir se `MP_CLIENT_ID`/`MP_CLIENT_SECRET` são de **produção** (não as de teste)
   - No painel da aplicação: URL de retorno `https://águaprajá.tech/api/mercadopago/retorno` e webhook `/api/mercadopago/webhook`
   - Cadastrar `MP_WEBHOOK_SECRET` na Vercel (ainda **não existe**)
   - Fazer 1 compra real pequena (Pix) de uma loja e 1 mensalidade, conferir "Pago" e o estorno ao cancelar
2. ⬜ **Apagar as contas de teste em produção** (lojas e clientes com "Teste" no nome, senha `agua-teste-2026`). Agora o WhatsApp está ligado: avisos para essas contas saem de verdade. Os 4 celulares inventados (94 98001-0001 a 98004-0004) não estão no WhatsApp; a "Distribuidora Teste" e o "Cliente Teste" não foram conferidos
3. ⬜ **Banco Neon: passar do Free para o Launch** (hoje só volta 6 horas)
4. ⬜ **Primeiras distribuidoras reais** em Canaã: cadastro, selo fiscal conferido, aprovação no admin, catálogo, planos e conta Mercado Pago conectada
5. ⬜ **Formalização**: CNPJ/MEI para receber as mensalidades e a taxa na conta do ÁguaPrajá; revisão dos termos com advogado/contador
6. 🟡 **Teste do WhatsApp em produção pelo app**: pedir "Esqueci a senha" em águaprajá.tech com um celular real que tenha conta e confirmar que o código chega

## Importante, mas dá para lançar sem

7. 🟡 **WhatsApp oficial**: hoje é não oficial (Evolution, grátis) → risco de bloqueio do número se mandar muito para quem não tem o número salvo. Com o CNPJ, migrar para a API oficial da Meta (Cloud API, com modelos aprovados). Cuidados enquanto isso:
   - o celular do número precisa ficar ligado e com internet; se desconectar, ler o QR Code de novo (ver `app/README.md`)
   - depende da VPS do MineirinApp: reiniciar/mexer na Evolution afeta os dois apps
   - se parar de parear ("Invalid buffer"), atualizar a versão do WhatsApp Web na Evolution
8. ⬜ Cobrança recorrente automática do plano do cliente (hoje: botão "Pagar agora" a cada mês)
9. ⬜ Sugestão automática do próximo horário livre quando a janela lota
10. ⬜ Área de entrega por bairros (hoje só raio em km)
11. 🟡 Entrevistas com distribuidoras e famílias (`validacao/roteiro-entrevistas.md`)

## Organização

- ⬜ Commitar a pasta `docs/pitch/` (ainda fora do git)
- ⬜ README da raiz ainda diz "Root Directory = simulador" — o app de produção é o `app/`
