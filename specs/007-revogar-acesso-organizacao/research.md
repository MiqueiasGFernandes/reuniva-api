# Pesquisa — Revogar acesso à igreja

## Fronteira de autorização

**Decisão** Reutilizar `IRegistrationIdentityPort` para autenticar e revalidar as contas, e preservar `AuthorizeRosterAccessUseCase` sem mudanças. **Motivo** A implementação atual bloqueia cada operação protegida quando não encontra vínculo ativo e executa o trabalho protegido dentro da transação que mantém sessão, vínculo e permissão estáveis. O critério de acesso pós-revogação já é coberto por `tests/integration/roster-access-authorization.integration-spec.ts`, hoje com encerramento direto por SQL. **Alternativa** Criar uma checagem de autorização dentro do novo controller, rejeitada por duplicar regra e enfraquecer isolamento.

## Autoridade administrativa

**Decisão** Reutilizar a mesma fonte de identidade, o vínculo ativo e `is_administrator` usados por `AccessRosterAdministrationUseCase`, com um caso de uso próprio para revogar vínculos. **Motivo** A autorização existente é específica a concessões de manutenção e bloqueia autorremissão; o encerramento precisa também proteger o último administrador e obter ordem de bloqueios diferente. **Alternativa** Ampliar o caso de uso genérico de administração de permissões com opções ou callbacks, rejeitada por misturar regras de autorização de rol com ciclo de vida do vínculo.

## Concorrência e último administrador

**Decisão** Bloquear primeiro as contas do ator e do destino em ordem determinística, depois bloquear a linha da igreja, e só então bloquear/consultar os vínculos. Serializar revogações da mesma igreja pela linha da organização antes de verificar quantos administradores permanecem. **Motivo** A autorização do rol já usa bloqueios de conta antes do vínculo; a linha da organização serializa revogações de destinos distintos e evita que duas transações encerrem simultaneamente os últimos administradores. **Alternativa** Contar administradores sem serialização, rejeitada por permitir que corridas deixem a igreja sem administração.

## Auditoria manual e automática

**Decisão** Acrescentar a ação `membership_revoked`, com autor obrigatório e capacidade nula, ao histórico existente. Manter `membership_end` com autor nulo e capacidade preenchida para encerramentos automáticos já especificados. Aplicar as combinações com restrições de banco e atualizar o contrato do histórico. **Motivo** IAM-005 exige identificar quem realizou a revogação; atribuir essa ação a um encerramento automático confundiria a autoria. Um evento por revogação atende ao critério sem criar uma segunda trilha/end-point. **Alternativas** Usar `membership_end` para ambas as situações, rejeitada por contradizer a decisão aprovada; gravar `revoke` por capacidade, rejeitada por não representar o encerramento do vínculo quando não houver permissão de rol ativa.

**Decisão** Uma falha recuperável de auditoria não reverte o encerramento; registrar aviso depois do commit e não repetir a tentativa. **Motivo** Reutiliza a política já aprovada e o savepoint implementado em `PgRosterAccessRepository`. Falha da transação principal continua sendo erro.

## Persistência das permissões do episódio

**Decisão** Remover as concessões do episódio na mesma transação e registrar cada encerramento automático conforme [a decisão da 005](../005-acesso-rol-igreja/research.md#encerramento-automático-auditado). Manter as linhas apenas impediria seu uso pela verificação de vínculo ativo e deixaria o encerramento sem registro por capacidade. O histórico anterior permanece na auditoria.

## Contrato HTTP

**Decisão** Expor `DELETE /api/v1/organizations/{organizationId}/memberships/{accountId}` e responder `204` após o commit. Recusar conta do próprio ator, alvo inexistente/inativo, autoridade ausente e encerramento do último administrador com o problema `404` já usado para preservar sigilo organizacional. **Motivo** Segue o recurso de vínculo e os contratos de erro organizacional atuais, sem revelar se há vínculo no tenant indicado.
