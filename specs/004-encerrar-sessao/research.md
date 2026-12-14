# Pesquisa — Encerrar a sessão

## Revogação

**Decisão:** atualizar `revoked_at` em `identity_sessions` pela hash da credencial apresentada e confirmar após a persistência. A consulta existente `findActiveAccountIdBySessionToken` já exige sessão não revogada, não expirada e conta ativa.

**Justificativa:** o estado compartilhado em PostgreSQL permite recusa imediata em diferentes instâncias e preserva o contrato de login existente.

**Alternativas consideradas:** apagar somente a credencial no cliente não impede sua reutilização. Invalidar todas as sessões da conta ultrapassa o escopo da sessão atual.

## Repetição após falha de comunicação

**Decisão:** tornar o encerramento idempotente. Credenciais sintaticamente válidas recebem confirmação genérica mesmo quando já revogadas ou desconhecidas. Erros de persistência não recebem confirmação de sucesso.

**Justificativa:** uma resposta perdida após o commit pode ser repetida sem reativar a sessão ou revelar sua existência.

**Alternativa considerada:** recusar toda credencial já revogada impede distinguir uma resposta perdida de uma falha de encerramento.

## Integração

**Decisão:** usar o padrão Bearer existente e aplicar a verificação de sessão ativa a cada operação protegida. Testar a recusa com uma operação protegida já disponível.

**Justificativa:** fichas e relação de membros não estão implementadas neste repositório. Os clientes correspondentes precisam integrar a saída e validar sua própria navegação.

**Alternativa considerada:** simular telas inexistentes nesta API não demonstra a jornada real.
