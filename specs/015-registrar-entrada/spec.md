# Registrar a entrada de uma pessoa no rol

[Issue #10 · ROL-001](https://github.com/MiqueiasGFernandes/reuniva-api/issues/10)

## Cenários de aceite

- Dada uma ficha fora do rol, a entrada efetivada inclui a ficha na próxima consulta e aumenta o total em um.
- Se duas fichas tiverem o mesmo nome, somente a ficha selecionada entra no rol. Registrar a movimentação não cria credenciais nem concede acesso ao Reuniva.
- A secretaria precisa de permissão vigente de manutenção na própria igreja. Consultas a fichas de outra igreja preservam o sigilo do registro.
- A auditoria registra a ação, o autor, a igreja, a ficha e o momento da movimentação.

## Decisão confirmada

A igreja decide a admissão fora do Reuniva. A entrada vale no rol assim que a secretaria autorizada registra a decisão. Repetir o registro de uma ficha já ativa preserva a entrada original.

## Dependências

- A ficha de membro já cadastrada identifica a pessoa pelo ID.
- A relação atual da Issue #12 consumirá o estado do rol. O registro de saída pertence à Issue #11.
