# Plano de implementação: Revogar acesso à igreja

**Branch**: `feature/5-iam-005-revoke-access` | **Data**: 2026-12-14 | **Spec**: [spec.md](spec.md)

**Issue**: [IAM-005 (#5)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/5)

Plano aprovado em 2026-12-14. [Tarefas](tasks.md)

## Resumo

Implementar o encerramento administrativo de um vínculo ativo usando as fronteiras já existentes de autenticação, vínculo e autorização. A autorização do rol já bloqueia operações sem vínculo ativo; esta entrega acrescenta a operação que encerra o vínculo, protege a regra do último administrador sob concorrência e registra a autoria da revogação. O evento manual será distinto do encerramento automático (`membership_end`), que permanece sem autor.

## Contexto técnico

**Linguagem/versão**: TypeScript 5.9, Node.js 26.14.0  
**Dependências principais**: NestJS 12.6.3, `pg`, Jest 30.5.2; dependências existentes  
**Armazenamento**: PostgreSQL, tabelas `organization_memberships`, `roster_permissions` e `roster_access_audit`  
**Testes**: Jest E2E HTTP e testes de integração PostgreSQL  
**Plataforma alvo**: serviço Node.js  
**Tipo de projeto**: API web  
**Metas de desempenho**: sem meta de latência específica; a operação deve confirmar somente após o commit  
**Restrições**: isolamento por igreja; transação para encerramento, regra do último administrador e auditoria; logs sem dados pessoais  
**Escopo**: endpoint administrativo de encerramento de vínculo, evento de auditoria com autoria, proteção concorrente do último administrador e validação E2E/integrada

## Verificação da Constituição

**Antes da pesquisa — aprovada.** Reutilizar autenticação e transação existentes, manter regras na aplicação/domínio, persistência no adapter, adicionar migration versionada e seguir TDD. Nenhuma dependência nova.

**Após o desenho — aprovada.** A checagem de permissões continua na fronteira atual `AuthorizeRosterAccessUseCase`; o endpoint novo apenas encerra o vínculo. A transação bloqueia a igreja para serializar revogações concorrentes e preserva ao menos um administrador. O evento manual terá autoria; eventos automáticos existentes não mudam. O aceite de implementação dependerá das suítes de build, integração e E2E documentadas no quickstart.

## Decisões de pesquisa

Veja [research.md](research.md). O código atual já consulta sessão ativa, vínculo ativo e permissões em toda operação protegida. Também possui autorização administrativa para concessões e revogações de permissões, e escrita de auditoria isolada por savepoint. Não existe caso de uso, controller ou método de persistência que encerre um vínculo por solicitação administrativa; os testes atuais encerram vínculos diretamente por SQL.

## Estrutura do repositório

### Documentação desta feature

```text
specs/007-revogar-acesso-organizacao/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── contracts/membership-revocation.md
```

### Código e testes

```text
database/migrations/007_organization_membership_revocation_audit.sql
src/module/organizations/
├── application/use-cases/revoke-organization-membership.use-case.ts
├── domain/use-cases/organization-membership-revocation.use-case.ts
├── application/ports/roster-access.port.ts
├── domain/use-cases/roster-access.commands.ts
├── infrastructure/pg-roster-access.repository.ts
├── presentation/organization-membership.controller.ts
└── organizations.module.ts
tests/e2e/organizations/organization-membership-revocation.e2e-spec.ts
tests/integration/roster-access-transaction.integration-spec.ts
tests/setup/roster-access.fixture.ts
specs/005-acesso-rol-igreja/contracts/openapi.yaml
```

**Estrutura proposta** — Reutilizar o módulo de organizações, o port de acesso e o adapter PostgreSQL. Antes de emitir a nova ação, atualizar os tipos de auditoria, o OpenAPI e os consumidores para aceitar a capacidade nula apenas nessa ação. Aplicar a migration preservando o histórico anterior.

## Sequência transacional

1. Autenticar o ator e, dentro da transação, bloquear e revalidar ator e destinatário por identificador em ordem determinística.
2. Bloquear a linha da organização para serializar os encerramentos dessa igreja; depois consultar e bloquear vínculos ativos do ator e do destinatário.
3. Exigir que o ator seja administrador ativo, que o destino seja outra pessoa com vínculo ativo e que o vínculo administrativo de quem autorizou a operação permaneça ativo sob bloqueio até o commit.
4. Atualizar `ended_at` com o instante do relógio injetado e tentar gravar um evento `membership_revoked` com ator, igreja e destino na mesma transação, isolando a tentativa por savepoint.
5. Se a inserção de auditoria falhar de forma recuperável, confirmar o encerramento e emitir aviso após o commit, sem nova tentativa. Falha na transação principal não pode retornar sucesso.

Na mesma transação, remover somente as permissões do episódio encerrado. Para cada capacidade removida, tentar registrar um evento automático `membership_end` sem autor, além do evento administrativo único `membership_revoked` com autor e capacidade nula, mesmo quando não há permissões. Usar o mesmo instante e um savepoint por evento. Uma falha recuperável não impede os demais registros. Falhas ao remover permissões ou recuperar o savepoint abortam a transação.

## Rastreabilidade dos critérios

- IAM-005, critério 1 e SC-001 → encerramento transacional e nova tentativa protegida recusada, inclusive usando a mesma sessão.
- IAM-005, critério 2 e SC-002 → escopo do encerramento limitado à igreja indicada.
- IAM-005, critério 3 e SC-003 → autorização administrativa no servidor e auditoria com autoria, ação e instante.
- Decisão aprovada de ORG-003 (#23) e SC-004 → ao menos um administrador ativo após operações simultâneas.

## Complexidade

Sem violações da Constituição. Não introduzir dependências, novo serviço ou uma abstração de transação.
