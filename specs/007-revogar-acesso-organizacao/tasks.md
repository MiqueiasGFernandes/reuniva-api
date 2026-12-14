# Revogar acesso à igreja

[Issue #5](https://github.com/MiqueiasGFernandes/reuniva-api/issues/5) · [Spec](spec.md) · [Plano aprovado](plan.md)

## 1. Preparação

- [x] T001 Conferir .nvmrc, docker-compose.yml e tests/setup/roster-access.fixture.ts com duas igrejas sintéticas.

## 2. Base compartilhada

- [x] T002 Cobrir combinações de autor e capacidade em tests/integration/roster-access-transaction.integration-spec.ts.
- [x] T003 Criar database/migrations/007_organization_membership_revocation_audit.sql preservando eventos. Exigir autor e capacidade nula em membership_revoked, autor nulo e capacidade em membership_end, ambos preenchidos em grant/revoke.
- [x] T004 Adaptar src/module/organizations/domain/use-cases/roster-access.commands.ts e tests/setup/roster-access.fixture.ts ao novo evento.

## 3. US1 — Encerrar acesso (P1, critérios 1 e 2 e auditoria do 3)

Provar que a mesma sessão perde acesso em A e continua autorizada em B.

- [x] T005 [P] [US1] Cobrir DELETE, repetição, histórico e isolamento em tests/e2e/organizations/organization-membership-revocation.e2e-spec.ts.
- [x] T006 [P] [US1] Cobrir retorno sem concessões, falha isolada de auditoria, aviso após commit e rollback principal em tests/e2e/organizations/organization-membership-revocation.e2e-spec.ts.
- [x] T007 [US1] Ampliar src/module/organizations/application/ports/roster-access.port.ts e src/module/organizations/infrastructure/pg-roster-access.repository.ts para bloquear igreja e encerrar apenas o episódio ativo selecionado.
- [x] T008 [US1] Criar src/module/organizations/domain/use-cases/organization-membership-revocation.use-case.ts e src/module/organizations/application/use-cases/revoke-organization-membership.use-case.ts com autorização, remoção atômica e auditoria individual por capacidade mais evento manual.
- [x] T009 [US1] Integrar src/module/organizations/presentation/organization-membership.controller.ts em src/module/organizations/organizations.module.ts conforme contracts/membership-revocation.md.

## 4. US2 — Recusar acesso indevido (P1, critério 3)

Verificar recusas sem alteração nem divulgação de vínculos.

- [x] T010 [US2] Cobrir sessão inválida, leitor, mantenedor, administração em B e alvo inacessível em tests/e2e/organizations/organization-membership-revocation.e2e-spec.ts.
- [x] T011 [US2] Aplicar identidade vigente e recusa uniforme em src/module/organizations/application/use-cases/revoke-organization-membership.use-case.ts.

## 5. US3 — Proteger administração (P1, SC-004)

Preservar pelo menos um administrador em revogações recíprocas.

- [x] T012 [US3] Cobrir autorrevogação e concorrência em tests/e2e/organizations/organization-membership-revocation.e2e-spec.ts.
- [x] T013 [US3] Garantir administrador distinto sob bloqueio ordenado em src/module/organizations/application/use-cases/revoke-organization-membership.use-case.ts.

## 6. Finalização

- [x] T014 Atualizar specs/005-acesso-rol-igreja/contracts/openapi.yaml e contracts/membership-revocation.md com erros e auditoria.
- [x] T015 Registrar build, suítes e limitações em specs/007-revogar-acesso-organizacao/quickstart.md.

## Dependências e estratégia

T001 → T002 → T003 → T004. Preparar T005, T010 e T012 em sequência no mesmo arquivo, em paralelo com T006. Confirmar falhas antes de T007–T009. Integrar T011 e T013 com T008 antes de expor T009. O mínimo publicável reúne as três histórias. Finalizar com T014 e T015.
