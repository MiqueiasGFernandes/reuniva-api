# Tarefas — Acesso ao rol da igreja

**Entradas**: [especificação](spec.md), [plano](plan.md), [modelo](data-model.md), [contrato](contracts/access.md), [pesquisa](research.md) e [validação](quickstart.md).

**Issue/Tasklog**: Issues relacionadas e seus limites estão mapeados no [plano](plan.md). Este arquivo detalha tarefas técnicas subordinadas; confira e sincronize os estados com as Issues antes de retomar ou concluir trabalho.

A Constituição exige TDD e cenários E2E para regras de negócio. Escreva cada teste antes da implementação correspondente e confirme que falha pelo motivo esperado.

## Fase 1 — Preparação

- [X] T001 Preparar Node, dependências e PostgreSQL descartável conforme `specs/005-acesso-rol-igreja/quickstart.md` e registrar indisponibilidades antes de iniciar.
- [X] T002 Conferir em `src/module/organizations/infrastructure/providers/registration-integration.providers.ts` e `database/migrations/` a disponibilidade real de primeira designação, vínculos, permissões de consulta e fichas; registrar quais dependências impedem o aceite integrado em `specs/005-acesso-rol-igreja/quickstart.md`.

## Fase 2 — Base compartilhada

Ordem de execução (IDs estáveis): após T003, T004 e T007, antecipar os cenários de T008 e T009 que usam as dependências disponíveis. Para cada comportamento, observar a falha correspondente antes de implementar T005, T006 ou o caso de uso que a corrige. Os cenários integrados de T008, T009 e T019 aguardam fichas e o fluxo real de encerramento; quando disponíveis, escrever os testes antes das integrações de T016, T018 e T020. Uma falha de ambiente não comprova a regra.

- [X] T003 Criar fixtures sintéticas em `tests/setup/roster-access.fixture.ts` para contas, sessões, duas igrejas, vínculos, autoridade administrativa e consulta independente, usando as integrações reais disponíveis; limitar substitutos ao ambiente de testes.
- [X] T004 Definir em `src/module/organizations/application/ports/roster-access.port.ts` as operações transacionais de vínculo, autoridade, permissões e auditoria, com verificação atual para leitura e escrita e negação quando dependências estiverem indisponíveis.
- [X] T005 Após a entrega do esquema real de vínculos, criar a próxima migration versionada em `database/migrations/` para permissões e auditoria, referenciando o vínculo vigente: “Há no máximo uma concessão ativa por igreja, conta e capacidade”; capacidades independentes de consulta e manutenção; auditoria com igreja, autora, pessoa afetada, ação, capacidade e instante UTC, sem campos das fichas.
- [X] T006 Implementar em `src/module/organizations/infrastructure/pg-roster-access.repository.ts` consultas por organização e conta, transação e bloqueios compatíveis com `src/module/organizations/infrastructure/pg-transaction.ts`, coordenando permissão e vínculo para impedir uso após retirada ou término confirmados.
- [X] T007 Definir em `src/module/organizations/domain/use-cases/roster-access.commands.ts` e `src/module/organizations/domain/exceptions/roster-access.error.ts` contratos tipados e erros uniformes que preservem sigilo entre igrejas, conforme `specs/005-acesso-rol-igreja/contracts/access.md`.

## Fase 3 — US1 Autorizar e retirar manutenção (P1)

**Objetivo**: conceder e retirar manutenção, registrando auditoria quando possível e sinalizando falhas.

**Teste independente**: com vínculos e autoridade preparados, conceder e retirar manutenção por HTTP, conferir auditoria e repetição idempotente. Para aceitar SC-001, executar o cenário positivo de T008 após integrar T016 e conferir os dois resultados persistidos.

- [ ] T008 [US1] Escrever em `tests/e2e/roster-access-grant.e2e-spec.ts` cenários HTTP para concessão e retirada por administradora, sessão inválida, destinatária sem vínculo e auditoria com igreja, autora, destinatária, ação e momento. Com as operações reais do rol disponíveis, conceder manutenção por HTTP, cadastrar uma ficha e corrigir uma ficha criada por outra pessoa em A. Reler ambas e conferir os valores persistidos. Antes de implementar a consulta de auditoria, verificar por HTTP que a administradora lê concessões e retiradas de A, inclusive na página seguinte, sem dados de B ou conteúdo das fichas. Verificar recusa para sessão inválida, administrador somente de B e pessoas apenas com consulta ou manutenção do rol.
- [ ] T009 [US1] Escrever em `tests/integration/roster-access-transaction.integration-spec.ts` cenários de repetição sem novo evento e concorrência entre concessão, retirada e término de vínculo; a falha de auditoria é coberta por T028.
- [X] T010 [US1] Implementar regras de concessão e retirada em `src/module/organizations/domain/entities/roster-access.entity.ts`, preservando consulta independente quando manutenção é retirada e exigindo nova concessão após término e retorno do vínculo.
- [X] T011 [US1] Implementar casos de uso e interfaces em `src/module/organizations/application/use-cases/grant-roster-maintenance.use-case.ts`, `src/module/organizations/application/use-cases/revoke-roster-maintenance.use-case.ts` e `src/module/organizations/domain/use-cases/roster-maintenance.use-case.ts`, validando conta, vínculos e autoridade, e gravando mudança e auditoria atomicamente na implementação anterior; T029 adapta a regra de falha.
- [X] T028 [US1] Antes de T029, atualizar os testes de `tests/integration/roster-access-transaction.integration-spec.ts` e `tests/e2e/roster-access-grant.e2e-spec.ts` para concessão e retirada: injetar falha recuperável no registro, verificar alteração persistida, resposta de sucesso, aviso após commit sem dados pessoais de fichas e ausência de nova tentativa; verificar também que falhas da transação principal não retornam sucesso. Os testes existentes cobrem a falha esperada, persistência, aviso e ausência de nova tentativa; o teste registra que o aviso é emitido durante o processamento e a resposta de sucesso só ocorre depois, para concessão e retirada.
- [X] T029 [US1] Após os testes iniciais de T028, adaptar `src/module/organizations/application/use-cases/grant-roster-maintenance.use-case.ts`, `src/module/organizations/application/use-cases/revoke-roster-maintenance.use-case.ts`, `src/module/organizations/application/ports/roster-access.port.ts` e `src/module/organizations/infrastructure/pg-roster-access.repository.ts` para isolar cada tentativa de auditoria com savepoint, recuperar falhas recuperáveis e emitir aviso após commit sem nova tentativa, preservando bloqueios, idempotência e falhas da transação principal conforme o plano.

- [X] T012 [US1] Implementar PUT e DELETE em `src/module/organizations/presentation/roster-access.controller.ts`, com sessão Bearer, UUIDs validados, corpo vazio, respostas `204` idempotentes e erros do contrato.
- [X] T013 [US1] Registrar controller, casos de uso e adapters reais em `src/module/organizations/organizations.module.ts`, reutilizando autenticação de `src/module/identity/infrastructure/registration-identity.provider.ts` sem atribuir autoridade à sessão.

- [X] T023 [US1] Acrescentar em `tests/e2e/roster-access-grant.e2e-spec.ts` testes que recusam concessão e retirada da própria manutenção por administrador, sem alteração de permissão ou auditoria, com resposta 404 uniforme; confirmar falha antes de T024.
- [X] T024 [US1] Após T023, rejeitar alvo igual ao ator em `src/module/organizations/application/use-cases/access-roster-administration.use-case.ts`, preservando as demais verificações e o contrato de `specs/005-acesso-rol-igreja/contracts/access.md`.
- [ ] T025 [US1] Acrescentar em `tests/integration/roster-access-transaction.integration-spec.ts` e `tests/e2e/roster-access-grant.e2e-spec.ts` testes para eventos `membership_end`, autor nulo, histórico paginado, isolamento e preservação dos eventos anteriores; simular falha recuperável de auditoria e verificar encerramento efetivo, aviso após commit e ausência de nova tentativa; testar também falha da transação principal; confirmar falha esperada antes da integração de T020; a parte de esquema já precedeu T026. Os testes do término real aguardam o fluxo da funcionalidade 006.
- [X] T026 [US1] Após os testes de esquema de T025, criar `database/migrations/006_roster_membership_end_audit.sql`, posterior a `database/migrations/005_create_first_administrators.sql`, preservando dados: ação `grant`, `revoke` ou `membership_end`; autor obrigatório em concessões e retiradas e nulo no encerramento automático; capacidade `read` ou `maintenance`, igreja, pessoa afetada e instante obrigatórios.
- [ ] T027 [US1] Após T026, adaptar `src/module/organizations/application/ports/roster-access.port.ts`, `src/module/organizations/infrastructure/pg-roster-access.repository.ts` e `src/module/organizations/presentation/roster-access.controller.ts` para persistir e retornar eventos `membership_end` com autor nulo, mantendo compatibilidade dos eventos existentes conforme `specs/005-acesso-rol-igreja/contracts/openapi.yaml`.

Integrar também em T011–T013 o caso de uso de consulta administrativa, a leitura paginada por igreja no repositório e o GET descrito em `contracts/access.md`. Validar sessão e vínculo administrativo em cada página.

## Fase 4 — US2 Preservar acesso de consulta (P1)

**Objetivo**: permitir leitura conforme permissão e impedir escrita ou concessão por quem só consulta.

**Teste independente**: preparar pessoa com consulta isolada, verificar leitura autorizada e recusa de cadastro, correção, concessão a si e a terceiros; verificar consulta após retirada da manutenção com e sem permissão própria.

- [ ] T014 [P] [US2] Escrever em `tests/e2e/roster-access-read-only.e2e-spec.ts` os cenários de consulta, quatro tentativas indevidas, retirada de manutenção com e sem consulta própria e retorno após término de vínculo.
- [X] T015 [US2] Implementar a decisão compartilhada de leitura e escrita em `src/module/organizations/application/use-cases/authorize-roster-access.use-case.ts` e seu contrato em `src/module/organizations/domain/use-cases/authorize-roster-access.use-case.ts`, consultando permissões e vínculo vigentes em cada operação.
- [ ] T016 [US2] Integrar a decisão de T015 às operações reais de consulta, cadastro e correção do rol quando disponíveis em `src/module/organizations/`; manter a validação integrada pendente em `specs/005-acesso-rol-igreja/quickstart.md` até existirem essas operações e a concessão de consulta.

## Fase 5 — US3 Restringir acesso à igreja autorizada (P1)

**Objetivo**: impedir acesso cruzado e divulgação da existência de fichas.

**Teste independente**: com acesso apenas à igreja A, tentar listar, buscar, abrir, cadastrar e corrigir em B e verificar ausência de dados, contagens, indicação de existência ou alteração.

- [ ] T017 [P] [US3] Escrever em `tests/e2e/roster-access-isolation.e2e-spec.ts` os cenários A/B de leitura, escrita, concessão em outra igreja e resposta indistinguível para ficha inexistente ou inacessível.
- [ ] T018 [US3] Aplicar escopo da igreja e decisões de T015 aos adapters e operações reais do rol em `src/module/organizations/`, incluindo listagem e busca, preservando a resposta uniforme prevista em `specs/005-acesso-rol-igreja/contracts/access.md`.
- [ ] T019 [US3] Escrever e executar em `tests/integration/roster-access-isolation.integration-spec.ts` as corridas entre escrita, retirada e fim de vínculo, confirmando que uma operação iniciada após a confirmação da retirada é recusada e não altera a ficha na própria igreja onde a permissão foi retirada. No fluxo real de encerramento do vínculo, confirmar que leitura e escrita continuam bloqueadas após o retorno até nova concessão.

- [ ] T020 [US3] Integrar o adapter de `src/module/organizations/infrastructure/pg-roster-access.repository.ts` à transação real de encerramento do vínculo quando disponível. Encerrar consulta e manutenção atomicamente com o vínculo e tentar gravar um evento `membership_end` por capacidade ativa, com autor nulo, igreja, pessoa afetada e instante, isolando cada tentativa por savepoint; falha recuperável de auditoria gera aviso após commit, sem nova tentativa e sem impedir o encerramento. Validar com T014, T019 e T025 após T027.

## Fase 6 — Finalização

- [ ] T021 Executar build e suítes previstas em `specs/005-acesso-rol-igreja/quickstart.md`, incluindo os cenários reais de fichas e auditoria; registrar resultados e bloqueios concretos nesse arquivo.
- [ ] T022 Revisar o contrato de `specs/005-acesso-rol-igreja/contracts/access.md` contra as respostas e a documentação OpenAPI produzidas na implementação; corrigir divergências antes do aceite.

## Dependências e ordem

Preparação → base compartilhada → US1 → integração de US2 e US3 → validação final. Os testes de autorização compartilhada devem preceder a lógica correspondente de T015; a cobertura existente está em `tests/integration/roster-access-authorization.integration-spec.ts`. T014 e T017 devem preceder as integrações reais de T016 e T018, e T019 deve preceder T020, após a entrega das dependências externas. US2 e US3 usam a decisão comum de T015 e podem ter seus testes preparados em paralelo, mas integração real requer as operações do rol e seus contratos. A primeira designação já está implementada; gestão de vínculos é pré-requisito externo para produção; a concessão independente de consulta e as fichas são pré-requisitos do aceite integrado. Fixtures de teste não substituem essas dependências. T023 precedeu T024; os testes iniciais de T028 precederam T029, e sua verificação restante ocorre agora; os testes de esquema de T025 precederam T026; os testes restantes de T025 e T027 precedem T020. O encerramento do vínculo deve integrar o encerramento das permissões no fluxo real e manter histórico verificável. Os IDs originais são preservados por rastreabilidade; a ordem de execução é a indicada aqui.

## Oportunidades de execução paralela

- US1: T008, T009, T025 e T028 compartilham arquivos de teste e devem ser coordenados; T028 sucedeu T029 para verificar a ordem aviso e confirmação.
- US2: T014 pode ser preparado independentemente dos testes de US1, usando arquivo próprio.
- US3: T017 pode ser preparado independentemente dos testes de US1 e US2, usando arquivo próprio. T018 depende de T015 e das operações reais do rol.

## Estratégia incremental

Priorizar US1 como primeira entrega verificável da concessão e retirada, mas condicionar qualquer aceite completo de segurança e produção aos cenários de US2 e US3 e às dependências reais. Integrar consulta e isolamento em seguida e executar o ensaio completo da fase final.

## Resultado da retomada em 2026-12-11

T005 e T006 usam o vínculo real da migration 003. A migration 004 entrega permissões independentes e auditoria. T010 a T013 entregam concessão, retirada e consulta administrativa HTTP. T015 entrega autorização de leitura e escrita com execução da operação protegida na mesma transação. T022 possui contrato OpenAPI estático revisado com os cenários HTTP.

T008 possui cenários HTTP de concessão e auditoria aprovados, incluindo paginação e isolamento, mas permanece pendente pelo ensaio com fichas reais. T009 possui testes de idempotência concorrente, rollback por falha de auditoria e retorno com novo vínculo, mas ainda depende do fluxo real de encerramento para sua corrida integrada. T014, T016 a T020 e o aceite completo de T021 dependem das operações de fichas, da concessão de consulta e do encerramento real de vínculos.

## Estado após revisão do plano em 2026-12-14

A primeira designação real foi entregue na funcionalidade 002. T023, T024 e T026 estão concluídas; T025 e T027 permanecem pendentes da cobertura e integração de encerramento real. T029 concluiu a adaptação de concessão e retirada; T028 verificou a ordem entre aviso e resposta de sucesso. T022 foi reaberta para revisar o contrato alterado; o aceite integrado continua bloqueado pelas dependências mencionadas acima.

## Dependências fora do plano de implementação da 005

A conferência do backlog em 2026-12-14 confirmou que a funcionalidade 006 foi aprovada e entregue somente como esquema. Convites e encerramento real pertencem à evolução posterior da ORG-003 descrita em `specs/006-gestao-vinculos/spec.md`; seu plano e tarefas atuais não incluem esses fluxos. A validação completa da primeira designação permanece em `specs/002-designate-first-admin/tasks.md` T017. Essas tarefas não fazem parte do plano de implementação da 005 enquanto seus escopos responsáveis não forem retomados.

Não foi localizada no backlog uma especificação aprovada para as operações reais de consulta, cadastro e correção das fichas, nem para a concessão independente de consulta. Esses itens continuam como dependências descobertas, fora da lista de implementação da 005. Antes de propor sua alocação ou ampliar o escopo, consultar o backlog novamente e definir a especificação responsável.

T022 está concluída: `contracts/access.md` e `contracts/openapi.yaml` descrevem os endpoints existentes e o evento `membership_end` com autor nulo; a migration 006 aplica as restrições correspondentes. A migration 006 sucede a 005 de primeira designação, conforme a sequência real.
