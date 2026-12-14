# Checklist: documento "ÁguaPrajá — Análise da ideia de negócio" × app

Legenda: ✅ feito · 🟡 parcial · ⬜ falta · ↔️ mudou por decisão do dono

Atualizado em: 09/12/2026 · lista do lançamento: `docs/lancamento.md`

## Seção 6 — MVP (tabela)

| Área | O que o documento pede | Situação |
|---|---|---|
| Cadastro | Login por código no celular | 🟡 Código funciona; **envio pelo WhatsApp/SMS ainda não** (código aparece na tela em teste) — etapa 7 |
| Cadastro | Endereço + ponto de referência + pino no mapa (GPS ou manual) | ✅ |
| Simulador | Adultos + crianças, calor e cozinha; plano sugerido | ✅ (+ bebês, adolescentes, idosos) |
| Pedidos | Avulso e plano mensal; entrega ou retirada | ✅ |
| Pedidos | Horário imediato, exato, janela ou período, conforme regras da loja | ✅ |
| Status do pedido | Linha do tempo para o cliente | ✅ |
| Status do pedido | Loja atualiza com 1 toque, em lote; aviso a cada mudança | ✅ Loja/entregador atualizam, inclusive em lote · ⬜ aviso por WhatsApp (etapa 7) |
| Ajustes do plano | Pular semana | ✅ |
| Ajustes do plano | Pedido extra | ✅ (usa o saldo primeiro, depois preço do plano) |
| Ajustes do plano | Pausar | ✅ |
| Ajustes do plano | Cancelar | ✅ |
| Pagamento | Pix e cartão; Pix Automático/cartão recorrente | ✅ Pix e cartão pelo Mercado Pago (ou na entrega) · ⬜ recorrência automática (mensalidade é paga pelo botão do pedido) |
| Avisos | WhatsApp/SMS na véspera e quando sai para entrega | 🟡 Mensagens prontas (confirmado, saiu, entregue, não entregue, reagendado, cancelado, novo pedido p/ loja, lembrete da véspera com cron) · ⬜ ligar provedor de WhatsApp |
| Loja – cadastro | Área de entrega, taxa, entrega/retirada, planos e preços, opções de horário | ✅ (área por **raio em km**; por bairros ⬜) |
| Loja – operação | Agenda do dia por horário e bairro; "abrir no mapa"; atualizar status; cascos | ✅ Agenda por dia, Google Maps/Waze, status, cascos com clientes, entregadores |
| Loja – financeiro | Assinantes ativos, recebido no mês, pendentes | ✅ Recebido por origem, a receber, previsto, ticket médio, galões, pendências com "Recebi" |
| Avaliação | Nota de 1 a 5 após a entrega | ✅ Cliente avalia (com comentário); média na loja, no site e no financeiro |
| Produtos | Só água em galão (bebidas depois) | ↔️ Bebidas (inclusive alcoólicas com 18+) já no MVP |

## Seção 5 — Regras do plano

| Regra | Situação |
|---|---|
| Plano em galões por mês, cobrança mensal adiantada | 🟡 Mensalidade cobrada na **1ª entrega de cada mês** (na entrega, até a etapa 6) |
| Saldo visível ("12 de 20 este mês") | ✅ |
| Galões não usados acumulam até um limite | ✅ Limite definido pela loja (padrão 4) |
| Cliente não estava em casa → nova tentativa / retirada | ✅ "Não entregue" com motivo + reagendar |
| Pular semana até a véspera, sem custo | ✅ |
| Cancelamento sem multa, vale até o fim do mês pago | ✅ |
| Galão extra pelo preço do plano | ✅ |
| Casco: troca 1 por 1; sem casco, cobra no 1º pedido | ✅ |
| Desconto do plano 5–15% sobre o avulso | ✅ Mostrado como dica para a loja; ↔️ loja define preço livre |

## Seção 3 — Status, horários e mapa

| Item | Situação |
|---|---|
| Status: recebido → confirmado → saiu → entregue / pronto → retirado | ✅ (código de retirada conferido) |
| Lembrete à loja se não confirmar | ✅ Contador no menu da loja + aviso na véspera (WhatsApp, quando ligado) |
| Capacidade por janela e "próximos horários livres" | 🟡 Bloqueia janela lotada; sugestão automática de horário livre ⬜ |
| Alerta na agenda de pedido perto de atrasar | ✅ Selo "Atrasado" + aviso de pedidos de dias anteriores sem desfecho |
| Permissão de localização só na tela do mapa; LGPD | ✅ |

## Seção 7 — Receita da plataforma

| Item | Situação |
|---|---|
| Mensalidade da loja | ✅ Paga pelo app (Pix/cartão na conta do ÁguaPrajá), 30 dias de teste, loja fora do ar sem plano pago |
| Gateway com subconta por loja + split | ✅ Mercado Pago marketplace (conta da loja + `TAXA_PLATAFORMA_PERCENTUAL`) · 🟡 credenciais cadastradas em 02/12; falta conferir se são de produção e o `MP_WEBHOOK_SECRET` |

## Seções 8 e 10 — Confiança e riscos

| Item | Situação |
|---|---|
| Só lojas com selo fiscal do Pará | 🟡 Declaração obrigatória + aprovação manual no admin |
| Venda de álcool só para 18+ | ✅ Declaração no pedido + "documento conferido" obrigatório na entrega |
| Termos de uso e privacidade | 🟡 Rascunho — revisar com advogado/contador |

## Além do documento (pedidos do dono)

- ✅ Planos livres (ex.: 3 galões por R$ 30)
- ✅ Frequência semanal / quinzenal / mensal com **ciência obrigatória** do dia e horário
- ✅ Marca e estoque no catálogo
- ✅ Site e app instalável com a **marca de cada distribuidora** (selo ÁguaPrajá discreto)
- ✅ Personalização completa: logo, capa, 5 cores (botões, topo, destaques, fundo, ícone), fonte, cantos, textos, nome do ícone, Instagram/WhatsApp — com prévia ao vivo

## Testes automáticos

- `simulador/`: `npm run test:simulador` — tabela da seção 4
- `app/`: `npm run test:assinatura` — mensalidade, galão além do plano, saldo, pausa, cascos
