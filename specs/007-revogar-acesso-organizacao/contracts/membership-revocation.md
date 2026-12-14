# Contrato — Revogar vínculo com uma igreja

Base `/api/v1`. O endpoint exige `Authorization: Bearer <session-token>` e UUIDs válidos no caminho.

## Encerrar vínculo

`DELETE /organizations/{organizationId}/memberships/{accountId}`

- Requer conta ativa e autoridade administrativa vigente na igreja indicada.
- O alvo deve ter vínculo ativo e ser outra conta.
- `204 No Content` somente depois que o encerramento for confirmado.
- Conta do ator, alvo sem vínculo ativo, falta de autoridade ou tentativa de encerrar o último administrador retornam o problema uniforme `404 Not Found` para não revelar recursos de outra igreja. Sessão inválida retorna `401`; UUID inválido retorna `400`.
- A operação encerra o acesso nessa igreja para novas requisições. A sessão da conta permanece ativa para outras igrejas e serviços que ela possa acessar.
- Uma tentativa repetida sem vínculo ativo não cria nova alteração nem novo evento.

## Histórico de acesso

O endpoint existente `GET /organizations/{organizationId}/roster-access/audit` passa a retornar também:

```json
{
  "organizationId": "uuid",
  "actorAccountId": "uuid",
  "targetAccountId": "uuid",
  "action": "membership_revoked",
  "capability": null,
  "occurredAt": "2026-12-14T12:00:00.000Z"
}
```

`membership_revoked` registra o encerramento iniciado pela administração e exige ator. `membership_end` continua sendo o evento de encerramento automático, com autor nulo e capacidade indicada. Eventos `grant` e `revoke` continuam exigindo autor e capacidade.

Se a inserção do evento manual falhar de forma recuperável, o endpoint ainda responde `204` depois do commit do encerramento e emite aviso operacional sem dados pessoais. Falha no encerramento ou no commit não responde sucesso. A listagem mantém o escopo e a paginação já existentes.

Para cada permissão encerrada, registrar também um evento automático `membership_end` sem autor. Sem permissões, registrar somente a revogação administrativa. Cada falha recuperável de auditoria é isolada e gera aviso após a confirmação, sem repetição. Os erros seguem Problem Details em `application/problem+json`.
