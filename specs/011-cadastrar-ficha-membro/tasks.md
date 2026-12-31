# Tarefas — Cadastro manual de ficha

[Issue #6](https://github.com/MiqueiasGFernandes/reuniva-api/issues/6) · [Plano](plan.md)

- [x] T01 Registrar os campos obrigatórios acordados para o ensaio.
- [x] T02 Validar os campos e retornar a identificação da ficha criada (aceite 1).
- [x] T03 Persistir por identidade própria, aceitando homônimos (aceite 2).
- [x] T04 Autorizar a criação na igreja e auditar na mesma transação (aceite 3).
- [x] T05 Demonstrar os três critérios pelo endpoint com dados sintéticos.

## Evidência

`tests/e2e/organizations/create-member.e2e-spec.ts` cobre os três critérios
com PostgreSQL e autenticação real das contas sintéticas.
