# Proposta de planos mensais Kevoxx

> **Proposta comercial para validação — não está implementada no sistema.** O Kevoxx atual ainda não tem multi-tenancy, cobrança recorrente, limites por plano nem bloqueio de recursos por assinatura. Não ofereça conta self-service compartilhada até concluir o isolamento por empresa e testar os controles no servidor.

Os valores abaixo são hipóteses iniciais de preço mensal, em reais. O benchmark e as premissas estão em `ANALISE_COMERCIAL_KEVOXX.md`. Planos concorrentes consultados incluem ERPs mais amplos, portanto servem apenas como referência de faixa, não como comparação funcional direta.

## Básico — R$ 49/mês

Uma empresa, um usuário e até 500 produtos. Propõe acesso ao cadastro de produtos e categorias, movimentações de estoque, dashboard, alertas na tela e histórico essencial. Os limites comerciais dependem de implementação de entitlements.

## Intermediário — R$ 89/mês

Uma empresa, até três usuários e 2.500 produtos. Inclui o núcleo do Básico, módulo financeiro disponível atualmente, relatórios e exportação PDF/Excel.

## Pro — R$ 159/mês

Uma empresa, até oito usuários e 10.000 produtos. Inclui o plano Intermediário, papéis de usuário existentes e atendimento prioritário em horário comercial, condicionado a capacidade de suporte e política de resposta definida.

## Pro Plus — R$ 299/mês

Uma empresa, até 20 usuários e 25.000 produtos. Inclui os recursos do Pro, configuração assistida e treinamento inicial agendado. Não anunciar suporte 24/7, SLA, múltiplas empresas/depósitos, API, alertas por WhatsApp/e-mail nem auditoria como recursos ativos: dependem de implementação e validação.

## Regras comerciais a decidir

Validar esses preços em pilotos pagos. Considere desconto anual somente depois de medir cancelamentos e custos. Antes do autoatendimento, definir período de teste, reajuste, mudança de plano, limites/excedentes, falhas de pagamento, tolerância de inadimplência, cancelamento, exportação de dados, retenção e exclusão. Não prometa disponibilidade garantida até haver monitoramento e histórico operacional.
