# Tarefas: Autenticar usuário para acessar sua igreja

**Entrada**: `specs/003-user-auth/plan.md`, `spec.md`, `data-model.md`, `research.md`, `contracts/openapi.yaml` e `quickstart.md`.

## Fase 1: Preparação

- [X] T001 Examinar dependências, providers e integrações existentes em `package.json`, `src/module/organizations/organizations.module.ts` e `src/module/organizations/infrastructure/providers/registration-integration.providers.ts`.
- [X] T002 Pesquisar opções atuais de hash, sessão, limitação de tentativas; registrar recomendações e decisões ainda pendentes em `specs/003-user-auth/research.md` e `specs/003-user-auth/plan.md`. Parâmetros operacionais do hash aguardam calibração antes de produção; implementação do rate limit aguarda definição de limite e janela. A ausência desses parâmetros bloqueia T018 e T024.
- [X] T003 Identificar contratos reais de vínculo ativo e permissões em `src/module/organizations/` e registrar disponibilidade e bloqueios em `specs/003-user-auth/research.md` e `specs/003-user-auth/plan.md`; nenhum contrato de leitura de vínculo/permissão ou recurso protegido existe. T014 e E2E de autorização seguem bloqueados até a integração real; não substituir integração por autorização permissiva.

## Fase 2: Fundação

- [X] T004 [P] Criar testes de domínio da conta, normalização e ciclo de vida em `tests/unit/identity/account.spec.ts` antes da implementação.
- [X] T005 Criar entidade de conta em `src/module/identity/domain/entities/account.entity.ts`: identificador estável, e-mail normalizado único sem distinção de maiúsculas/minúsculas, hash de senha, estado ativo ou encerrado e datas de criação e atualização; nunca persistir credenciais em texto puro.
- [X] T006 Criar migration de contas, sessões e recuperação em `database/migrations/002_create_identity.sql`, incluindo unicidade de e-mail normalizado, validade e uso único de recuperação.
- [X] T007 Criar portas e adapter PostgreSQL transacional em `src/module/identity/application/ports/` e `src/module/identity/infrastructure/`, preservando o contrato transacional de `src/module/organizations/application/ports/registration-identity.port.ts`.
- [ ] T008 Integrar módulo e configuração de identidade em `src/module/identity/identity.module.ts` e `src/app.module.ts`, com validação segura de configuração e sem segredos em logs.

## Fase 3: US1 — Acessar igreja com vínculo ativo (P1, MVP)

**Objetivo**: autenticar conta e permitir operação autorizada na igreja vinculada.
**Teste independente**: conta válida com vínculo ativo e permissão em A inicia sessão e consulta recurso permitido em A; ficha isolada não concede acesso.

- [ ] T009 [P] [US1] Criar testes HTTP de sessão válida e validação do contrato em `tests/e2e/identity/session.e2e-spec.ts`: `email` obrigatório e válido, `password` obrigatório com `minLength: 1`, resposta 200 com `accessToken`. Usar o token para consultar por HTTP um recurso permitido em A com os adaptadores reais. Verificar também que uma conta sem vínculo inicia sessão e recebe recusa na rota, enquanto uma pessoa com apenas ficha recebe 401 no login. Com relógio controlado, consultar a rota 1 ms antes de completar 24 horas e repetir no instante exato da expiração (FR-012).
- [ ] T010 [P] [US1] Criar testes de integração da consulta autorizada em A e de ficha isolada em `tests/integration/identity/authorization.integration-spec.ts`, usando adapters reais de identidade, vínculo e permissão quando disponíveis.
- [ ] T011 [US1] Implementar verificação de senha, emissão e validação de sessão temporária em `src/module/identity/application/use-cases/` e `src/module/identity/infrastructure/` conforme decisões de T002; sessão identifica somente a conta e sua validade. Fixar a expiração em 24 horas desde a entrada, inclusive após atividade. Revalidar a credencial sob bloqueio da conta antes de emitir sessão para coordenar o login com a redefinição de senha.
- [ ] T012 [US1] Implementar DTO e `POST /identity/sessions` em `src/module/identity/presentation/` conforme `specs/003-user-auth/contracts/openapi.yaml`, incluindo validação no servidor.
- [X] T013 [US1] Integrar `IRegistrationIdentityPort` com identidade real em `src/module/organizations/infrastructure/providers/registration-integration.providers.ts`, preservando bloqueio transacional e rejeição de conta encerrada.
- [ ] T014 [BLOQUEADA: contratos reais de vínculo/permissão e recurso protegido indisponíveis] [US1] Integrar autorização por identidade, vínculo ativo e permissão atual por operação e tenant em `src/module/organizations/`, usando contratos reais identificados em T003; bloquear esta tarefa se indisponíveis.
- [ ] T015 [US1] Cobrir início e retomada do cadastro e encerramento de conta com identidade real em `tests/integration/identity/registration-identity.integration-spec.ts`.

## Fase 4: US2 — Recusar identidade inválida e acesso sem vínculo (P1)

**Objetivo**: negar credenciais inválidas e acesso fora do vínculo sem divulgar dados.
**Teste independente**: credenciais inválidas e acesso a B sem vínculo são recusados sem revelar conta ou informações de B.

- [ ] T016 [BLOQUEADA: depende de rota protegida real de T014 e da política de rate limit de T002] [US2] Criar testes HTTP de respostas uniformes para e-mail e senha inválidos e limitação de tentativas em `tests/e2e/identity/session-denial.e2e-spec.ts`. No E2E, usar o mesmo token numa rota real com permissão em A. Verificar recusa de operação sem permissão em A, comparar respostas para recursos existentes e ausentes em B sem expor existência, contagem ou conteúdo, revogar o vínculo em A e repetir imediatamente a consulta antes permitida.
- [ ] T017 [P] [US2] Criar testes de isolamento entre A e B, vínculo revogado na próxima operação e ausência de existência, contagem ou conteúdo em `tests/integration/identity/tenant-isolation.integration-spec.ts`.
- [ ] T018 [BLOQUEADA: limite, janela, resposta de bloqueio e armazenamento distribuído aguardam decisão operacional em T002] [US2] Implementar resposta 401 uniforme e proteção contra abuso conforme T002 em `src/module/identity/application/use-cases/` e `src/module/identity/presentation/`, sem registrar credenciais.
- [ ] T019 [US2] Aplicar negação por padrão, consulta de vínculo e permissão atual a cada operação e escopo de tenant nas consultas protegidas em `src/module/organizations/`; preservar sigilo sobre recursos de outros tenants.

## Fase 5: US3 — Recuperar conta e controlar a sessão (P1)

**Objetivo**: recuperar a credencial preservando os vínculos e permitir o encerramento individual de sessão.
**Teste independente**: solicitações para contas existentes e ausentes recebem a mesma resposta; token válido redefine senha uma vez, tokens expirados ou reutilizados falham. A troca invalida as sessões anteriores e o logout encerra apenas a sessão apresentada.

- [ ] T020 [BLOQUEADA: cenários de rate limit dependem da definição de limite/janela em T002] [P] [US3] Criar testes HTTP de solicitação uniforme e conclusão válida, expirada e reutilizada em `tests/e2e/identity/recovery.e2e-spec.ts`, cobrindo `email` válido, `token` e `newPassword` obrigatórios com `minLength: 1`. Testar os limites de tentativas nos dois endpoints e comparar respostas para endereços conhecidos e desconhecidos sob a mesma política. Emitir links A e B para a mesma conta e tentar usar A antes de B (FR-010). Em casos independentes, usar relógio controlado para aceitar um link 1 ms antes dos 30 minutos e recusá-lo no limite (FR-011). Abrir duas sessões antes da troca, verificar a recusa de ambas após o reset e entrar com a nova senha (FR-008).
- [ ] T021 [P] [US3] Criar testes transacionais de consumo único concorrente e ausência de alterações em vínculos em `tests/integration/identity/recovery.integration-spec.ts`. Cobrir a disputa entre login com senha antiga e redefinição. Após o commit da troca, nenhuma sessão obtida com a credencial anterior pode acessar a rota protegida.
- [ ] T028 [P] [US3] Escrever o E2E de FR-013 em `tests/e2e/identity/logout.e2e-spec.ts`. Abrir duas sessões, encerrar a primeira com `DELETE /identity/sessions/current` e verificar 204, recusa imediata na rota protegida e continuidade da segunda sessão. Verificar 401 para token ausente ou inválido.
- [ ] T022 [US3] Implementar emissão, expiração e consumo atômico de segredo temporário e troca do hash em `src/module/identity/application/use-cases/` e `src/module/identity/infrastructure/`, segundo as decisões aprovadas em T002. Serializar por conta a emissão e o consumo dos links. Cada emissão invalida os anteriores e cada link expira aos 30 minutos da emissão. Na conclusão, consumir o link, atualizar o hash e revogar todas as sessões da conta na mesma transação.
- [ ] T023 [US3] Integrar o caso de uso de solicitação de recuperação com a porta existente `EmailGateway` em `src/module/identity/application/ports/email-gateway.port.ts`. Verificar o destinatário e o link no teste da jornada. A implementação do adaptador de transporte fica para etapa posterior.
- [ ] T024 [BLOQUEADA: limite, janela, resposta de bloqueio e armazenamento distribuído aguardam decisão operacional em T002] [US3] Implementar DTOs e endpoints `POST /identity/recovery-requests` e `POST /identity/recovery-requests/complete` em `src/module/identity/presentation/`, com respostas 202 uniformes, 204 e 400 conforme contrato. Aplicar a política de limitação de tentativas de T002 à solicitação e à conclusão, preservando respostas uniformes na solicitação.

- [ ] T029 [US3] Implementar o logout autenticado em `src/module/identity/presentation/` e a revogação da sessão apresentada em `src/module/identity/application/use-cases/` e `src/module/identity/infrastructure/`, conforme o contrato OpenAPI.

## Fase 6: Finalização

- [ ] T025 Atualizar configuração e instruções operacionais de identidade e recuperação em `docs/desenvolvimento.md` e exemplos de ambiente existentes, sem segredos reais.
- [ ] T026 Validar build e suítes de unidade, integração e E2E com PostgreSQL isolado conforme `specs/003-user-auth/quickstart.md`, e registrar falhas ou bloqueios em `specs/003-user-auth/quickstart.md`.
- [ ] T027 Conferir requisitos FR-001 a FR-014, critérios SC-001 a SC-004, cenários e contrato em `specs/003-user-auth/spec.md` e `specs/003-user-auth/contracts/openapi.yaml` contra a implementação.

## Dependências e execução

Fase 1 → Fase 2 → US1 → US2 → US3 → finalização. T002 registra pesquisa concluída, mas T018, T020 e T024 aguardam decisão operacional de limite e janela do rate limit; T011 e T022 requerem calibração do hash antes de produção. T003 confirma a ausência de contratos reais, bloqueando T014, T016 e validação de acesso em US1/US2. A falta dessas integrações bloqueia a liberação, sem conceder acesso por padrão. US2 reutiliza autenticação e autorização de US1; recuperação reutiliza conta e persistência da fundação. Testes precedem o código correspondente.

Oportunidades paralelas: T004 com a investigação da fundação após preparação; em US1, T009 e T010; em US2, T016 e T017; em recuperação, T020, T021 e T028. Arquivos compartilhados e tarefas dependentes permanecem sequenciais.

## Estratégia de entrega

Entregar fundação e US1 como MVP, validando sessão e acesso autorizado em A. Acrescentar US2 e recuperação em incrementos, validando cada critério independente antes da finalização. A entrega integral exige todas as fases e integrações reais.
