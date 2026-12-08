# Plano de implementação — IAM-001: Autenticar identidade de acesso

**Issue** [IAM-001 (#1)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/1) · **Data** 2026-12-08

**Especificação** [spec.md](spec.md)

## Resumo

Autenticar contas ativas existentes por e-mail e senha e emitir uma sessão de 24 horas. O login não depende de vínculo com igreja e não substitui a autorização por recurso.

## Contexto técnico

| Área | Decisão |
|---|---|
| Runtime e framework | Node.js 26.14.0, TypeScript 5.9.3 e NestJS 12.6.3. |
| Persistência | PostgreSQL via `pg`, com migration versionada. |
| API | `POST /api/v1/identity/sessions`, contrato OpenAPI 3.1. |
| Testes | Testes HTTP E2E com PostgreSQL descartável; testes unitários para regras isoladas. |
| Limites | Login de conta existente, verificação de senha, emissão e expiração da sessão e respostas de erro uniformes. |
| Dependências | Reutilizar o provider de identidade já consumido pela ORG-001. Fixtures de conta são criadas diretamente no banco isolado. IAM-001 não depende de vínculo, permissões ou dados do rol. |

## Fronteiras de escopo

- Criação da conta: [IAM-006 (#21)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/21).
- Logout: [IAM-002 (#2)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/2).
- Recuperação de senha: [IAM-007 (#24)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/24).
- Vínculo, permissões, revogação e consulta do rol: [ORG-003 (#23)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/23), [IAM-003 (#3)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/3), [IAM-004 (#4)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/4), [IAM-005 (#5)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/5) e [ROL-003 (#12)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/12).

Essas entregas podem compor um ensaio integrado posterior, mas não são pré-requisitos para aceitar o login isolado.

## Desenho

O módulo `identity` consulta a conta ativa pelo e-mail normalizado, verifica a senha usando o provider scrypt e persiste o resumo SHA-256 do token. A sessão expira 24 horas após sua emissão. Credenciais inválidas, conta ausente e conta encerrada produzem a mesma resposta `401`. O DTO valida o corpo e rejeita campos desconhecidos.

A sessão apenas identifica a conta. Cada recurso organizacional deve consultar vínculo e permissão vigentes em seu próprio contexto. Essa autorização não é simulada nem incluída no aceite desta issue.

## Sequência e aceite

1. Manter fixtures sintéticas de contas ativas e encerradas no esquema PostgreSQL isolado.
2. Cobrir por HTTP login válido, sem vínculo, corpo inválido, credenciais inválidas, conta encerrada e ficha sem conta de acesso.
3. Confirmar persistência apenas do resumo do token e validade de 24 horas.
4. Executar `npm run test:e2e`, `npm run test:unit` e build conforme [quickstart.md](quickstart.md).
