# Kevoxx: potencial comercial e proposta SaaS

**Data da análise: 1º de dezembro de 2026**
**Elaboração:** Manus AI
**Marca no projeto:** Kevoxx — Sistema de Gestão de Estoque

## O que o produto já entrega — e o que falta para vender como SaaS

O clone atual já tem login por e-mail e senha, dashboard, cadastro de produtos e categorias, entradas e saídas de estoque, alertas exibidos no sistema, histórico, relatórios, exportação PDF/Excel, financeiro básico e gestão de usuários com três papéis. Há também cálculos de ROI e giro, mas a análise financeira de probabilidade é heurística; não deve ser anunciada como previsão confiável.

A aplicação está estruturada como uma instalação única. Não há empresa/tenant, associação de usuários a empresas, planos, limites ou cobrança recorrente. As tabelas de produtos, categorias e transações não têm escopo por empresa. Portanto, **não coloque contas de clientes diferentes no mesmo serviço antes de implementar e testar isolamento multi-tenant**. Um bug de escopo poderia expor ou alterar dados de outra empresa.

O caminho mais prudente é validar a oferta com demonstrações e um piloto controlado, depois implementar multi-tenancy e cobrança antes de abrir autoatendimento. Uma instalação separada por cliente pode servir a uma implantação assistida de curta duração, mas não substitui uma arquitetura SaaS compartilhada e cria trabalho operacional por cliente.

## Faixa de mercado observada

As páginas oficiais consultadas mostram planos de entrada de R$ 60/mês no Bling e R$ 66/mês no Olist Tiny. O Tiny também apresenta planos acima disso, com ofertas promocionais que podem mudar. A Conta Azul publica planos completos de ERP com valores mensais a partir de R$ 179,90 no anual; os preços publicados variam por porte e quantidade de usuários. Essas ofertas incluem escopos mais amplos — como emissão fiscal, integrações comerciais ou gestão financeira — e não são uma comparação funcional direta com um produto focado em estoque. [1] [2] [3]

Como hipótese inicial para um sistema especialista em estoque, vale testar mensalidades abaixo das soluções ERP mais completas, sem competir apenas por preço. Sugiro começar com R$ 49, R$ 89, R$ 159 e R$ 299. São **preços a validar**, não preços consolidados nem promessa de conversão. O preço final depende de quem compra, suporte exigido, custos reais e disposição a pagar.

## Quatro níveis para testar

**Básico — R$ 49/mês.** Uma empresa, um usuário e até 500 produtos. Produtos e categorias, movimentações, dashboard, alertas dentro do sistema e histórico essencial. É a entrada para pequenos negócios que hoje usam planilha. Os limites de produtos e usuários são uma proposta; a aplicação ainda não os impõe por plano.

**Intermediário — R$ 89/mês.** Uma empresa, até três usuários e 2.500 produtos. Inclui o núcleo do Básico, módulo financeiro atual, relatórios e exportação PDF/Excel. Esse nível deve ser o principal para o pequeno negócio que precisa de rastreabilidade e visão de custo/estoque.

**Pro — R$ 159/mês.** Uma empresa, até oito usuários e 10.000 produtos. Inclui recursos do Intermediário, papéis de acesso já existentes (administração, estoque e visualização), relatórios completos e prioridade de atendimento em horário comercial. A prioridade de atendimento exige capacidade operacional; não prometa prazo de resposta ou SLA antes de medi-lo.

**Pro Plus — R$ 299/mês.** Uma empresa, até 20 usuários e 25.000 produtos, com configuração assistida e treinamento inicial agendado. Pode incluir suporte prioritário, sujeito a horário e escopo escritos. Multiempresa, múltiplos depósitos, API, alertas por WhatsApp/e-mail, log de auditoria e SLA não devem ser anunciados como ativos: dependem de desenvolvimento e validação. Pro Plus não deve vender nenhum desses itens antes de estar pronto.

Os limites exatos precisam ser testados com usuários reais e carga. Em especial, cadastro de produtos, relatórios, armazenamento de anexos e volume de movimentações podem ser limitantes diferentes; limite de catálogo sozinho não deve ser usado como sinônimo de capacidade técnica.

## Quanto poderia gerar: cenários, não previsão

Para estimar uma mensalidade média, usei uma mistura hipotética de clientes: 50% no Básico, 30% no Intermediário, 15% no Pro e 5% no Pro Plus. Com os preços acima, a média ponderada é **R$ 90 por cliente/mês**. A mistura real pode divergir muito.

Os cenários mostram faturamento recorrente bruto (MRR) e uma sobra simplificada depois de taxas do cartão, suporte variável e uma verba hipotética de infraestrutura. A tarifa pública padrão da Stripe para cartão nacional consultada é 3,99% + R$ 0,39 por transação. Com cobrança média de R$ 90, isso equivale a cerca de R$ 3,98 por pagamento, ou 4,42%. O modelo presume que todos pagam por cartão; Pix ou boleto mudam o custo. [4]

Com 10 clientes pagantes, o MRR bruto seria R$ 900 e a sobra ilustrativa cerca de R$ 160/mês. Com 30 clientes, seriam R$ 2.700 brutos e aproximadamente R$ 1.681 de sobra. Com 100, R$ 9.000 brutos e R$ 6.402 de sobra. Com 300 clientes, R$ 27.000 brutos e R$ 20.306 de sobra. As sobras são antes de impostos e aquisição de clientes.

**Premissas da sobra:** taxa Stripe padrão para cartão nacional; R$ 10 por cliente/mês para até 15 minutos de suporte, precificado internamente a R$ 40/h; infraestrutura hipotética de R$ 600/mês para 10 e 30 clientes, R$ 1.200 para 100 e R$ 2.500 para 300 clientes. Esses valores de suporte e infraestrutura são hipóteses para planejamento, não cotações nem custos observados do seu produto.

A sobra não é lucro líquido nem renda pessoal. Não inclui impostos, contador, marketing/CAC, tempo de vendas e desenvolvimento, salários, inadimplência, estornos, chargebacks, eventual tarifa adicional do produto de cobrança recorrente, ferramentas, segurança, monitoramento, backups externos ou aumento de suporte. O ARR equivalente seria R$ 10,8 mil, R$ 32,4 mil, R$ 108 mil e R$ 324 mil, respectivamente, apenas se cada base de clientes permanecesse estável por 12 meses. Não é previsão de receita anual.

Um segundo provedor pode mudar a conta. O Asaas publica tarifas distintas para Pix, boleto e cartão, e informa condições promocionais para novos cadastros. Compare as taxas e condições vigentes antes de escolher; não fixe a previsão em uma promoção temporária. [5]

## Arquitetura que precisa entrar no produto

1. **Empresa e associação de usuários:** adicionar `tenants`/empresas e uma associação de usuários a empresas com papel por associação. Cada empresa deve ter seus próprios produtos, categorias e transações. Migrar os dados existentes criando um tenant para a instalação atual.
2. **Isolamento obrigatório no servidor:** incluir `tenant_id` nas tabelas de negócio; passar o tenant ativo no contexto autenticado; aplicar filtro em toda consulta, escrita, relatório, exportação, busca por ID e operação de exclusão. Validar também referências entre produto, categoria e movimentação. Nunca confiar em `tenant_id` enviado pelo navegador. Criar testes de segurança provando que uma conta da empresa A não consegue ler nem alterar a empresa B.
3. **Catálogo de planos e direitos de uso:** centralizar limites e recursos por plano em um serviço de entitlements. Aplicar a validação no servidor, inclusive antes de criar usuários e produtos. Esconder botões no frontend melhora a experiência, mas não protege o acesso por si só. Registrar o uso e decidir o que acontece ao exceder limites.
4. **Assinaturas e pagamento:** criar assinatura por empresa, ciclo e estado (`trialing`, `active`, `past_due`, `canceled`, `suspended`), guardar IDs do cliente e assinatura do gateway e não armazenar dados de cartão. Usar checkout hospedado e webhooks com assinatura verificada e processamento idempotente. Criar uma área de plano, faturas, atualização de pagamento e cancelamento.
5. **Inadimplência e cancelamento:** definir antes da venda uma régua transparente. Exemplo para validar: avisos na falha, sete dias de tolerância, depois acesso somente leitura e exportação; cancelamento efetivo no fim do período pago, com política clara de retenção e exclusão dos dados. Evitar excluir dados imediatamente por uma falha temporária do gateway.
6. **Operação e conformidade:** backups testados, monitoramento, trilha administrativa, política de privacidade/termos, canal de suporte, processo de exportação e exclusão de dados. Só anunciar disponibilidade ou SLA após medir o serviço em produção.

## Próximos passos recomendados

Primeiro, entrevistar 10 a 15 pequenos negócios do perfil que você quer atender e demonstrar tarefas reais: cadastrar produtos, registrar movimentações e localizar um relatório. Tentar vender um piloto pago, em vez de perguntar apenas “você pagaria?”. Registrar qual dor fez a pessoa comprar, qual preço aceitou e quanto suporte consumiu.

Em paralelo, priorizar auditoria de logs, backup/restauração testados, monitoramento e revisão de segurança. Depois implementar tenant e isolamento, cobrindo primeiro as rotas de escrita, leitura, relatórios e exportações com testes entre empresas. Em seguida adicionar planos/limites e gateway de pagamento em ambiente de teste. Só então abrir assinaturas online.

## Referências

[1]: https://www.bling.com.br/planos-e-precos "Planos e preços oficiais do Bling"
[2]: https://tiny.com.br/ "Planos oficiais do Olist Tiny"
[3]: https://contaazul.com/planos/ "Planos e preços oficiais da Conta Azul"
[4]: https://stripe.com/br/pricing "Preços oficiais da Stripe no Brasil"
[5]: https://www.asaas.com/precos-e-taxas "Preços e tarifas oficiais do Asaas"
