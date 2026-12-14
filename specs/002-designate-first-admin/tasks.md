# Tarefas — Primeira administração da igreja

**Entradas**: [spec](spec.md), [plano](plan.md), [pesquisa](research.md), [modelo](data-model.md), [contrato](contracts/designation.md) e [validação](quickstart.md).

Spec e plano revisado aprovados em 2026-12-14. IDs T001–T017 preservados;
T018–T020 acrescentam a cobertura persistente e a consulta administrativa.
A ordem é definida pelas dependências,
não pelo número do ID. Testes devem falhar pelo motivo esperado antes do código.

## Fase 1 — Preparação

- [X] T001 Conferir Node, dependências, PostgreSQL descartável, sequência de migrations, porta de designação e identidade real em `src/module/organizations/application/ports/registration-designation.port.ts` e `src/module/organizations/organizations.module.ts`; registrar preparação e bloqueios em `specs/002-designate-first-admin/quickstart.md` (FR-001–FR-006).

## Fase 2 — Base compartilhada

**Objetivo**: persistência e adapter reais, preservando conta → pedido → vínculo.

- [X] T018 Escrever `tests/integration/organizations/first-administrator-persistence.integration-spec.ts` com migrations reais para unicidade por organização, FKs de igreja/contas/vínculo, igualdade entre autora e destinatária, instante obrigatório, ação única e restrição de exclusão; confirmar falha pela ausência do esquema antes de T002 (FR-002, FR-004, FR-006).
- [X] T003 Definir contratos tipados para criação e consulta do histórico em `src/module/organizations/domain/repositories/first-administrator.repository.ts` e adaptar `src/module/organizations/application/ports/registration-designation.port.ts` conforme necessário, com transação existente, resultado histórico compatível e ausência explícita (FR-002, FR-004, FR-006).
- [X] T002 Criar `database/migrations/005_create_first_administrators.sql`, conferindo antes a próxima versão livre, com `organization_first_administrators`: organização como chave primária e FK; contas e episódio como FKs; autora igual à destinatária; ação única `first-administrator-designated`; `occurred_at` timestamptz obrigatório; referências com restrição de exclusão e nenhum preenchimento histórico presumido; fazer T018 passar (FR-002, FR-004, FR-006).
- [X] T004 Implementar `src/module/organizations/infrastructure/pg-first-administrator.repository.ts` e provider real em `src/module/organizations/infrastructure/providers/first-administrator.provider.ts`, criando vínculo administrativo e histórico na transação recebida; usar ports existentes de IDs/relógio, rejeitar vínculo incompatível sem promoção implícita e preservar savepoint; substituir provider indisponível em `src/module/organizations/organizations.module.ts`, preservando identidade real e adaptando `tests/setup/organization-e2e.ts` para a migration quando necessário (FR-001–FR-004, FR-006).

**TDD da base**: após T001/T003, antecipar os cenários de T005, T010 e T011
que exercitam T004. Os testes HTTP podem falhar pela rota ausente; os testes
transacionais precisam demonstrar também a falha da garantia específica do adapter.
Uma falha ambiental não comprova comportamento. T004 só termina com esses testes
aprovados após a integração HTTP das fases seguintes.

## Fase 3 — US1 Dar o primeiro acesso à secretaria (P1)

**Teste independente do marco**: titular confirma e obtém autoridade em A, sem
acesso implícito a fichas; pessoa vinculada sinteticamente recebe manutenção pela
rota real. T017 completa a verificação de SC-001 conferindo a autoria dessa
concessão na auditoria.

- [X] T005 [US1] Escrever `tests/e2e/organizations/first-administrator.e2e-spec.ts` para consulta do pedido, confirmação explícita, recusa antes da confirmação, conclusão/vínculo/histórico atômicos, `confirm` ausente ou diferente de true, UUID inválido e sessão inválida; com contas e sessões reais, testar concessão real de manutenção após designação sem permissões implícitas de fichas; confirmar falhas antes de T004 e T006–T008 (FR-001–FR-003, SC-001).
- [X] T006 [US1] Criar `src/module/organizations/application/dtos/first-administrator-confirmation.dto.ts` com validação declarativa de `confirm` exatamente true pelo ValidationPipe (FR-001).
- [X] T007 [US1] Criar `src/module/organizations/application/use-cases/designate-first-administrator.use-case.ts` e contrato em `src/module/organizations/domain/use-cases/designate-first-administrator.use-case.ts`, autenticando a sessão e reutilizando `CompleteOrganizationRegistrationUseCase`, sem duplicar titularidade, prazo ou transação (FR-001–FR-003).
- [X] T008 [US1] Expor POST de confirmação no controller `src/module/organizations/presentation/organization-registration.controller.ts`, validar UUID/corpo, obter identidade da sessão e registrar o caso de uso em `src/module/organizations/organizations.module.ts`, preservando as rotas existentes e o contrato de sucesso 200 (FR-001–FR-003).
- [X] T009 [US1] Conferir respostas de confirmação contra `specs/002-designate-first-admin/contracts/designation.md` usando T005/T010 e documentar correções de contrato sem enfraquecer os cenários (FR-001, FR-005).

## Fase 4 — US2 Preservar a autoridade da igreja (P1)

**Teste independente**: contas indevidas não descobrem A; repetição mantém somente
um histórico; revogação não permite restaurar o vínculo nem nova designação.
Administração ativa consulta apenas a auditoria da própria igreja.

- [X] T010 [P] [US2] Escrever `tests/e2e/organizations/first-administrator-security.e2e-spec.ts` cobrindo contas alheias, pessoa apenas do rol, administração de B, resposta indistinguível, pedidos independentes com dados iguais, repetição após resposta perdida ou término do vínculo e completed sem histórico compatível; confirmar falhas antes de T012–T014 (FR-004–FR-005, SC-002–SC-003).
- [X] T011 [P] [US2] Escrever `tests/integration/organizations/first-administrator.integration-spec.ts` com transação real para disputa entre contas, repetição simultânea, expiração no limite e durante designação, exclusão de conta e falha após gravação; conferir rollback de histórico/vínculo/conclusão e que nenhum erro concede autoridade; antecipar antes de T004 e T012 (FR-001–FR-004, SC-003).
- [X] T019 [P] [US2] Escrever `tests/e2e/organizations/first-administrator-audit.e2e-spec.ts` para leitura dos cinco campos por administração ativa de A; recusar sessão inválida, administração somente de B, vínculo encerrado e consulta/manutenção isoladas; comparar 404 de histórico inexistente/inacessível e confirmar ausência de conteúdo de fichas; observar falha antes de T020 (FR-005–FR-006, SC-004).
- [X] T012 [US2] Adaptar `src/module/organizations/application/use-cases/complete-organization-registration.use-case.ts` para reconhecer completed somente com histórico compatível, retornando sucesso sem recriar vínculo mesmo após término; preservar estratégias, logs, erros e savepoint para os demais estados (FR-004, SC-003).
- [X] T013 [US2] Garantir erros uniformes no caso de uso e em `src/module/organizations/presentation/organization-registration.controller.ts`, deixando a tradução Problem Details ao filtro global e preservando os contratos existentes (FR-005, SC-002).
- [X] T014 [US2] Garantir em `src/module/organizations/infrastructure/pg-first-administrator.repository.ts` a preservação do histórico após encerramento do episódio e a recusa de nova primeira designação, mantendo conflito sem histórico compatível; validar com T010/T011 sem alegar entrega do encerramento real da 006 (FR-004, SC-003).
- [X] T020 [US2] Implementar consulta por organização em `src/module/organizations/application/use-cases/view-first-administrator-audit.use-case.ts` com contrato em `src/module/organizations/domain/use-cases/view-first-administrator-audit.use-case.ts` e GET em `src/module/organizations/presentation/first-administrator-audit.controller.ts`; reutilizar autorização administrativa atual e port de histórico na mesma transação, registrar providers em `src/module/organizations/organizations.module.ts` e cumprir o evento único/erros de `specs/002-designate-first-admin/contracts/designation.md` (FR-005–FR-006, SC-004).

## Fase 5 — Finalização

- [X] T015 Registrar resultados observáveis, falhas esperadas de TDD e bloqueios remanescentes em `specs/002-designate-first-admin/quickstart.md`, distinguindo marco técnico de aceite completo (FR-001–FR-006).
- [X] T016 Executar build e suítes unitária, integração e E2E conforme `specs/002-designate-first-admin/quickstart.md`, corrigir regressões e validar migrations e contratos; registrar o desbloqueio efetivamente comprovado em `specs/005-acesso-rol-igreja/quickstart.md` (FR-001–FR-006, SC-002–SC-004).
- [X] T017 Validar o resultado de SC-001 sem depender de CRUD ou convite: confirmar a primeira administração real de A, conceder manutenção pela rota real a outra conta com vínculo A preparado no teste e conferir auditoria com igreja, autora, destinatária, ação, capacidade e instante em `tests/e2e/organizations/first-administrator.e2e-spec.ts`; registrar evidências em `specs/002-designate-first-admin/quickstart.md`.

## Dependências e ordem

T001 → contratos T003 e testes antecipados → T018 → T002 → ciclos de T004,
T005/T010/T011 e T006–T008/T012–T014 → T019 → T020 → T009/T015/T016.
Cada mudança de produção é precedida pelo teste correspondente em vermelho;
IDs preservados não determinam ordem numérica. Não aguardar T004 completo para
escrever os testes das histórias. T017 valida a concessão usando uma conta
destinatária com vínculo preparado no teste, sem depender da gestão real de
vínculos ou de operações de fichas.

US1 e US2 compartilham transação, adapter e controller: desenvolver em ciclos
integrados e validar ambas antes de declarar o marco técnico entregue.

## Paralelismo

Após preparar o harness, T010, T011 e T019 podem ser escritos em paralelo em
arquivos distintos. Exemplos: T010 cobre HTTP de isolamento enquanto T011 cobre
rollback no PostgreSQL; T019 cobre a rota de auditoria antes de T020. Integração
em `organizations.module.ts`, adapter e controller é sequencial. US1 compartilha
arquivos e não tem tarefas de implementação independentes para paralelizar.

## Estratégia e rastreabilidade

Mínimo entregável: designação, histórico único e consulta de auditoria com as duas
histórias protegidas. Não considerar US1 completa sem T017.

| Origem | Tarefas principais |
|---|---|
| FR-001–FR-003 | T003–T008, T011 |
| FR-004 | T002, T010–T012, T014, T018 |
| FR-005 | T010, T013, T019, T020 |
| FR-006 | T002–T004, T018–T020 |
| SC-001 | T005, T017 |
| SC-002 | T010, T013 |
| SC-003 | T010–T012, T014 |
| SC-004 | T019, T020 |


## Resultado da implementação em 2026-12-14, antes do ajuste de escopo

19 tarefas concluídas; T017 ainda estava pendente sob o aceite anterior. Build e
157 testes em 29 suítes aprovados. Cobertura de
linhas global: 96,21%; domínio: 100%. O marco técnico da designação e consulta de
auditoria foi entregue.

## Aceite atualizado sem dependência de fichas em 2026-12-14

Após redefinir SC-001, T017 foi concluída: o E2E confirma que a pessoa designada
concede manutenção a uma conta com vínculo preparado no teste e que a auditoria
atribui a concessão à pessoa correta. Isso valida a fronteira ORG-002/IAM-003;
não afirma que convites, gestão real de vínculos ou CRUD de fichas foram entregues.
