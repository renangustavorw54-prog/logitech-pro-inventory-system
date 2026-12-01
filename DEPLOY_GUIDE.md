# Guia de Deploy — Kevoxx

O que o deploy precisa fazer, em qualquer plataforma:

1. `pnpm install --frozen-lockfile`
2. `pnpm build` (gera `dist/public` com o frontend e `dist/index.js` + `dist/migrate.js`)
3. `node dist/migrate.js` (cria/atualiza as tabelas)
4. `node dist/index.js` (sobe o servidor na porta `PORT`)

## Variáveis de ambiente

| Variável                | Obrigatória | Observação                                                                                                                  |
| ----------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`          | sim         | `mysql://usuario:senha@host:3306/kevoxx`                                                                                    |
| `JWT_SECRET`            | sim         | mínimo 32 caracteres (`openssl rand -base64 48`)                                                                            |
| `ADMIN_EMAIL`           | recomendada | e-mail do administrador criado no primeiro boot                                                                             |
| `ADMIN_PASSWORD`        | recomendada | senha inicial do administrador                                                                                              |
| `PLATFORM_ADMIN_EMAILS` | não         | lista separada por vírgulas de operadores Kevoxx autorizados a administrar assinaturas manualmente; vazio desativa o painel |
| `PORT`                  | não         | padrão 3000                                                                                                                 |
| `TRUST_PROXY_HOPS`      | depende     | número de proxies confiáveis à frente da aplicação; configure somente conforme a topologia do provedor |

Não são mais necessárias: `OWNER_OPEN_ID`, `VITE_APP_ID`, `OAUTH_SERVER_URL`, `VITE_OAUTH_PORTAL_URL` (o login é próprio, por e-mail e senha).

## Railway

O arquivo `railway.json` já define build e start com migração:

```json
"buildCommand": "pnpm install --frozen-lockfile && pnpm build",
"startCommand": "node dist/migrate.js && node dist/index.js"
```

1. Crie um projeto e adicione um banco **MySQL**.
2. Adicione o serviço a partir do repositório GitHub.
3. Em _Variables_, defina `DATABASE_URL` (use a referência `${{MySQL.MYSQL_URL}}` do Railway), `JWT_SECRET`, `ADMIN_EMAIL` e `ADMIN_PASSWORD`.
4. Deploy. O log deve mostrar `✅ Migrações aplicadas com sucesso.` e `🚀 KEVOXX ONLINE`.

Novos clientes podem criar empresa pela página **Criar conta**, escolher um dos quatro planos e iniciar trial de 14 dias. Após o prazo, a conta fica somente para leitura. Nesta versão a cobrança recorrente, checkout e confirmação automática de pagamento ainda não estão integrados; ativação/regularização é operação manual de um endereço autorizado em `PLATFORM_ADMIN_EMAILS`.

Antes de aplicar a migração `0001_saas_tenants` a um banco existente, faça backup e valide-a numa cópia descartável. Confira primeiro que não existem e-mails duplicados após normalização (a consulta não deve retornar linhas):

```sql
SELECT LOWER(TRIM(email)) AS email_normalizado, COUNT(*) AS quantidade
FROM users
WHERE email IS NOT NULL
GROUP BY LOWER(TRIM(email))
HAVING COUNT(*) > 1;
```

A migração normaliza e-mails e cria uma constraint única antes das demais alterações; se encontrar duplicatas, ela para cedo. Resolva as colisões preservando a conta correta antes de tentar novamente. Não rode migrações contra produção sem backup, validação em cópia, janela e plano de rollback. A migração preserva registros associando-os ao tenant legado `Empresa legada Kevoxx`; esse tenant recebe assinatura interna para evitar corte de acesso à instalação atual.

O limitador embutido de login/cadastro é local a cada processo e tem cardinalidade limitada; para múltiplas instâncias, configure também rate limiting compartilhado no proxy/ingress. Configure `TRUST_PROXY_HOPS` com o número exato de proxies confiáveis do provedor para que endereços IP não colapsem no endereço do proxy; não habilite confiança indiscriminada em cabeçalhos encaminhados.

## Render

`render.yaml` descreve somente o serviço web. Ele **não provisiona MySQL/MariaDB**; crie ou contrate um banco compatível separadamente e configure a URL em `DATABASE_URL`. Não use um serviço Docker genérico como se fosse um banco MySQL.

- Build Command: `pnpm install --frozen-lockfile && pnpm build`
- Start Command: `node dist/migrate.js && node dist/index.js`
- Health Check Path: `/health`
- Variáveis: `DATABASE_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `PLATFORM_ADMIN_EMAILS` (separada por vírgulas; necessária apenas para habilitar o painel interno)

## Docker / VPS

```bash
cp .env.example .env    # ajuste JWT_SECRET, ADMIN_* e as senhas do MySQL
docker compose up -d --build
```

O `docker-compose.yml` sobe MySQL 8 com healthcheck e a aplicação só inicia quando o banco responde. O `Dockerfile` usa build multi-stage (Node 22) e roda a migração antes do servidor.

## Checklist pós-deploy

- [ ] `/health` responde `200`
- [ ] Login com `ADMIN_EMAIL` funciona e a tela abre (sem página branca)
- [ ] Criar categoria, produto e uma entrada de estoque
- [ ] Exportar um PDF e um Excel em **Relatórios**
- [ ] Criar um usuário **VISUALIZACAO** e confirmar que ele não vê botões de edição
- [ ] Trocar a senha inicial do administrador

## Problemas comuns

| Sintoma                                | Causa                                               | Solução                                                           |
| -------------------------------------- | --------------------------------------------------- | ----------------------------------------------------------------- |
| Tela branca no login                   | antigo OAuth sem variáveis                          | esta versão não usa OAuth; confirme que está rodando o build novo |
| HTTP 500 ao listar produtos            | migração não aplicada (`role enum('user','admin')`) | rode `node dist/migrate.js`                                       |
| `JWT_SECRET is required`               | variável ausente                                    | defina uma chave com 32+ caracteres                               |
| PDF não gera                           | versão antiga do import do jsPDF                    | atualize para este commit                                         |
| "Banco de dados conectado" não aparece | `DATABASE_URL` inválida                             | teste a URL com `mysql` antes                                     |
