# Tarefas — Criar a conta de acesso de uma pessoa

[Issue IAM-006 (#21)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/21) · [Especificação](spec.md) · [Plano](plan.md) · [Modelo](data-model.md) · [Contrato](contracts/account-invitation.md)

As tarefas abaixo partem da implementação existente e validam a revisão de validade e reenvio. A [validação anterior](quickstart.md#validação-anterior-à-revisão-de-reenvio) registra os resultados da primeira versão.

## Fase 1 — Preparação

- [X] T001 Preparar o Node de `.nvmrc`, iniciar PostgreSQL descartável via `docker-compose.yml` e conferir a execução das suítes direcionadas de `specs/008-criar-conta-acesso/quickstart.md`.

## Fase 2 — Fundação compartilhada

- [X] T002 Preparar em `tests/integration/identity/account-invitations.integration-spec.ts` a regressão de persistência para candidato reservado inutilizável, exclusividade por e-mail, término da reserva e troca atômica após aceite. Verificar a falha pelo motivo esperado antes da mudança.
- [X] T003 Adequar `database/migrations/008_create_account_invitations.sql` ou acrescentar migração versionada se a 008 já tiver sido aplicada em ambiente compartilhado. Preservar os dados existentes e as regras do modelo: “Consumo e invalidação são mutuamente exclusivos”, “Candidato recém-emitido, com validade de 24 horas desde a emissão” e “Excluir o registro sete dias após consumo, expiração ou invalidação, preservando a conta criada”. Persistir “e-mail normalizado, resumo único do segredo, instante de emissão, validade, prazo da reserva de envio, instante de efetivação após aceite, instante de consumo ou invalidação e referência à conta criada quando aplicável”.
- [X] T004 Definir reserva, efetivação e encerramento em `src/module/identity/application/ports/account-invitation.repository.ts` e implementá-los em `src/module/identity/infrastructure/pg-account-invitation.repository.ts`. Serializar por e-mail, validar a identidade e vigência da reserva, preservar o anterior na falha, aplicar a troca atômica e fazer a efetivação repetida devolver o resultado original. Usar a mesma ordem de travas na confirmação e validar T002.

## Fase 3 — US1, criar a conta e entrar (P1)

**Teste independente** — Com e-mail sintético e relógio controlado, verificar recusa de login antes da confirmação, orientação de retomada, sucesso após confirmação válida e recusa no limite de 24 horas. Na falha do reenvio, o link anterior funciona. Após aceite e efetivação, somente o novo link pendente funciona.

- [X] T005 [P] [US1] Acrescentar os cenários de contrato de confirmação, login, limite de 24 horas e troca de links a `tests/e2e/identity/account-invitations.e2e-spec.ts` (SC-001 e SC-002).
- [X] T006 [P] [US1] Cobrir timeout, repetição com a mesma chave e conteúdo, aceite com identificador e rejeição definitiva em `tests/unit/identity/resend-email.adapter.spec.ts`.
- [X] T007 [US1] Implementar timeout e retentativas limitadas em `src/module/identity/infrastructure/providers/resend-email.adapter.ts` e ajustar `src/module/identity/application/ports/email-gateway.port.ts` para transmitir a chave da tentativa e distinguir aceite, rejeição e resultado inconclusivo.
- [X] T008 [US1] Coordenar reserva, envio fora da transação, efetivação idempotente e prazo de recuperação em `src/module/identity/application/use-cases/issue-account-invitation.use-case.ts`. Atualizar `src/module/identity/issue-account-invitation.cli.ts` para confirmar sucesso somente após efetivação local.
- [X] T009 [US1] Integrar a confirmação apenas de convites efetivados e vigentes em `src/module/identity/application/use-cases/confirm-account-invitation.use-case.ts` e `src/module/identity/presentation/account-invitations.controller.ts`. Preservar 204 para conclusão repetida ainda retida e 400 para entrada inválida. Atualizar os provedores e dublês impactados em `src/module/organizations/organizations.module.ts` e `tests/setup/organization-e2e.ts` e validar T005 e T006.

## Fase 4 — US2, retomar pedido ou usar conta existente (P1)

**Teste independente** — Confirmar simultaneamente um convite e observar uma conta. Confirmar dois convites para homônimos com e-mails diferentes e observar duas contas. Tentar emissão e confirmação para conta preexistente e verificar que credenciais e vínculos foram preservados.

- [X] T010 [P] [US2] Cobrir disputa entre emissores, confirmação concorrente com a troca, aceite tardio, falha local recuperável e abandono da reserva em `tests/integration/identity/account-invitations.integration-spec.ts` (SC-003 e SC-005).
- [ ] T011 [P] [US2] Exercitar confirmação idempotente, homônimos, cadastro isolado e conta preexistente pelo fluxo público em `tests/e2e/identity/account-invitations.e2e-spec.ts` (SC-003 e SC-005).
- [X] T012 [US2] Garantir em `src/module/identity/infrastructure/pg-account-invitation.repository.ts` que a confirmação e o consumo sejam atômicos, que a mesma efetivação possa ser retomada, que o aceite tardio de uma reserva vencida não substitua outro convite e que a confirmação anterior invalide o candidato quando concluir primeiro. Validar a persistência em T010. A validação pelo fluxo público permanece em T011 e T019.

## Fase 5 — US3, acesso e privacidade (P1)

**Teste independente** — Autenticar com a conta recém-criada e verificar recusa de acesso a cadastros, contagens e vínculos de outra igreja. Simular falhas de envio e efetivação e verificar que respostas e logs identificam a etapa sem expor dados protegidos.

- [ ] T013 [US3] Validar isolamento entre duas igrejas e orientação pública genérica em `tests/e2e/identity/account-invitations.e2e-spec.ts` (SC-004 e SC-006).
- [X] T014 [US3] Verificar diagnósticos de falha de entrega e efetivação em `tests/e2e/identity/account-invitations.e2e-spec.ts` e cobrir timeout e rejeição do provedor em `tests/unit/identity/resend-email.adapter.spec.ts` (SC-006).
- [X] T015 [US3] Aplicar a proteção contra abuso à confirmação pública em `src/module/identity/presentation/account-invitations.controller.ts` e emitir diagnósticos por etapa, sem dados protegidos, em `src/module/identity/application/use-cases/issue-account-invitation.use-case.ts`. Validar os diagnósticos em T014. A verificação integrada de isolamento permanece em T013.

## Fase 6 — Retenção e validação

- [X] T016 Verificar em `tests/integration/identity/account-invitations.integration-spec.ts` que o fim da reserva permite recuperar a emissão e que convites terminais são excluídos após sete dias com preservação da conta. Adequar `src/module/identity/infrastructure/account-invitation-retention.scheduler.ts` e o repositório conforme necessário.
- [X] T017 Executar build e suíte completa com PostgreSQL descartável e envio simulado. Registrar os resultados da revisão em `specs/008-criar-conta-acesso/quickstart.md`.
- [X] T018 Com ambiente Resend e caixa autorizados, executar o envio real pelo fluxo E2E live, comprovar recebimento, confirmar o convite e validar o primeiro login. Registrar a evidência em `specs/008-criar-conta-acesso/quickstart.md` sem dados pessoais ou segredos.

## Verificação complementar de US2

- [X] T019 [US2] Enviar duas confirmações HTTP simultâneas para o mesmo convite sintético em `tests/e2e/identity/account-invitations.e2e-spec.ts`. Verificar 204 nas duas respostas, uma única conta persistida e login pelo IAM-001 (SC-005). Executar a suíte E2E de convites e registrar o resultado em `specs/008-criar-conta-acesso/quickstart.md`.

## Verificações pendentes

- T011 permanece parcial: a confirmação repetida, duas identidades sintéticas com e-mails distintos, conta preexistente antes da emissão e conta criada entre emissão e confirmação são exercitadas por E2E. Validar cadastro isolado e homônimos no contexto de pessoa depende da entrega de MEM-001 (#6). T013 também permanece parcial: a recusa entre contas nas rotas de organização foi exercitada, mas a leitura de cadastros e contagens depende de MEM-001 e das interfaces correspondentes.
- T019 verifica concorrência pela API: ambas as confirmações recebem 204, há uma única conta persistida e o login subsequente funciona. A cobertura de persistência de T010 e a repetição sequencial já verificada em T011 são evidências complementares.
- T018 foi validada pelo E2E opt-in `tests/e2e/identity/resend-delivery.e2e-spec.ts`, que percorre o caso de uso, a confirmação e o login locais com link fictício; o responsável confirmou o recebimento do e-mail. O envio usa o caso de uso de produção e não exige a CLI para esta evidência.

## Dependências e estratégia

`T001 → T002 → T003 → T004 → US1 → US2 → US3 → T016 → T017`

- **US1.** T005 e T006 podem rodar em paralelo. Depois, T007 → T008 → T009.
- **US2.** Após US1, a regressão de persistência T010 precede T012. T011 e T019 verificam o comportamento após T012 em conjunto com a API entregue por US1. Como compartilham o arquivo E2E, executar T019 separadamente. T019 pode avançar enquanto o cadastro de membro de T011 estiver pendente.
- **US3.** T013 e T014 exercitam o mesmo arquivo E2E e devem ocorrer em sequência após US2. A verificação dos diagnósticos e da proteção implementada em T015 usa T014. T013 continua como evidência separada de aceite da história.
- **Aceite final.** T018 pode avançar após US1 quando o ambiente real estiver disponível. T017 registra a suíte já executada e T019 exige evidência adicional.
- **MVP demonstrável.** Concluir US1 e demonstrar emissão, reenvio, confirmação e login com dados sintéticos. A entrega da Issue inclui as três histórias, a verificação real de T018 e a confirmação concorrente pela API em T019.

## Phase 7: Convergence

- [X] T020 [P] [US3] Substituir o contador local por IP em `src/module/identity/presentation/account-invitations.controller.ts` por limitação PostgreSQL compartilhada com janela fixa UTC e índice composto para o HMAC do IP e início da janela. Cobrir chamadas distribuídas entre duas instâncias em `tests/e2e/identity/account-invitations.e2e-spec.ts` conforme SC-006 e Constituição XI.
- [X] T021 [P] [US1] Cobrir em `tests/e2e/identity/account-invitations.e2e-spec.ts` o caso em que o adaptador de e-mail aceita o envio e duas tentativas de efetivação local falham: comprovar que a emissão retorna falha, o link anterior conserva o vencimento original, o link novo não é aceito e uma emissão controlada posterior permite concluir o fluxo, conforme FR-001, SC-001 e a decisão de recuperação do plano.
- [X] T022 Revisar o uso de `formatAccountInvitationPage()` e `accountInvitationPage` em `src/module/identity/presentation/account-invitation-page.formatter.ts` e `src/module/identity/presentation/account-invitations.controller.ts` para confirmar que a extração do HTML pedida pelo responsável permanece coberta pelos artefatos e por testes E2E. Registrar a justificativa e cobertura em `tests/e2e/identity/account-invitations.e2e-spec.ts` ou ajustar a documentação da feature mediante aprovação do responsável.

## Phase 8: Convergence

- [ ] T023 [US2] Completar os E2Es de `tests/e2e/identity/account-invitations.e2e-spec.ts` com um cadastro de membro isolado sem credenciais e duas pessoas homônimas com identidades próprias quando MEM-001 disponibilizar o modelo e os fluxos de pessoa, conforme US2/AC2, SC-003 e SC-005 (partial).
- [ ] T024 [US3] Completar os E2Es de `tests/e2e/identity/account-invitations.e2e-spec.ts` para provar que a conta de A não consulta cadastros, contagens nem vínculos de B sem autorização, com resposta que preserve a confidencialidade, quando as interfaces de rol estiverem disponíveis, conforme FR-004, US3/AC1 e SC-004 (partial).
