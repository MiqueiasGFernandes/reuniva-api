# Tarefas — Recuperar acesso à conta

[Issue IAM-007 (#24)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/24) · [Especificação](spec.md) · [Plano](plan.md)

## Dependência local e integração futura

Para este trabalho local, a branch IAM-007 foi rebased sobre `feature/21-iam-006-create-account`, disponibilizando as migrations 008–010 e o adapter Resend sem alterar `main` nem publicar alterações. Antes de abrir o PR ou integrar esta feature, IAM-006 ainda precisa entrar em `main`; a migration IAM-007 usa o número 011.

## Fase 1 — Fundação

- [x] T001 Criar fixture PostgreSQL e HTTP com relógio e gateway controlados em `tests/setup/account-recovery.fixture.ts`, reutilizando `tests/setup/organization-e2e.ts` e as migrations de identidade.
- [x] T002 [P] Escrever primeiro os testes do token HMAC reproduzível, chave versionada, separação de domínio e saída sem segredo persistido em `tests/unit/identity/recovery-token.adapter.spec.ts`.
- [x] T003 [P] Escrever testes de integração para janela compartilhada, limites por operação, intenção de entrega com conta nula e claim por lease em `tests/integration/identity/account-recovery-storage.integration-spec.ts`.
- [x] T004 Criar a migration aditiva `database/migrations/011_create_identity_recovery_infrastructure.sql` com tabela de entrega e contadores de limite compartilhados, constraints e índices descritos em `specs/009-recuperar-acesso/data-model.md`.
- [x] T005 Implementar a porta e o adapter de token HMAC em `src/module/identity/application/ports/recovery-token.port.ts` e `src/module/identity/infrastructure/providers/recovery-token.adapter.ts`, validar chaves versionadas e registrar configuração em `.env.example`.
- [x] T006 Implementar a porta de recuperação e persistência PostgreSQL para intenções, tokens, leases e limites em `src/module/identity/application/ports/account-recovery.repository.ts` e `src/module/identity/infrastructure/pg-account-recovery.repository.ts`.

## Fase 2 — US1, solicitar recuperação (P1)

**Teste independente** — Solicitar para e-mails sintéticos ativos, encerrados e desconhecidos. Comparar status e corpo, verificar intenção durável, ausência de espera pelo provedor e envio somente para conta ativa.

- [x] T007 [P] Escrever E2Es de resposta uniforme, validação, solicitação apenas para conta ativa, intenção sem conta, substituição, concorrência e limite de cinco por 15 minutos em `tests/e2e/identity/account-recovery-request.e2e-spec.ts`. Recuperação da lease após interrupção está coberta pelo teste de persistência T003.
- [x] T008 Implementar DTO, caso de uso, controller e contrato dos endpoints de solicitação em `src/module/identity/presentation/dtos/request-account-recovery.dto.ts`, `src/module/identity/domain/use-cases/request-account-recovery.use-case.ts`, `src/module/identity/application/use-cases/request-account-recovery.use-case.ts` e `src/module/identity/presentation/account-recovery.controller.ts`.
- [x] T009 Implementar worker durável com lease, descarte de intenção sem conta, validação de conta ativa, token reproduzível, idempotência, retentativas limitadas e limpeza de estado terminal em `src/module/identity/infrastructure/account-recovery-delivery.runner.ts` e registrar providers e controller em `src/module/organizations/organizations.module.ts`.

## Fase 3 — US2, redefinir senha (P1)

**Teste independente** — Completar um link sintético válido e verificar a nova senha, a senha antiga, a validade no limite de 30 minutos, uso único, substituição e revogação de sessões.

- [x] T010 [P] Escrever E2Es de conclusão válida, link inválido, expirado, consumido ou substituído, limite de 30 conclusões por minuto e revogação de sessões em `tests/e2e/identity/account-recovery-completion.e2e-spec.ts`.
- [x] T011 [P] Escrever testes PostgreSQL para conclusão concorrente e atomicidade entre hash da senha, consumo do link e revogação das sessões em `tests/integration/identity/account-recovery-completion.integration-spec.ts`.
- [x] T012 Implementar DTO, caso de uso, erros e transação de conclusão em `src/module/identity/presentation/dtos/complete-account-recovery.dto.ts`, `src/module/identity/domain/use-cases/complete-account-recovery.use-case.ts`, `src/module/identity/application/use-cases/complete-account-recovery.use-case.ts`, `src/module/identity/domain/exceptions/invalid-account-recovery.error.ts` e `src/module/identity/infrastructure/pg-account-recovery.repository.ts`.

## Fase 4 — US3, preservar privacidade e consistência (P1)

**Teste independente** — Disputar login com senha antiga e redefinição, verificar que sessões antigas deixam de funcionar, respostas e logs não revelam a conta e vínculos organizacionais permanecem intactos.

- [x] T013 [P] Escrever testes de integração para login e redefinição concorrentes em `tests/integration/identity/account-recovery-session-race.integration-spec.ts`, incluindo ambas as ordens de bloqueio.
- [x] T014 Implementar revalidação do hash de senha sob bloqueio antes de inserir sessão em `src/module/identity/application/ports/identity-account.repository.ts`, `src/module/identity/application/use-cases/create-session.use-case.ts` e `src/module/identity/infrastructure/pg-identity-account.repository.ts`; alinhar a fixture em `tests/setup/roster-access.fixture.ts`.
- [x] T015 Escrever E2Es de ausência de dados sensíveis em resposta e logs, nenhuma alteração de vínculo/permissão e limites compartilhados entre instâncias para solicitações e conclusões em `tests/e2e/identity/account-recovery-privacy.e2e-spec.ts`.

## Fase 5 — Validação e entrega

- [x] T016 Adicionar teste opt-in de entrega Resend para recuperação, com token confirmado pela API local e sem exibir segredos em `tests/e2e/identity/account-recovery-delivery.e2e-spec.ts`.
- [x] T017 Executar as suítes direcionadas, `npm run build` e `npm test -- --testTimeout=120000`; registrar os resultados e passos reproduzíveis em `specs/009-recuperar-acesso/quickstart.md`.

- [x] T019 Antes de ajustar as retentativas ao FR-012, escrever testes de regressão para falha temporária dentro do prazo, expiração e substituição do link. Após o ajuste, executar as suítes direcionadas, o build e a suíte completa com o cenário T021 e registrar os resultados na quickstart.

- [x] T020 Confirmar o recebimento do e-mail de recuperação em uma caixa de teste autorizada antes da liberação (SC-007).

- [x] T021 Verificar em E2E o SC-001. Interromper a primeira instância com uma entrega pendente, iniciar outra usando o mesmo PostgreSQL e observar o envio pelo gateway simulado, com o mesmo link e a mesma chave de idempotência se a primeira tentativa chegou ao gateway. Executar na validação da T019.

## Dependências e paralelismo

`Integração IAM-006 → Fundação → US1 → US2 → US3 → Validação final`

- T002 e T003 podem avançar em paralelo após a pré-condição. T004 depende dos contratos desses testes. T005 pode ocorrer em paralelo com T004; T006 depende da migration e dos contracts da porta.
- US1 depende da fundação. T007 deve falhar antes de T008 e T009. O E2E de solicitação e a implementação do token podem ser desenvolvidos em paralelo depois da fundação, em arquivos distintos.
- US2 depende da tabela de tokens e da senha existente, mas seus testes usam fixtures sintéticas e podem ser preparados em paralelo com US1. A implementação deve seguir os testes T010 e T011.
- US3 depende da operação de conclusão de US2. T013 pode avançar junto com T010/T011 em seu arquivo separado. T014 segue T013.
- Envio real em T016 depende de remetente, credencial e caixa autorizados. A suíte comum usa gateway simulado.

## Estratégia de implementação

Começar pela US1 demonstrável com gateway simulado e PostgreSQL descartável. Completar US2 para redefinir senha e revogar sessões. Completar US3 para fechar as corridas, privacidade e invariância organizacional. Executar validação completa após atualizar a branch sobre a versão integrada do IAM-006. Não executar envio live sem autorização explícita para destinatário de teste.

## Phase 6: Convergence

- [x] T022 CRITICAL — Mover o cálculo do resumo do token de recuperação para a fronteira de persistência na emissão e na conclusão. Ajustar a porta e os testes para que o caso de uso coordene a conclusão sem calcular o resumo e que o banco continue armazenando somente o resumo, conforme FR-010 e Constituição XXIV (contradicts).
- [x] T023 CRITICAL — Permitir nova recuperação após expirar um link anterior ainda não consumido nem invalidado. Corrigir a substituição sob o bloqueio da conta para que a linha expirada não conflite com o índice único. Cobrir em E2E a emissão e conclusão do novo link, conforme FR-001/003/007 e SC-002 (contradicts).
- [x] T024 Preservar a classificação de rejeição definitiva no adaptador Resend quando ela ocorre após uma falha temporária na primeira chamada. Verificar que o worker encerra a entrega e invalida o link nesse cenário, conforme plano de entrega e FR-012 (partial).
- [x] T025 Completar o E2E de reinício com uma primeira tentativa já recebida pelo gateway simulado e uma entrega ainda pendente. Após reiniciar com a mesma fila, verificar o mesmo link e a mesma chave de idempotência, conforme SC-001 e T021 (partial).
