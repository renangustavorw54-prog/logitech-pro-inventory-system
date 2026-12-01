# Guia de validação comercial do Kevoxx

## Posicionamento inicial

Apresente o Kevoxx como uma proposta de gestão de estoque para pequenos negócios que querem substituir controles em planilhas por cadastro de produtos, movimentações rastreáveis, alertas na tela, relatórios exportáveis e uma visão financeira básica.

O produto atual não deve ser vendido como ERP completo. Não há emissão fiscal, integração de marketplaces, multiempresa, API pública, cobrança SaaS, notificações por WhatsApp/e-mail ou trilha de auditoria pronta. A análise financeira inclui cálculos e heurísticas simples, não uma previsão confiável.

## Validar antes de escalar

1. Escolha um segmento específico de pequenos negócios e entreviste 10 a 15 potenciais clientes.
2. Demonstre tarefas reais: cadastrar um produto, registrar uma entrada e uma saída, localizar um alerta e exportar um relatório.
3. Convide interessados para um piloto controlado e teste preços pagos, em vez de usar apenas pesquisa hipotética.
4. Registre conversão, cancelamentos, tempo de configuração, chamados por cliente e recursos que motivaram a compra.
5. Ajuste a oferta conforme os custos de suporte, infraestrutura e aquisição observados.

Os quatro níveis e preços de teste estão em `PRICING.md`. Eles são propostas, não planos já configurados no produto.

## Pré-requisitos antes de vender SaaS online

O projeto ainda usa dados sem escopo de empresa e não tem assinatura ou verificação de plano. Antes de colocar diferentes clientes na mesma instalação, implemente multi-tenancy e isolamento no servidor, teste leituras e escritas cruzadas entre empresas, aplique limites de plano no backend, integre cobrança e webhooks, defina inadimplência/cancelamento e valide backup, monitoramento, privacidade e suporte.

Não anunciar garantia de uptime, SLA, atendimento 24/7 nem recursos que não foram testados em produção. O roteiro técnico e comercial detalhado está em `ANALISE_COMERCIAL_KEVOXX.md`.
