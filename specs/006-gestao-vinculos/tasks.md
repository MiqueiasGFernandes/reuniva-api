# Tarefas — ORG-003 Gestão de vínculos

Entradas [plano aprovado](plan.md), [especificação](spec.md), [modelo](data-model.md), [contrato](contracts/membership-persistence.md) e [validação](quickstart.md).

O bloco T001–T006 registra o marco histórico de entrega do esquema de vínculos. As tarefas abaixo completam as histórias de convite, aceite, saída e isolamento previstas para ORG-003.

## Fase 1 — Preparação

- [X] T001 Conferir Node de .nvmrc, dependências de package.json, banco descartável de docker-compose.yml, sequência em database/migrations/ e harness em tests/setup/organization-e2e.ts; registrar preparação em specs/006-gestao-vinculos/quickstart.md.

## Fase 2 — Base compartilhada, testes antes da migration

- [X] T002 Escrever tests/integration/organization-memberships.integration-spec.ts usando o PostgreSQL descartável e migrations reais. Confirmar falha pela ausência da tabela, cobrindo id UUID primário; organization_id UUID obrigatório referenciando organization_registrations.organization_id; account_id UUID obrigatório referenciando identity_accounts.id; is_administrator boolean obrigatório com padrão false; started_at timestamptz obrigatório; ended_at timestamptz opcional; término maior ou igual ao início; unicidade de vínculo ativo por igreja e conta; referências inválidas e preservação dos registros referenciados.
- [X] T003 Criar database/migrations/003_create_organization_memberships.sql com os campos e restrições de T002, índice único parcial para ended_at nulo e referências que impeçam exclusão de registros referenciados. Aplicar sobre 001 e 002, preservando os dados existentes e criando a tabela vazia.
- [X] T004 Completar e executar tests/integration/organization-memberships.integration-spec.ts para conferir a mesma conta em igrejas diferentes, encerramento seguido de novo episódio com outro id, preservação do histórico e recusa de vínculos ativos duplicados em operações concorrentes.

## Fase 3 — Validação e entrega para T005

- [X] T005 Executar build e testes aplicáveis conforme specs/006-gestao-vinculos/quickstart.md, corrigir regressões deste marco e registrar resultados. Identificar separadamente as falhas já existentes das rotas do rol.
- [X] T006 Atualizar specs/005-acesso-rol-igreja/quickstart.md com a disponibilidade do esquema e referência ao contrato em specs/006-gestao-vinculos/contracts/membership-persistence.md; manter T005 da funcionalidade 005 pendente até sua própria migration de permissões e auditoria ser implementada.

## Dependências e execução

T001 → T002 (falha esperada) → T003 → T004 → T005 → T006. T002 e T004 compartilham o mesmo arquivo e são sequenciais. O tamanho deste recorte favorece execução sequencial, sem tarefas paralelas.

## Critérios independentes das histórias

US1 recebe a base persistente para ativar vínculos futuramente. US2 recebe episódios distintos para preservar o histórico no retorno. US3 recebe escopo obrigatório por igreja e conta. Este marco é aceito pelos testes de integridade, enquanto os ensaios HTTP das histórias dependem das entregas posteriores.

## Estratégia incremental

Entregar migration e testes primeiro. Disponibilizar o contrato para retomar T005 de permissões e auditoria. A conclusão deste marco não representa aceite da jornada completa da ORG-003.


## Fase 1 — Preparação da evolução

- [X] T007 Revisar em `specs/006-gestao-vinculos/contracts/convite-organizacional.md` o contrato das seis operações, a janela de retomada do provedor e a disponibilidade da integração IAM-006. Registrar as verificações em `specs/006-gestao-vinculos/research.md`. (FR-001–FR-007, FR-014–FR-017)

- [X] T021 Registrar em `specs/006-gestao-vinculos/adr-001-gestao-de-convites.md` o contexto, as alternativas e consequências da integração com IAM-006, da retomada do envio e da transação de aceite. Incorporar as verificações de T007 antes das mudanças correspondentes. (FR-003–FR-005, FR-014)

## Fase 2 — Base compartilhada

- [X] T014 Criar `tests/setup/organization-membership.fixture.ts` para subir a API com PostgreSQL descartável, relógio controlado, dois escopos de igreja, sessões reais e gateway de e-mail substituível. Aplicar 001–010 em ordem, cobrindo vínculos, permissões, auditoria e IAM-006. Em T016, acrescentar ao setup a nova migration após as dependências existentes, incluindo 011–012 na sequência. Os testes de comportamento partem da fixture completa e devem falhar pela ausência da regra correspondente. (SC-001–SC-006)

## Fase 3 — US1 (P1) Convidar e aceitar

**Teste independente** — Emitir para pessoas com e sem conta, concluir IAM-006 quando necessário e aceitar com sessão e link correspondentes. Conferir as permissões efetivas e que o aceite repetido após revogação não restaura acesso.

- [X] T012 [P] [US1] Escrever em `tests/e2e/organizations/membership-invitations.e2e-spec.ts` os testes dos contratos HTTP de emissão, status, início de conta, aceite e cancelamento. Cobrir identidade correta, privacidade, vínculo ativo, permissões independentes, expiração, cancelamento e retenção. (FR-001–FR-007, FR-014–FR-017, SC-001–SC-002, SC-006)
- [X] T015 [P] [US1] Escrever em `tests/integration/organization-membership-invitations.integration-spec.ts` testes de rollback, auditoria, aceite concorrente, cancelamento concorrente, perda de autoridade, substituição após aceite do provedor, retomada da mesma troca após reinício e exclusão com auditoria preservada. (FR-004–FR-007, FR-010, FR-014–FR-017)
- [X] T016 [US1] Criar `database/migrations/013_create_organization_membership_invitations.sql`, conferindo a sequência vigente. Persistir “e-mail normalizado”, “permissões independentes `read` e `maintenance`”, “resumo único do segredo” e “vencimento de sete dias”. Identificar o episódio aceito, registrar cancelamento e manter “retenção de sete dias e auditoria separada”. Manter as restrições da migration 003 e permitir emissão para destinatário sem conta. Atualizar `tests/setup/organization-membership.fixture.ts` conforme T014 e validar a migração em banco descartável. (FR-002, FR-004, FR-007, FR-010, FR-014–FR-017)
- [X] T017 [US1] Definir a porta em `src/module/organizations/application/ports/membership-invitations.port.ts` e implementar `src/module/organizations/infrastructure/pg-membership-invitations.repository.ts`. Serializar aceite, cancelamento e substituição com a ordem de bloqueios do plano. Persistir vínculo, concessões e auditoria na mesma transação e recusar a restauração de episódio revogado. (FR-004–FR-007, FR-010, FR-014–FR-016)
- [X] T018 [US1] Integrar o início de conta pela porta `src/module/organizations/application/ports/start-account-invitation.port.ts` e pelo adapter `src/module/organizations/infrastructure/issue-account-invitation.adapter.ts`, delegando a IAM-006. Derivar o endereço do convite vigente, preservar credenciais e resposta uniforme. (FR-001, FR-003)
- [X] T019 [US1] Implementar retomada e limpeza em `src/module/organizations/infrastructure/membership-invitation.runner.ts`. Preservar chave e mensagem nas retomadas autorizadas, proteger e remover o material de entrega, recusar efetivação tardia de tentativa superada e excluir dados ao fim da retenção. Preservar o prazo original do convite anterior até a troca. (FR-014–FR-017)
- [X] T008 [US1] Implementar as operações em `src/module/organizations/application/use-cases/manage-membership-invitations.use-case.ts` e `src/module/organizations/presentation/membership-invitation.controller.ts`. Registrar no `src/module/organizations/organizations.module.ts`. Aplicar validação, autorização por igreja, respostas e estados do contrato. Executar os cenários de convite de T010 antes de concluir T008. Rodar os cenários de US1 após observar a falha esperada de cada comportamento. (FR-001–FR-007, FR-011, FR-014–FR-017)

## Fase 4 — US2 (P1) Encerrar e restabelecer

**Teste independente** — Encerrar vínculo com sessão aberta e confirmar recusa imediata na igreja. Reingresso autorizado cria novo episódio sem permissões herdadas. Em disputa entre administradores, preservar ao menos um vínculo administrativo ativo.

- [X] T013 [US2] Escrever em `tests/e2e/organizations/organization-membership-revocation.e2e-spec.ts` os testes da rota de saída e do reingresso. Cobrir recusa do último administrador, corrida com revogação administrativa e operação protegida após encerramento. (FR-008–FR-009, FR-012–FR-013, SC-003–SC-004)
- [X] T009 [US2] Implementar `src/module/organizations/application/use-cases/leave-organization-membership.use-case.ts` com a transação de encerramento existente. Adaptar `src/module/organizations/infrastructure/pg-roster-access.repository.ts` e registrar saída estática antes da rota parametrizada em `src/module/organizations/presentation/organization-membership.controller.ts`. Preservar o contrato IAM-005, histórico e bloqueio do último administrador. Aplicar autorização por igreja e executar os cenários de encerramento de T010 antes de concluir T009. (FR-008–FR-013)

## Fase 5 — US3 (P1) Preservar isolamento

**Teste independente** — Usar uma conta administrativa de A e outra igreja B. Recusar ações sobre B sem divulgar recursos ou alterar vínculos, concessões e auditoria.

- [X] T010 [P] [US3] Escrever em `tests/e2e/organizations/membership-isolation.e2e-spec.ts` os testes de ações cruzadas de emissão, consulta de status, cancelamento, aceite incompatível e encerramento. Conferir resposta uniforme, auditoria da igreja autorizada e preservação dos dados de B. (FR-010–FR-011, SC-005)
- [X] T020 [US3] Executar a regressão integrada de `tests/e2e/organizations/membership-isolation.e2e-spec.ts` após T008 e T009. Conferir respostas, auditoria, logs e ausência de alterações na igreja fora do escopo. (FR-010–FR-011, SC-005)

## Fase 6 — Validação

- [X] T011 Executar build, integração e E2E conforme `specs/006-gestao-vinculos/quickstart.md`. Registrar evidências ligadas aos requisitos, incluindo a entrega real quando houver caixa autorizada. (SC-001–SC-006)

## Dependências e execução

Os IDs anteriores permanecem estáveis. Executar T007 → T021 → T014. Após a fixture, T010, T012 e T015 podem ser preparados em paralelo, em arquivos distintos. Observar as falhas esperadas dos testes aplicáveis antes de cada mudança de comportamento. Na US1, executar T016 → T017 → T018 → T019 → T008. A validação de reingresso de US2 depende de US1. T013 precede T009. T020 consolida a verificação de isolamento com as duas jornadas disponíveis. T011 encerra a validação.

## Estratégia incremental

Validar primeiro US1 com os cenários de autorização e isolamento aplicáveis de US3. Depois entregar saída com proteção do último administrador e confirmar a regressão integrada. O primeiro incremento cobre convite e aceite. O aceite integral da ORG-003 inclui US2 e US3.
