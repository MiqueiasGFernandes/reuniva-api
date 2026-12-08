# Plano de implementação — Autenticar usuário para acessar sua igreja

**Funcionalidade** IAM-001 · **Diretório Spec Kit** `003-user-auth` · **Data** 2026-12-08

**Especificação** [spec.md](spec.md)

## Summary

Criar identidade gerenciada pelo Reuniva com e-mail e senha e recuperação de conta. Separar autenticação de autorização organizacional. Proteger cada operação pelo vínculo ativo e pela permissão atual no tenant solicitado, sem aceitar ficha de membro como prova de acesso.

## Technical Context

| Área | Decisão |
|---|---|
| Linguagem/runtime | TypeScript 5.9.3 e Node.js 26.14.0. |
| Framework | NestJS 12.6.3. |
| Persistência | PostgreSQL via `pg` e migrations SQL versionadas. |
| API | REST `/api/v1`, contratos OpenAPI 3.1. |
| Testes | Jest com E2E HTTP e PostgreSQL isolado, mais integração e unidade quando pertinentes. |
| Escopo | Conta e-mail/senha, sessão e recuperação; autorização por vínculo e permissão atual. |
| Dependências | Reutilizar `IRegistrationIdentityPort` da ORG-001. As portas atuais de cadastro não fornecem consulta de vínculo e permissão para recursos da igreja. A entrega de US1 e US2 requer essa integração real. |
| Desempenho e escala | Sem metas quantitativas definidas na spec. Definir a política de limitação de tentativas com a operação antes de liberar login e recuperação. |

## Constitution Check

| Princípio | Aplicação | Revisão pós-design |
|---|---|---|
| Clean Architecture e DDD | Domínio de identidade isolado, casos de uso e adapters Nest/PostgreSQL. Vínculos e permissões pertencem aos contextos organizacionais. | Aprovado no desenho. |
| Segurança e privacidade | Hash seguro de senha, respostas uniformes, validação no servidor, autorização deny-by-default por operação e isolamento de tenant. Segredos não aparecem nos logs. | Expiração e revogação especificadas. Aprovação operacional pendente para proteção contra abuso. |
| Integridade | E-mail único normalizado, recuperação temporária de uso único e transições de encerramento coordenadas com ORG-001. | Aprovado no desenho. |
| TDD e testes | Cobrir sucessos, credenciais inválidas, ausência e revogação de vínculo, ficha isolada e integração com cadastro. | Aprovado no desenho. |

## Project Structure

~~~text
src/module/identity/
├── application/
├── domain/
├── infrastructure/
└── presentation/

database/migrations/
tests/e2e/identity/
tests/integration/identity/
tests/unit/identity/
specs/003-user-auth/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── contracts/openapi.yaml
└── quickstart.md
~~~

## Design

O módulo `identity` mantém conta, hash e processo de recuperação. A autenticação entrega o identificador estável da conta ao consumidor por uma porta de identidade compatível com `IRegistrationIdentityPort`; não expõe hash nem dados de recuperação. Reutilizar o contrato de bearer token usado pela ORG-001 se compatível, evitando duas formas de autenticação.

A autorização organizacional é responsabilidade do módulo que protege o recurso. Cada operação valida no servidor a identidade autenticada, vínculo ativo e permissão exigida para a ação no tenant da rota. O tenant fornecido pelo cliente é apenas um seletor de contexto e nunca prova acesso. Uma revogação deve ser observada na próxima operação protegida. Respostas não revelam existência de recursos de outro tenant.

Solicitação de recuperação usa resposta uniforme para e-mails existentes ou ausentes. A conclusão exige um segredo válido de uso único. O caso de uso solicita o envio do link ao e-mail associado à conta pela porta `EmailGateway`, em `src/module/identity/application/ports/email-gateway.port.ts`. O adaptador de transporte fica para uma etapa posterior. A emissão substitui os links anteriores e o link expira exatamente aos 30 minutos. Consumir o link, trocar a senha e revogar todas as sessões em uma transação, conforme o [modelo de dados](data-model.md). O fluxo não cria nem restaura vínculo organizacional.

O encerramento de conta deve continuar coordenado com a ORG-001 pela porta já existente para remoção de pedidos pendentes. Não duplicar conta ou autenticação nos módulos de organização. O login aceita contas ativas sem vínculo. Cada sessão expira 24 horas após a entrada, sem renovação por atividade. A operação autenticada `DELETE /identity/sessions/current` revoga imediatamente a sessão apresentada e preserva as demais.

## Sequência e aceite

1. Confirmar a disponibilidade das integrações organizacionais identificadas na [pesquisa](research.md). A validação de uma jornada depende do adaptador real correspondente.
2. Entregar US1 e US2 com testes E2E escritos antes dos comportamentos. Seguir uma sessão da entrada até a rota de um recurso real. Verificar acesso autorizado em A, falta de permissão mesmo com vínculo ativo, isolamento de B e recusa na primeira operação após revogação. Uma ficha isolada também deve falhar na tentativa de login.
3. Entregar US3 com E2E para entrega e respostas uniformes, substituição do link, ambos os limites de tempo, invalidação global no reset e logout individual. Usar relógio controlado e duas sessões da mesma conta.
4. Na validação da implementação, confrontar FR-001 a FR-013 e SC-001 a SC-004 com o [contrato](contracts/openapi.yaml) e o [roteiro de validação](quickstart.md). O aceite exige os gates constitucionais aplicáveis, inclusive validação de migration, contrato e isolamento por HTTP.

**Revisão pós-design.** O roteiro cobre as jornadas críticas por HTTP. O repositório ainda carece da consulta protegida com vínculos e permissões reais e do adaptador de e-mail. A validação do envio em produção acompanha a futura implementação do adaptador.
