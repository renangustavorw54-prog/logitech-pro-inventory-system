# Plano — habilitar planos SaaS Kevoxx

## Objetivo

Preparar o Kevoxx local para operar quatro planos mensais com cadastro de empresas, isolamento de dados entre empresas, limites no servidor, teste gratuito e status de assinatura. As alterações ficam locais, sem push. Não alegar cobrança automática: falta escolher/provisionar o gateway e inserir credenciais/webhook.

## Abordagem

- Usar `tenants` como espaço organizacional; manter cada usuário ligado a um tenant. Adicionar `tenantId` às entidades de categorias, produtos e movimentações e exigir o tenant autenticado em todas as consultas, atualizações, exclusões, agregações e exportações.
- Criar migração aditiva: preservar os dados da instalação atual, associando-os a um tenant legado; criar assinatura interna para essa instalação sem interromper logins.
- Centralizar catálogo dos planos e entitlements no servidor. Limites iniciais: Básico 500 produtos/1 usuário; Intermediário 2.500/3; Pro 10.000/8; Pro Plus 25.000/20. Liberar finanças e exportações a partir do Intermediário; estoque e relatórios básicos permanecem em todos.
- Incluir cadastro público de empresa/administrador com plano selecionado e 14 dias de teste. Trial expirado fica somente para leitura; relatórios básicos continuam disponíveis e recursos de finanças/exportações seguem os direitos do plano escolhido.
- Criar painel de uso/plano e gestão manual de assinaturas para operador autorizado por allowlist `PLATFORM_ADMIN_EMAILS`. Estados e datas ficam no banco. A ativação manual exige data final futura para planos ativos e o checkout/pagamentos não são simulados.
- Não migrar ou alterar a identidade do repositório remoto. Build, testes e arquivo ZIP poderão ser atualizados localmente após as mudanças.

## Experiência e estilo

Reusar o layout atual do Kevoxx, sua paleta e componentes de formulário/tabela existentes. A tela de plano é direta e responsiva, mostra plano/status, uso de produtos/usuários e data do trial, e avisa que cobrança online ainda não está integrada. Não redesenhar o produto inteiro.

## Pastas e responsabilidades

- `drizzle/schema.ts`, `drizzle/0001_saas_tenants.sql`, `drizzle/meta/`: tenants, campos de escopo, assinaturas e migração de dados existentes.
- `server/db.ts`: operações tenant-aware e cadastro transacional.
- `server/services/entitlements.ts`: catálogo de planos, cálculo de direitos, estados e limites.
- `server/_core/context.ts`, `server/_core/trpc.ts`, `server/auth/`: contexto autenticado e proteção de tenant/assinatura.
- `server/routers/`: escopo de domínio, inscrição, status e operação administrativa de assinatura.
- `client/src/pages/`, `client/src/App.tsx`, `client/src/components/`: cadastro, conta/plano e uso; navegação coerente com papéis.
- `plan.md`, `todo.md`, `PRICING.md`: decisões de implementação e pendências honestas.

## Restrições

Não usar pagamento automatizado nem marcar plano pago por ação do próprio assinante. O painel administrativo deve exigir `PLATFORM_ADMIN_EMAILS`; vazio significa sem operador autorizado. Tenant ID vem do usuário autenticado, nunca da entrada do navegador. Dados expirados não são apagados automaticamente. Migração não deve apagar dados e precisa ser validada em cópia descartável antes de produção. Criação de produtos e usuários ativos deve revalidar cotas sob lock transacional do tenant.
