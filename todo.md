# Kevoxx — estado do projeto

## Entregue nesta etapa (código local, ainda não publicado)

- [x] Catálogo dos planos no servidor e na interface: Básico (R$ 49/mês; 500 produtos/1 usuário), Intermediário (R$ 89/mês; 2.500/3), Pro (R$ 159/mês; 10.000/8) e Pro Plus (R$ 299/mês; 25.000/20). Preços continuam hipóteses comerciais a validar, conforme `ANALISE_COMERCIAL_KEVOXX.md`.
- [x] Modelo de tenants e assinaturas, `tenantId` em usuários/categorias/produtos/movimentações e queries/alterações/agregações/exportações de domínio filtradas pelo tenant autenticado.
- [x] Criação de produto e usuário ativo com validação final de cota sob lock transacional do tenant; tentativas acima do limite são recusadas pelo servidor.
- [x] Básico não habilita Financeiro nem exportações; Intermediário, Pro e Pro Plus habilitam os dois recursos. Consultas e relatórios básicos continuam disponíveis.
- [x] Cadastro público cria empresa, administrador e assinatura trial de 14 dias sem processar pagamento. O término do trial impede escritas e mantém consulta dos dados; exportações continuam sujeitas ao plano.
- [x] Página Plano e assinatura mostra status, data relevante e uso de produtos/usuários; menu esconde Financeiro em plano que não o inclui.
- [x] Painel operacional de assinatura valida no backend papel ADMIN e e-mail em `PLATFORM_ADMIN_EMAILS`; vazio não autoriza operadores. Alterações manuais exigem datas futuras para trial, vencimento e ativação paga não-interna.
- [x] Seed preserva o tenant legado interno; cookie usa `SameSite=None; Secure` em HTTPS e Lax em HTTP local.
- [x] Seed não promove e-mail de outro tenant; e-mail é normalizado e recebe índice único na migração, com verificação prévia de duplicatas.
- [x] Throttle por processo limpa entradas expiradas e limita a cardinalidade; configuração de proxies confiáveis é explícita. Em múltiplas instâncias, rate limit compartilhado ainda deve ser configurado no ingress.
- [x] Blueprint Render não simula um MySQL inexistente: banco externo é requisito documentado.
- [x] Validação final: `pnpm check` sem erros; `pnpm test` passou (18 testes); `pnpm build` passou com `dist/public/manus-routes.json` incluído.
- [x] SQL da migração executado em MariaDB descartável e isolado após schema legado sintético; tenant, assinatura interna e registros de usuário/categoria/produto/movimentação foram preservados e receberam `tenantId`.

## Bloqueadores para clientes e cobrança em produção

- [ ] Aplicar `drizzle/0001_saas_tenants.sql` ao banco real somente após backup validado e janela de mudança. O ensaio sintético passou, mas nenhuma migração foi executada no banco do usuário; confirmar associação de dados ao tenant `Empresa legada Kevoxx` e login atual em staging após aplicar.
- [ ] Configurar HTTPS, `DATABASE_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` e `PLATFORM_ADMIN_EMAILS` no ambiente de produção; cadastrar e testar o operador autorizado.
- [ ] Escolher e configurar gateway de cobrança recorrente; implementar checkout, webhooks autenticados/idempotentes, renovação, inadimplência, cancelamento/estorno e portal do assinante. Até lá, não vender como cobrança automática: o operador atualiza assinaturas manualmente.
- [ ] Fazer teste de ponta a ponta em staging: cadastro em cada plano, isolamento cruzado entre duas empresas, limites no último slot e no excesso, trial vencido/read-only, assinatura ativa com data final, finanças/exportações por plano e administração restrita por allowlist.
- [ ] Rodar a consulta de duplicatas de e-mail indicada no `DEPLOY_GUIDE.md` e resolver colisões antes da migração real; a instalação existente não foi inspecionada por conexão real.
- [ ] Publicar as alterações SaaS no GitHub somente quando autorizado; a branch local contém alterações não commitadas, baseadas no `main` publicado até `b444f17`.

## Pendências do produto anterior

- [ ] Tela para gerar/baixar QR Code e código de barras em lote (o backend existe em `products.generateQRCode`, `generateBarcode` e `generateLabel`).
- [ ] Exportação em PDF da lista de produtos diretamente na tela Produtos.
- [ ] Backup/restauração do banco pela interface.
- [ ] Notificações de estoque baixo por e-mail/WhatsApp (hoje só na tela de Alertas).
- [ ] Log de auditoria (quem alterou o quê).
- [x] Renomear o pacote para `kevoxx` e unificar a marca nos documentos deste clone; o repositório remoto foi mantido.
- [ ] Revogar a chave Stripe `sk_live_` que estava exposta em `MASTER_KEY.md` no repositório privado `logitech-dashboard-clean`; requer verificar/rotacionar a chave diretamente no provedor e retirar o segredo do histórico.
