# Tarefas: Designar o primeiro administrador da igreja

**Input**: Artefatos de `specs/002-designate-first-admin/`

**Pré-requisitos**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`

**Testes**: A especificação exige critérios de aceite verificáveis. As tarefas incluem cenários E2E e de integração para cobrir autorização, atomicidade e concorrência, conforme a Constituição.

## Phase 1: Setup

**Objetivo**: preparar apenas os pontos de integração da funcionalidade.

- [ ] T001 Confirmar a interface atual da conclusão da ORG-001 em `src/module/organizations/application/ports/registration-designation.port.ts` e mapear dependências de IAM e permissões para `specs/002-designate-first-admin/research.md`

## Phase 2: Fundacional

**Objetivo**: criar as garantias persistentes e de integração necessárias antes do fluxo.

- [ ] T002 Criar migration versionada com unicidade histórica de primeira designação por organização e registro de auditoria transacional em `database/migrations/`
- [ ] T003 Definir porta de persistência para histórico, concessão inicial e auditoria em `src/module/organizations/application/ports/`
- [ ] T004 Integrar providers reais de identidade, designação e permissões quando IAM #21 e concessões #3/#4 estiverem disponíveis em `src/module/organizations/infrastructure/providers/`

**Marco**: persistência e adapters disponíveis. T004 depende da entrega dos módulos IAM e de permissões.

## Phase 3: User Story 1 — Dar o primeiro acesso à secretaria (P1)

**Objetivo**: titular confirma a própria primeira administração, conclui cadastro e pode autorizar a secretaria na própria igreja.

**Teste independente**: titular consulta o pedido, confirma, recebe autoridade apenas na organização indicada e concede à secretaria permissão para manter o rol. Antes da confirmação, nenhuma concessão é possível.

- [ ] T005 [US1] Cobrir via E2E a confirmação explícita, o cadastro concluído e a concessão limitada à igreja em `tests/e2e/organizations/first-administrator.e2e-spec.ts`
- [ ] T006 [US1] Implementar DTO e validação do corpo de confirmação em `src/module/organizations/application/dtos/first-administrator-confirmation.dto.ts`
- [ ] T007 [US1] Implementar caso de uso para confirmar a própria administração reutilizando a transação e titularidade da ORG-001 em `src/module/organizations/application/use-cases/designate-first-administrator.use-case.ts`
- [ ] T008 [US1] Expor confirmação explícita autenticada no fluxo de conclusão existente, sem aceitar identidade do destinatário no corpo, em `src/module/organizations/presentation/organization-registration.controller.ts`
- [ ] T009 [US1] Atualizar contrato OpenAPI para confirmação, erros e respostas em `specs/002-designate-first-admin/contracts/designation.md`

## Phase 4: User Story 2 — Preservar a autoridade da igreja (P1)

**Objetivo**: negar tentativas alheias, permitir reenvio seguro e impedir segunda primeira designação após revogação.

**Teste independente**: tentativas de outra conta retornam resposta sem revelar a igreja. Repetição não duplica efeitos. Corridas, expiração e revogação preservam no máximo um histórico e não concedem autoridade indevida.

- [ ] T010 [US2] Cobrir tentativas entre contas e igrejas, sigilo da resposta, repetição e revogação via E2E em `tests/e2e/organizations/first-administrator-security.e2e-spec.ts`
- [ ] T011 [US2] Cobrir unicidade, transação, rollback por expiração e disputa concorrente em PostgreSQL em `tests/integration/organizations/first-administrator.integration-spec.ts`
- [ ] T012 [US2] Implementar resposta idempotente para repetição autenticada do titular usando histórico, sem recriar vínculo nem auditoria em `src/module/organizations/application/use-cases/complete-organization-registration.use-case.ts`
- [ ] T013 [US2] Implementar mapeamento uniforme de pedido inexistente ou de outra conta para o contrato de erro em `src/module/organizations/presentation/organization-registration.controller.ts`
- [ ] T014 [US2] Garantir que revogação futura preserve histórico único de designação no adapter de persistência em `src/module/organizations/infrastructure/`

## Phase 5: Polish

**Objetivo**: finalizar documentação e validar a jornada quando dependências reais estiverem disponíveis.

- [ ] T015 Atualizar guia de validação com comandos e resultados observáveis em `specs/002-designate-first-admin/quickstart.md`
- [ ] T016 Executar build e suítes E2E, integração e unitária da ORG-002 conforme `specs/002-designate-first-admin/quickstart.md`
- [ ] T017 Validar ensaio completo com adapters reais de IAM, permissões e rol e registrar limitações em `specs/002-designate-first-admin/quickstart.md`

## Dependências e ordem

- T002 e T003 precedem a integração real T004.
- T005 precede implementação da jornada T006–T009.
- T010–T014 cobrem segurança, idempotência e concorrência após a fundação e a jornada básica.
- T016–T017 são finais. T017 depende da disponibilidade de IAM, permissões e rol.
- MVP: User Story 1, após a fundação. A entrega funcional exige adapters reais para identidade e concessões.

## Oportunidades paralelas

- T002 e T003 podem avançar em paralelo se os contratos de persistência forem alinhados antes da integração.
- T005 pode ser elaborado junto com T006, em arquivos diferentes.
- T010 e T011 podem ser desenvolvidos em paralelo, em suítes e arquivos distintos.
- Histórias 1 e 2 compartilham a mesma operação transacional e devem integrar antes de considerar entrega independente.

## Estratégia de implementação

Entregar primeiro a confirmação do titular e verificar a jornada mínima da secretaria. Em seguida cobrir isolamento, repetição, concorrência, expiração e revogação. Finalizar com o ensaio de integração usando os adapters reais.
