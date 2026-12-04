# Tarefas — Cadastrar a organização (ORG-001)

Basear a implementação na [especificação](spec.md), no [plano](plan.md), na [pesquisa](research.md), nos modelos de [domínio](data-model.md) e [persistência](persistence-model.md), no [OpenAPI](contracts/openapi.yaml) e no [guia E2E](quickstart.md). A funcionalidade é P0 e as histórias seguem a ordem da especificação.

## Fase 1 — Preparação

- [ ] T001 Inicializar Node.js 26.14.0, TypeScript, NestJS 12.6.3, pg, Jest e Faker com versões travadas em `package.json` e `package-lock.json`. Expor os comandos de build e `test:e2e`.
- [ ] T002 [P] Configurar PostgreSQL 19.0 isolado e healthcheck em `compose.test.yml`.
- [ ] T003 Configurar `@organizations/*` em `tsconfig.json`, o build no `nest-cli.json` e a resolução equivalente no `test/jest-e2e.json`. Validar a compatibilidade de Faker com Jest e a resolução do alias no build.

## Fase 2 — Fundação

- [ ] T004 [P] Converter `specs/001-register-organization/database-model.sql` na migration versionada `database/migrations/001_create_organization_registrations.sql`. Preservar chave composta por conta e chave de reenvio, restrições de estado, HMAC de 32 bytes com versão positiva e índice parcial de vencimento.
- [ ] T005 [P] Preparar `src/main.ts`, `src/app.module.ts` e `src/module/organizations/organizations.module.ts` para montar a API Nest em `/api/v1` e injetar portas. Compartilhar a configuração HTTP com a suíte.
- [ ] T006 [P] Definir contratos de conta ativa autenticada, transação de encerramento, designação autorizada e relógio em `src/module/organizations/application/organization-registration.ports.ts`. Especificar conta antes do pedido na ordem de bloqueios, com releitura de ambos antes da mutação. A designação usa a mesma transação da conclusão.
- [ ] T007 Preparar HTTP real em porta efêmera, migrações no PostgreSQL do Compose, fixtures Faker com semente fixa e relógio controlado em `test/setup/organization-e2e.ts`. Simular IAM e ORG-002 somente nas portas e manter as escritas da ORG-001 no PostgreSQL real.

## Fase 3 — US1 · Concluir o primeiro cadastro

**Aceite independente.** Na suíte Nest com conta e designação autorizada fornecidas pelas portas, verificar SC-001, SC-005, SC-006, SC-007 e SC-008. Um pedido incompleto ou sem autorização falha. Um pedido válido pode ser retomado e corrigido pelo titular até o prazo, concluído por designação autorizada ou cancelado pela exclusão da conta.

- [ ] T008 [P] [US1] Escrever E2E de POST, GET e PUT conforme o OpenAPI em `test/organization-registration.contract.e2e-spec.ts`. Cobrir status e corpos, cinco omissões, autenticação, aceite, titularidade, correção válida e erro indistinguível para conta indevida e ID inexistente. Registrar a falha inicial.
- [ ] T009 [P] [US1] Escrever E2E do ciclo de vida em `test/organization-registration.lifecycle.e2e-spec.ts`. Cobrir conclusão com rol vazio, retomada, correção com mesmo ID e data, bloqueio após conclusão ou vencimento, limite exato de 30 dias, limpeza física, exclusão de conta e disputa entre exclusão e designação. Comparar o resultado das duas ordens de execução sem esperas artificiais. Registrar a falha inicial.
- [ ] T010 [US1] Modelar `OrganizationRegistration` e `OrganizationDetails` em `src/module/organizations/domain/organization-registration.ts` e `src/module/organizations/domain/organization-details.ts`. Aplicar “Campos vazios após remoção de espaços de borda são tratados como ausentes.” Exigir nome, município, UF da enumeração do OpenAPI, e-mail válido e telefone presente, além de aceite verdadeiro na criação. Preservar ID e prazo na correção. Proteger transições `pending`, `completed` e `expired`, com prazo de 720 horas e limite exclusivo.
- [ ] T011 [US1] Implementar o adapter pg em `src/module/organizations/infrastructure/pg-organization-registration.repository.ts`. Consultar por conta e ID, persistir HMAC original e versão, executar mutações com conta antes de pedido sob bloqueio e decidir pelo relógio após bloquear. Conservar o HMAC na correção e eliminá-lo com dados e horários no vencimento. No encerramento, remover pedidos pendentes e marcadores vencidos da conta e preservar os concluídos.
- [ ] T012 [US1] Criar, consultar e corrigir pelo titular em `src/module/organizations/application/organization-registration.service.ts`. Validar a conta ativa e os estados no servidor, calcular a assinatura original e delimitar o acesso ao pedido sem conceder permissões organizacionais.
- [ ] T013 [US1] Implementar conclusão via ORG-002, exclusão via IAM e limpeza no prazo em `src/module/organizations/application/organization-registration-lifecycle.service.ts` e `src/module/organizations/infrastructure/registration-expiration.runner.ts`. Reconciliar pendências na inicialização e medir atraso de descarte. Uma tentativa tardia ou com conta encerrada não pode recriar nem concluir o pedido.
- [ ] T014 [US1] Expor POST, GET e PUT em `src/module/organizations/presentation/organization-registration.controller.ts` e compor dependências em `src/module/organizations/organizations.module.ts`. Obter a identidade do contexto autenticado e aplicar as respostas do OpenAPI, incluindo o mesmo 404 para pedido alheio, vencido ou inexistente.
- [ ] T015 [US1] Rodar os cenários de `test/organization-registration.contract.e2e-spec.ts` e `test/organization-registration.lifecycle.e2e-spec.ts` até passarem. Refatorar preservando os resultados e o escopo de cada conta.

## Fase 4 — US2 · Reenviar um pedido cuja resposta se perdeu

**Aceite independente.** Com um pedido criado pelo POST, repetir a chave e o conteúdo originais retorna o ID original e o estado atual. Cobrir SC-002 e a interação com correção e vencimento de SC-006 e SC-008.

- [ ] T016 [P] [US2] Escrever E2E do contrato de reenvio em `test/organization-registration-replay.contract.e2e-spec.ts`. Cobrir 200 com representação corrigida, 409 para payload diferente na mesma chave, 409 para chave vencida do titular e independência da mesma chave em outra conta. Registrar a falha inicial.
- [ ] T017 [P] [US2] Escrever E2E em `test/organization-registration-replay.e2e-spec.ts` para resposta perdida e POSTs concorrentes da mesma conta com uma só organização. Verificar que outra conta com a mesma chave não descobre o pedido original. Registrar a falha inicial.
- [ ] T018 [US2] Resolver disputa de criação com `INSERT ... ON CONFLICT` pela chave composta em `src/module/organizations/infrastructure/pg-organization-registration.repository.ts` e mapear o desfecho em `src/module/organizations/application/organization-registration.service.ts` e `src/module/organizations/presentation/organization-registration.controller.ts`. Usar HMAC-SHA-256 sobre representação normalizada estável com conta e chave do pedido. Comparar em tempo constante pela versão gravada, com as chaves fora do banco. Retornar os dados correntes sem regravar a correção e manter os conflitos previstos. Rodar os dois E2E da fase até passarem.

## Fase 5 — US3 · Cadastrar outra organização preservando o sigilo

**Aceite independente.** Usar duas contas e duas igrejas sintéticas com dados coincidentes, uma ficha em A e uma designação autorizada em B. Cobrir SC-003, inclusive a fronteira entre congregação autônoma e integrada. SC-004 fica condicionado à existência de ação administrativa global no fluxo.

- [ ] T019 [P] [US3] Escrever E2E em `test/organization-registration-isolation.e2e-spec.ts`. Comprovar IDs distintos para os cinco campos iguais, isolamento em leitura e edição, uma ficha preservada em A e rol vazio em B. Usar as fronteiras de vínculo e rol previstas no plano e registrar a falha inicial do cenário ainda pendente.
- [ ] T020 [P] [US3] Escrever cenários E2E de sede e congregações em `test/organization-registration-congregation.e2e-spec.ts`. Uma congregação que administra seu rol e decide quem o acessa recebe ID próprio. Quando integra a sede, a jornada usa a organização da sede e a contagem de organizações permanece igual. Exercitar a declaração do representante e registrar a falha inicial da parte ainda pendente.
- [ ] T021 [US3] Fechar a composição dos adapters de autorização e da fronteira do rol em `src/module/organizations/organizations.module.ts` e o escopo dos casos de uso em `src/module/organizations/application/organization-registration.service.ts`. Assegurar que coincidência de dados não mescle nem conceda acesso, que a organização integrada à sede não gere outro pedido no fluxo e que o rol seja resolvido pela identificação autorizada. Rodar os E2E da fase e preservar os cenários que já passaram.

## Fase 6 — Validação transversal

- [ ] T022 Configurar logs e métricas sem contatos, credenciais ou HMAC em `src/module/organizations/infrastructure/registration-expiration.runner.ts` e `src/module/organizations/organizations.module.ts`. Verificar que o fluxo público não depende de ação administrativa global. Se o fluxo passar a usar uma, aplicar FR-005 e cobrir SC-004 em `test/organization-registration.lifecycle.e2e-spec.ts`.
- [ ] T023 Executar build, inicialização compilada, migrations no PostgreSQL isolado, suíte E2E e validação do contrato conforme `specs/001-register-organization/quickstart.md`. Registrar os resultados e as verificações que dependem de IAM, ORG-002 ou rol integrados no mesmo documento.

## Dependências e execução

`Preparação → Fundação → US1 → (US2 e US3) → Validação transversal`. A US3 usa criação, consulta e conclusão da US1. A implementação da US3 deve acompanhar a US2 em sequência quando ambas alterarem o serviço ou o módulo Nest.

- Preparação e fundação permitem executar T002 ao lado do bootstrap Nest e executar T004, T005 e T006 em paralelo depois da preparação.
- Na US1, T008 e T009 podem avançar em paralelo depois da fundação.
- Na US2, T016 e T017 podem avançar em paralelo depois da US1.
- Na US3, T019 e T020 podem avançar em paralelo depois da US1, inclusive junto com a preparação dos testes da US2.
- Em cada história, rodar o E2E antes da implementação, confirmar falha pelo comportamento ausente, implementar e rodar novamente antes da refatoração.

## Estratégia de entrega

O primeiro incremento é a US1, incluindo retomada, correção, vencimento e exclusão da conta no cenário isolado. Em seguida, acrescentar o reenvio seguro e comprovar a fronteira entre organizações. A entrega integrada depende dos adapters reais de IAM, ORG-002 e rol. As fixtures de fronteira permitem executar o incremento localmente durante o desenvolvimento.
