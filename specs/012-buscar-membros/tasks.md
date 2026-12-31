# Tarefas — Busca de membros

[Issue #7](https://github.com/MiqueiasGFernandes/reuniva-api/issues/7) · [Plano](plan.md)

- [x] T01 Registrar os campos autorizados para o ensaio sintético.
- [x] T02 Demonstrar falha dos testes de contrato antes de implementar (FR-001 a FR-003).
- [x] T03 Implementar busca com escopo por igreja, campos autorizados e paginação (FR-001 a FR-003).
- [x] T04 Verificar contrato, isolamento, validação de entrada e regressões na API.
- [ ] T05 Demonstrar busca e seleção por toque e teclado na interface web (FR-004).

- [x] T06 Atender à revisão do contrato HTTP, limites configuráveis e constantes de domínio.

## Evidências de aceite

| Critério | Evidência |
| --- | --- |
| Homônimos e campos autorizados | O teste de busca confirma duas referências distintas, cada uma com nome, e-mail e telefone. |
| Isolamento de igrejas | O teste cria uma ficha homônima em outra igreja, compara a resposta inteira antes e depois e confirma o estado vazio quando só a outra igreja tem a ficha. |
| Acesso e paginação | Os testes cobrem permissões de consulta, de outra igreja e revogadas. Confirmam contagem entre páginas, tamanho personalizado, erros de limite por campo e pontuação como texto literal. |
| Seleção no celular e computador | Pendente de validação na interface web. |
