# Kevoxx — Sistema de Gestão de Estoque

Sistema web de controle de estoque para pequenos e médios negócios: produtos, categorias, entradas e saídas, alertas de estoque baixo, relatórios em PDF/Excel, visão financeira (ROI e heurística simples de probabilidade) e gestão de usuários com três níveis de permissão.

Stack: React 19 + Vite 7 + Tailwind 4 + tRPC 11 + Express + Drizzle ORM + MySQL/MariaDB.

![Dashboard](assets/marketing/dashboard.webp)

## Funcionalidades

| Módulo | O que faz |
| --- | --- |
| Dashboard | Total de produtos, itens abaixo do mínimo, valor do inventário, gráfico de entradas/saídas e últimas movimentações |
| Produtos | CRUD com categoria, estoque mínimo, preço, custo e status (OK/BAIXO) |
| Categorias | CRUD com bloqueio de exclusão quando há produtos vinculados |
| Movimentações | Entrada e saída de estoque em transação atômica, com observações |
| Alertas | Lista de produtos críticos e baixos |
| Histórico | Todas as transações com filtro de período |
| Relatórios | Totais do período, gráficos por produto, top 10 movimentados, exportação PDF e Excel |
| Financeiro | Investimento total, lucro potencial, ROI por produto e probabilidade de venda |
| Usuários | Criação de contas, troca de papel, redefinição de senha e desativação (somente ADMIN) |

### Perfis de acesso

| Papel | Pode |
| --- | --- |
| **ADMIN** | Tudo, incluindo gestão de usuários |
| **ESTOQUE** | Criar/editar produtos e categorias, registrar movimentações, exportar relatórios |
| **VISUALIZACAO** | Consultar estoque, alertas e relatórios; exportar |

As permissões são aplicadas no servidor (não apenas escondidas na tela).

## Como rodar

### 1. Pré-requisitos

- Node.js 22+ e pnpm 10
- MySQL 8 ou MariaDB 10.6+

### 2. Configurar

```bash
cp .env.example .env
# edite DATABASE_URL, JWT_SECRET e ADMIN_EMAIL/ADMIN_PASSWORD
```

`JWT_SECRET` é obrigatório (mínimo de 32 caracteres). Gere com:

```bash
openssl rand -base64 48
```

### 3. Banco e aplicação

```bash
pnpm install
pnpm db:migrate   # cria as tabelas
pnpm dev          # http://localhost:3000
```

No primeiro boot o sistema cria o administrador informado em `ADMIN_EMAIL`/`ADMIN_PASSWORD`. Se `ADMIN_PASSWORD` ficar vazio, uma senha aleatória é gerada e impressa no log — troque-a depois em **Usuários**.

### 4. Produção

```bash
pnpm build
pnpm start:prod   # aplica migrações e sobe o servidor
```

O frontend é servido pelo próprio Express a partir de `dist/public`.

## Telas

![Produtos](assets/marketing/produtos.webp)
![Financeiro](assets/marketing/financeiro.webp)
![Relatórios](assets/marketing/relatorios.webp)
![Usuários](assets/marketing/usuarios.webp)

## Deploy

Veja o [DEPLOY_GUIDE.md](DEPLOY_GUIDE.md) para Railway, Render e Docker (inclui `docker-compose.yml` com MySQL pronto).

## Situação SaaS e venda

Este clone funciona como uma instalação única. Ainda não tem isolamento multi-tenant, planos, limites por assinatura nem cobrança recorrente; não hospede empresas diferentes na mesma instância antes de implementar e testar esse isolamento no servidor. Os planos em `PRICING.md` são propostas comerciais, não recursos ativos.

Veja [PRICING.md](PRICING.md) para os quatro níveis propostos e [ANALISE_COMERCIAL_KEVOXX.md](ANALISE_COMERCIAL_KEVOXX.md) para benchmark, cenários de renda e arquitetura necessária. A análise financeira atual é descritiva/heurística e não deve ser tratada como previsão de vendas.

## Scripts

| Comando | Descrição |
| --- | --- |
| `pnpm dev` | Servidor de desenvolvimento com recarga |
| `pnpm build` | Compila frontend (`dist/public`) e servidor (`dist/index.js`, `dist/migrate.js`) |
| `pnpm start` | Sobe o servidor já compilado (sem migrar) |
| `pnpm start:prod` | Migra o banco e sobe o servidor |
| `pnpm check` | Verificação de tipos |
| `pnpm test` | Testes (Vitest) |
| `pnpm db:generate` / `pnpm db:migrate` | Gera/aplica migrações do Drizzle |

## Estrutura

```
client/src/pages/        telas (Dashboard, Produtos, Movimentações, Usuários...)
client/src/hooks/        useAuth, usePermissions
server/_core/            Express, tRPC, env, contexto
server/auth/             senha (scrypt), sessão (JWT), middleware de permissão, seed do admin
server/routers/          procedures tRPC por domínio
server/services/         alertas, relatórios, PDF/Excel, análise financeira
server/db.ts             acesso ao banco
drizzle/                 schema e migrações
```

## Licença

MIT — veja [LICENSE](LICENSE).
