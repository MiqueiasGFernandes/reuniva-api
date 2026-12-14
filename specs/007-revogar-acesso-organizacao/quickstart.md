# Validação — Revogar vínculo com uma igreja

Requisitos: Node.js `26.14.0`, dependências instaladas e Docker disponível.

1. Inicie o PostgreSQL descartável: `docker compose -f docker-compose.yml up -d --wait`.
2. Execute `npm run build`.
3. Execute a integração: `npm run test:integration -- --runTestsByPath tests/integration/roster-access-transaction.integration-spec.ts tests/integration/roster-access-authorization.integration-spec.ts`.
4. Execute o E2E: `npm run test:e2e -- --runTestsByPath tests/e2e/organizations/organization-membership-revocation.e2e-spec.ts tests/e2e/roster-access-grant.e2e-spec.ts`.
5. Execute `npm test` para as suítes completas e confira se a auditoria antiga permanece compatível.
6. Encerre o PostgreSQL descartável: `docker compose -f docker-compose.yml down`.

Os testes devem usar apenas identidades e igrejas sintéticas e demonstrar:

- revogação autorizada em A, bloqueio de operação protegida após a confirmação e preservação do acesso em B;
- recusa sem mudança de estado para sessão inválida, administrador de outra igreja, pessoa com permissão de rol sem administração e tentativa do último administrador;
- corridas entre revogações preservando um administrador ativo;
- evento `membership_revoked` com igreja, ator, alvo, ação e instante; `capability` nula somente nesse evento;
- falha recuperável da auditoria sem rollback da revogação, com aviso pós-commit e sem repetição do evento;
- falha de transação/commit sem resposta de sucesso;
- consistência da paginação e leitura de eventos anteriores `grant`, `revoke` e `membership_end`.

- Com zero, uma e duas permissões, conferir respectivamente zero, um e dois eventos automáticos além da revogação manual. Injetar falha em um evento e conferir os demais. Repetir o pedido antes de novo vínculo e verificar que o histórico não duplicou. Após novo vínculo, confirmar que leitura e escrita exigem novas concessões.

## Resultado

Build e suíte completa passaram. Após ampliar os cenários, as suítes direcionadas passaram com 4 testes E2E de revogação e 9 testes de integração de permissões. A falha de persistência testada ocorre durante a remoção de permissões. Não houve injeção de falha no comando COMMIT.
