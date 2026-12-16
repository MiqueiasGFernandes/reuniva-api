# Validação — ORG-003 Gestão de vínculos

Use Node de .nvmrc e as dependências já instaladas. Inicie o PostgreSQL descartável com `docker compose -f docker-compose.yml up -d --wait`.

Escreva e execute os testes de integração antes da migration, confirmando falha pela ausência da tabela. Após implementá-la, execute `npm run test:integration` e `npm run build`. Execute as suítes existentes aplicáveis para conferir regressões. Encerre o banco com `docker compose -f docker-compose.yml down`.

Verifique criação de vínculo com conta e organização reais do esquema de testes, recusa de referências inexistentes, recusa de vínculo ativo duplicado, aceitação da mesma conta em igrejas diferentes, encerramento seguido de novo episódio com outro id e preservação do histórico. Verifique recusa de término anterior ao início e de exclusão dos registros referenciados.

A suíte 005 possui cenários HTTP em falha esperada porque suas rotas ainda não existem. Registre essas falhas separadamente dos resultados deste marco.

## Resultado da implementação em 2026-12-11

Node 26.14.0 e PostgreSQL descartável do Compose utilizados. A primeira execução dos 14 testes falhou porque o arquivo da migration 003 ainda não existia. Após criar a migration, os 14 testes passaram.

`npm run build` passou. `npm test` executou 110 testes, com 103 aprovados e as sete falhas já existentes em roster-access-grant.e2e-spec.ts, causadas pelas rotas do rol ainda ausentes. As 21 demais suítes passaram, incluindo os testes novos de integridade e concorrência.

A migration 003 cria organization_memberships com referências reais, autoridade administrativa false por padrão, instantes de início e encerramento, restrição temporal e unicidade parcial do vínculo ativo. O banco de testes foi encerrado após a validação.

O esquema está disponível para a T005. A migration de permissões e auditoria continua pendente. Nenhuma migration foi aplicada a produção. As rotinas futuras que excluem contas ou organizações deverão respeitar as referências que preservam o histórico dos vínculos.

## Validação da evolução ORG-003

O resultado acima é histórico. A migration 004 já está presente e a migration 013 implementa convites. Use Node de `.nvmrc`, inicie PostgreSQL descartável com `docker compose -f docker-compose.yml up -d --wait`, execute `npm run build`, `npm run test:integration -- --runTestsByPath tests/integration/organization-membership-invitations.integration-spec.ts` e `npm run test:e2e -- --runTestsByPath tests/e2e/organizations/membership-fixture.e2e-spec.ts tests/e2e/organizations/membership-invitations.e2e-spec.ts tests/e2e/organizations/membership-isolation.e2e-spec.ts tests/e2e/organizations/organization-membership-revocation.e2e-spec.ts`; encerre o banco com `docker compose -f docker-compose.yml down`.

As suítes focadas usam PostgreSQL descartável e gateway de e-mail substituído. Cobrem convite com e sem conta, endereço diferente, segredo vencido ou substituído, emissão sem divulgação de conta, rejeição de envio, concorrência, perda de autoridade, rollback de auditoria, repetição após revogação, saída voluntária, último administrador e isolamento entre igrejas. A integração testa retomada após reinício com a mesma chave e mensagem e exclusão após sete dias com auditoria preservada. Nenhuma chamada real ao provedor é necessária para esses testes; uma evidência de entrega real exige autorização separada.

### Evidências em 2026-12-15

- `npm run build`: passou.
- `npm run test:integration -- --runTestsByPath tests/integration/organization-membership-invitations.integration-spec.ts`: passou, 1 suíte e 7 testes.
- As quatro suítes E2E focadas listadas acima: passaram, 4 suítes e 11 testes.
- `npm test`: passou, 45 suítes e 243 testes; 2 testes foram ignorados porque o envio real via Resend só roda com `RUN_RESEND_E2E=1`.
- `git diff --check`: passou.

Os cenários acima validam SC-001–SC-006 com dados sintéticos. O envio real de e-mail não foi executado; ele exige configuração e autorização próprias e não é coberto pela evidência dos testes com gateway substituído.

Após integrar `origin/main` em 2026-12-15, `npm run build` e `git diff --check` passaram. A primeira regressão atingiu o limite de cinco segundos na preparação da fixture de primeira designação. Com 15 segundos para esse hook, os oito testes da suíte passaram isoladamente e `npm test` passou com 45 suítes e 243 testes. As suítes de envio real ficaram fora dessa execução.

O critério **Pessoa que já atua em B** da #23 também é verificado em `tests/e2e/organizations/membership-invitations.e2e-spec.ts`. Após aceitar em A um convite com manutenção, a pessoa continua com o mesmo vínculo administrativo ativo e a permissão de consulta em B. A execução isolada passou nos cinco testes da suíte.
