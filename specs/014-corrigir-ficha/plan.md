# Plano da API

[Especificação](spec.md)

- Receber `PATCH /api/v1/organizations/{organizationId}/members/{memberId}` com ao menos um dos campos `name`, `email` e `phone`. Reutilizar as validações do cadastro e preservar campos omitidos. Retornar HTTP 204 em caso de sucesso.
- Exigir permissão de manutenção e localizar a ficha pelos dois UUIDs. Usar o mesmo HTTP 404 para ficha inexistente ou fora do escopo.
- Atualizar a ficha e gravar a auditoria na mesma transação. Quando os valores enviados já corresponderem aos dados da ficha, retornar sucesso sem gerar outro evento.
- Aplicar a migration SQL 015 no banco de destino antes de disponibilizar a rota.
