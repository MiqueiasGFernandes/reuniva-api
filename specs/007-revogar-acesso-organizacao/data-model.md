# Modelo de dados — Revogar acesso à igreja

## Vínculo (`organization_memberships`)

O episódio ativo de uma conta em uma igreja tem `ended_at = NULL`. A revogação grava o instante UTC em `ended_at` na linha do episódio ativo. A combinação igreja/conta pode voltar a ter outro episódio, com novo `id`; episódios anteriores permanecem para histórico.

Campos usados:

- `id`: identificador do episódio e chave das permissões concedidas a ele.
- `organization_id`: igreja sob a qual o vínculo existe.
- `account_id`: pessoa vinculada.
- `is_administrator`: autoridade administrativa vigente enquanto o vínculo estiver ativo.
- `started_at`, `ended_at`: intervalo do episódio; o intervalo deve ser válido.

## Permissões (`roster_permissions`)

Cada capacidade (`read` ou `maintenance`) pertence a um episódio. Remover as concessões desse episódio junto com o encerramento. Para cada capacidade removida, tentar gravar `membership_end` no mesmo instante da revogação. Preservar os eventos anteriores. Um novo vínculo exige novas concessões.

## Histórico de acesso (`roster_access_audit`)

O histórico continua contendo igreja, ator, pessoa afetada, ação, capacidade e instante. A migration desta feature adiciona a ação manual `membership_revoked`, com ator obrigatório e capacidade nula. A ação automática existente `membership_end` permanece com ator nulo e capacidade obrigatória; `grant` e `revoke` mantêm ator e capacidade obrigatórios.

O endpoint de consulta existente retorna `capability: null` somente para `membership_revoked`. Os eventos históricos já persistidos mantêm valores e significados atuais.

## Transição

`Vínculo ativo → vínculo encerrado`

A mudança e a tentativa de auditoria acontecem na mesma transação. Falha recuperável apenas na tentativa de auditoria é isolada por savepoint; o encerramento ainda pode ser confirmado, acompanhado de aviso pós-commit.
