# Tarefas: IAM-001 — Iniciar sessão com conta de acesso

**Entrada**: [Issue #1](https://github.com/MiqueiasGFernandes/reuniva-api/issues/1), `spec.md`, `plan.md`, `data-model.md`, `contracts/openapi.yaml` e `quickstart.md`.

## Implementação e validação

- [X] T001 Examinar o provider de identidade, conta, persistência, DTO e configuração do Jest.
- [X] T002 Criar conta e sessão em PostgreSQL com e-mail normalizado, hash de senha e resumo criptográfico do token.
- [X] T003 Implementar verificação de senha, sessão de 24 horas e respostas equivalentes para conta ausente, senha inválida ou conta encerrada.
- [X] T004 Expor `POST /api/v1/identity/sessions` com validação de e-mail e senha, rejeitando campos extras.
- [X] T005 Cobrir via HTTP o login válido de conta sem vínculo, o uso de sessão em requisição autenticada, expiração, corpo inválido, credenciais inválidas e conta encerrada em `tests/e2e/identity/session.e2e-spec.ts`.
- [X] T006 Validar as suítes unitária e E2E e executar o build.

## Fora do escopo

- Não testar autorização por igreja nesta issue; isso pertence a ORG-003 (#23), IAM-003 (#3), IAM-004 (#4), IAM-005 (#5) e ROL-003 (#12).
- Não testar ficha de membro como credencial; a separação entre ficha e identidade é parte de IAM-006 (#21).
- Não testar logout nem recuperação; pertencem a IAM-002 (#2) e IAM-007 (#24).

Os testes de IAM-001 são aceitos sem depender dessas entregas. Um ensaio integrado entre sessão e autorização poderá validar a composição das funcionalidades quando seus recursos existirem.
