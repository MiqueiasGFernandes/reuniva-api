# Pesquisa — Base de vínculos para T005

Decisão do responsável — Limitar a entrega atual ao necessário para desbloquear T005.

Decisão de desenho — Usar tabela de episódios de vínculo, com UUID próprio, conta, organização, autoridade administrativa e instantes de início e encerramento. Reutilizar referências reais de identity_accounts e organization_registrations.

Motivo — A porta IRosterAccessPort já identifica permissões pelo membershipId. Um novo episódio permite distinguir retorno de uma concessão anterior. Unicidade parcial protege o vínculo ativo.

Alternativa avaliada — Usar a chave organização e conta como identidade permanente. Isso exigiria outro mecanismo para distinguir permissões de episódios anteriores.

Sequência — Entregar esquema e testes de integridade. Retomar a migration de permissões e auditoria de T005 sobre essa base. Coordenação transacional, primeira designação, convites, cadastro público, verificação de e-mail e envio pertencem às próximas entregas.

A pesquisa no código confirmou que existe IEmailGatewayPort sem adapter registrado, que não há verificação de e-mail persistida e que o provider de designação permanece indisponível. Essas integrações serão resolvidas nos marcos correspondentes.

## Evolução ORG-003 — pesquisa de código

**Decisão proposta** Manter convite organizacional separado do convite IAM-006 e reutilizar a porta de e-mail. O convite existente cria conta, vale 24 horas e é emitido por operação controlada. O novo convite trata vínculo, permissões e validade de sete dias. A alternativa de usar diretamente o convite de conta não representa uma igreja nem suas permissões.

**Decisão proposta** Reutilizar a fronteira transacional e os bloqueios existentes para concessões e revogação. O encerramento administrativo recusa autorrevogação, então a saída voluntária precisa de uma operação própria que preserve o último administrador. A auditoria existente não possui evento de criação de vínculo e seu savepoint tolera falha. A criação precisa assegurar o registro e as concessões junto ao vínculo.

**Decisões confirmadas** O convite inicia o IAM-006. Sessão correspondente e link recebido comprovam o controle do e-mail no aceite. Aplicar a regra de troca do FR-014, cancelamento do FR-016 e retenção do FR-017. A integração técnica e os mecanismos de retomada e limpeza estão no plano.

### Revisão T007 — contrato, IAM-006 e janela do provedor (2026-12-15)

- O contrato HTTP cobre emissão, consulta de status, início de conta, aceite, cancelamento e saída voluntária. Privacidade, autorização por igreja, prazo, troca, retenção, concorrência e resposta uniforme estão descritos em `contracts/convite-organizacional.md` e rastreados na spec.
- `IssueAccountInvitationUseCase` é o caminho existente de IAM-006, mas gera e envia um token de criação de conta de 24 horas. `IAccountInvitationRepository` não aceita token externo e a operação não cria vínculo. A integração deve manter tokens e propósitos separados, encaminhar ao IAM-006 apenas o endereço derivado pelo servidor do convite vigente e preservar a resposta uniforme para endereços com ou sem conta.
- `IEmailGatewayPort` já aceita chave opcional; `ResendEmailAdapter` a transmite como `Idempotency-Key`. A documentação oficial do Resend confirma retenção por 24 horas, resposta original para repetição idêntica e conflito se a mesma chave for usada com payload diferente ([documentação](https://resend.com/changelog/idempotency-keys)). O plano limita a retomada automática a essa janela e exige chave e mensagem imutáveis.
- Migrations 008–010 sustentam IAM-006. As migrations 011–012 tratam de recuperação de conta, não são pré-requisito para a criação/verificação de conta por convite; entram no setup somente quando a etapa de migration 013 ampliar explicitamente a fixture.
- Revisão do contrato concluída; decisões de arquitetura e consequências registradas em `adr-001-gestao-de-convites.md` (T021).
