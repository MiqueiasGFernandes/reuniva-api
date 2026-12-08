# Tasks: Encerrar a sessão no Reuniva

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md), [contrato](contracts/session-logout.md) e [quickstart.md](quickstart.md).

## Phase 1: Setup

- [ ] T001 Preparar Node conforme `.nvmrc`, dependências com `npm ci` e PostgreSQL de teste conforme `docs/desenvolvimento.md`.

## Phase 2: Foundational

- [ ] T002 Conferir a tabela de sessões e os caminhos de autenticação protegida em `src/module/identity/infrastructure/pg-identity-account.repository.ts` e `src/module/identity/infrastructure/registration-identity.provider.ts`, identificando todos os consumidores que devem consultar a sessão ativa.

## Phase 3: User Story 1 — Sair em um computador compartilhado (P1)

**Objetivo**: encerrar a sessão atual e impedir reutilização de sua credencial depois da confirmação.

**Teste independente da API**: autenticar uma conta sintética, acessar uma operação protegida disponível, encerrar a sessão e comprovar a recusa imediata e após novo login. **Aceite integrado da história**: completar T014–T018 nos clientes e recursos correspondentes, incluindo ficha, relação e abas.

### Testes primeiro

- [ ] T003 [P] [US1] Acrescentar testes E2E em `tests/e2e/identity/session.e2e-spec.ts` para saída, recusa em operação protegida, novo login, outra sessão independente, repetição, credencial desconhecida e cabeçalhos ausentes ou inválidos. Confirmar falha pelo motivo esperado antes de implementar.
- [ ] T004 [P] [US1] Acrescentar testes de integração em `tests/integration/identity/registration-identity.integration-spec.ts` para revogação persistida, preservação do instante em repetições e revogações concorrentes, com PostgreSQL real. Confirmar falha pelo motivo esperado.
- [ ] T005 [US1] Acrescentar testes E2E em `tests/e2e/identity/session.e2e-spec.ts` de falha de persistência e nova tentativa, e de concorrência controlada que permita terminar operação autenticada antes da confirmação e recuse autenticação posterior, inclusive de solicitação iniciada antes da saída. Executar após T003 e confirmar falha pelo motivo esperado antes da implementação.

### Implementação

- [ ] T006 [US1] Estender o port em `src/module/identity/application/ports/identity-account.repository.ts` para revogar a sessão identificada pela credencial.
- [ ] T007 [US1] Implementar em `src/module/identity/infrastructure/pg-identity-account.repository.ts` atualização atômica pela hash, mantendo `revoked_at` existente em reenvios e confirmando somente após persistência.
- [ ] T008 [US1] Criar contrato e caso de uso de encerramento em `src/module/identity/domain/use-cases/close-session.use-case.ts` e `src/module/identity/application/use-cases/close-session.use-case.ts`, usando o port existente e sem expor credenciais.
- [ ] T009 [US1] Implementar `DELETE /identity/sessions/current` em `src/module/identity/presentation/identity-session.controller.ts`, validando Bearer, retornando os resultados definidos em `specs/004-encerrar-sessao/contracts/session-logout.md` e propagando falhas sem confirmação falsa.
- [ ] T010 [US1] Registrar o caso de uso em `src/module/organizations/organizations.module.ts` e preservar a verificação da sessão ativa nos consumidores identificados em T002.
- [ ] T011 [US1] Executar os testes de concorrência de T005 em `tests/e2e/identity/session.e2e-spec.ts` e verificar permissões e isolamento entre organizações após a implementação.

## Phase 4: Polish & Cross-Cutting Concerns

- [ ] T012 Executar build e suítes aplicáveis conforme `specs/004-encerrar-sessao/quickstart.md`, corrigindo falhas e repetindo as verificações.
- [ ] T013 Registrar em `specs/004-encerrar-sessao/quickstart.md` os resultados e a pendência de validar ficha, relação, outras abas e mensagem de falha nos clientes correspondentes.

### Integração necessária para o aceite completo

- [ ] T014 [US1] Confirmar no repositório `https://github.com/MiqueiasGFernandes/reuniva-web` os arquivos responsáveis pela sessão e pelos recursos de ficha e relação e registrar em `specs/004-encerrar-sessao/quickstart.md` os caminhos e o responsável pela integração. Pontos iniciais: `src/features/auth/services/auth-http.ts`, `src/features/auth/actions/login-action.ts` e `cypress/e2e/login.cy.ts`.
- [ ] T015 [US1] No repositório `reuniva-web` confirmado em T014, escrever e executar primeiro testes que falhem pelo motivo esperado para saída, ficha e relação após saída, outra aba, falha de encerramento e nova tentativa, conforme `specs/004-encerrar-sessao/spec.md`.
- [ ] T016 [US1] Integrar a ação de saída em `reuniva-web/src/features/auth/`, usando `specs/004-encerrar-sessao/contracts/session-logout.md`, e exigir autenticação ao abrir ficha ou relação após a confirmação, inclusive em outra aba. Confirmar os arquivos e o responsável em T014 antes de implementar.
- [ ] T017 [US1] Implementar em `reuniva-web/src/features/auth/` a mensagem de falha de encerramento e a opção de nova tentativa conforme `specs/004-encerrar-sessao/spec.md`. Confirmar os arquivos e o responsável em T014 antes de implementar.
- [ ] T018 [US1] Validar no cliente e nos recursos de ficha e relação a jornada de `specs/004-encerrar-sessao/spec.md`, incluindo outra aba, falha de saída e nova tentativa. Registrar evidências em `specs/004-encerrar-sessao/quickstart.md` quando as dependências estiverem disponíveis.

## Dependencies & Execution Order

T001 → T002 → T003/T004 → T005 → T006 → T007 → T008 → T009 → T010 → T011 → T012 → T013. T014 confirma os arquivos e o responsável pelas dependências do cliente e dos recursos. T015 depende de T014 e precede T016 e T017, que também dependem do contrato da API. T018 depende de T016, T017 e dos recursos de ficha e relação. Os testes são escritos e executados em vermelho antes da implementação. T003 e T004 podem ser preparados em paralelo, pois alteram arquivos distintos. T005 compartilha o arquivo de T003 e depende de sua conclusão. Existe apenas a história US1.

## Parallel Example: User Story 1

T003 pode ser executada em paralelo com T004 após T002. Integre ambos os testes antes de iniciar a implementação.

## Implementation Strategy

A API é um incremento verificável. A história US1 somente estará completa após T014–T018, incluindo integração e testes nos clientes e recursos correspondentes, ainda indisponíveis neste repositório.
