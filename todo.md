# Kevoxx — Estado do projeto

## Concluído

- [x] Autenticação própria (e-mail + senha, scrypt, sessão JWT de 7 dias)
- [x] Seed automático do administrador no primeiro boot
- [x] Gestão de usuários (criar, papel, redefinir senha, ativar/desativar)
- [x] Permissões por papel aplicadas no servidor (ADMIN, ESTOQUE, VISUALIZACAO)
- [x] Migração única e coerente com o schema (`drizzle/0000_*.sql`)
- [x] Migração automática no deploy (`node dist/migrate.js`)
- [x] Dockerfile multi-stage corrigido; compose com MySQL + healthcheck
- [x] Financeiro usando `financial.*`; Relatórios com exportação PDF/Excel funcionando
- [x] Gráficos com as cores do tema (não mais pretos)
- [x] Datas no fuso local e filtro incluindo o dia final
- [x] Movimentações atômicas com bloqueio de linha
- [x] ROI calculado ao criar/editar produto
- [x] Exclusão de produto remove o histórico; categoria em uso é bloqueada com mensagem clara
- [x] Interface em português (rótulos, mensagens, datas, moeda)
- [x] Typecheck, testes e build passando

## Próximos passos

- [ ] Tela para gerar/baixar QR Code e código de barras (o backend já existe em `products.generateQRCode`, `generateBarcode` e `generateLabel`)
- [ ] Exportação em PDF da lista de produtos direto na tela de Produtos
- [ ] Backup/restauração do banco pela interface
- [ ] Notificações de estoque baixo por e-mail/WhatsApp (hoje só na tela de Alertas)
- [ ] Log de auditoria (quem alterou o quê)
- [x] Renomear o pacote para `kevoxx` e unificar a marca nos documentos deste clone (o caminho remoto antigo do GitHub foi mantido; nenhuma publicação foi feita)
- [ ] Revogar a chave Stripe `sk_live_` que estava exposta em `MASTER_KEY.md` do repositório privado `logitech-dashboard-clean`
- [ ] Implementar multi-tenancy com isolamento por empresa antes de hospedar várias empresas no mesmo serviço
- [ ] Implementar catálogo de planos, limites e checagem de permissões/entitlements no servidor
- [ ] Integrar cobrança recorrente, webhooks idempotentes, inadimplência, cancelamento e portal do assinante
- [ ] Criar onboarding self-service e migrar/testar os dados legados com tenant_id
