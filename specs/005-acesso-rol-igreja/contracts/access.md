# Contrato proposto — Permissão de manutenção do rol

Base `/api/v1`. As operações recebem `Authorization: Bearer <session-token>` e identificadores UUID de organização e conta no caminho. O servidor deriva a autora da sessão e verifica conta ativa, vínculo ativo e autoridade de administração na mesma organização. O destinatário deve ser outra conta; concessão ou retirada da própria manutenção é recusada com o mesmo 404 de recurso inacessível. O corpo é vazio.

- `PUT /organizations/{organizationId}/roster-access/{accountId}/maintenance` concede manutenção.
- `DELETE /organizations/{organizationId}/roster-access/{accountId}/maintenance` retira manutenção.

Ambas respondem `204` após aplicar o estado, inclusive repetição sem mudança. Falha de autenticação responde `401`; para sessão válida e UUIDs válidos, falta de autoridade ou vínculo e recurso inacessível ou inexistente produzem o mesmo problema: HTTP `404`, `type: about:blank`, `title: Not Found`, `status: 404` e `detail: Resource not found.`. O filtro preenche `instance` com o caminho solicitado. Identificadores inválidos respondem `400`. Erros usam `application/problem+json` conforme RFC 9457. Falha recuperável na gravação de auditoria não impede a confirmação da mudança: após o commit, gera log de aviso sem dados pessoais das fichas e sem nova tentativa. Falha da transação principal não é sucesso; o histórico pode ficar incompleto.

A capacidade de consulta independente é provida pela funcionalidade de permissões correspondente. A autorização das futuras operações de rol exige vínculo ativo e manutenção para escrita, ou consulta independente ou manutenção para leitura. Consultas e acessos diretos a outras igrejas não revelam dados, contagens ou existência de fichas. A forma HTTP final das operações de rol pertence à especificação própria.

## Consulta administrativa da auditoria

`GET /organizations/{organizationId}/roster-access/audit` requer sessão Bearer e vínculo administrativo ativo na igreja solicitada. Sucesso: `200` com `items` e `nextCursor` (nulo na última página). Cada item contém apenas `organizationId`, `actorAccountId`, `targetAccountId`, `action`, `capability` e `occurredAt` em UTC. `action` é `grant`, `revoke`, `membership_end` ou `membership_revoked`; neste último, `actorAccountId` é nulo e a ação identifica o motivo do encerramento automático, com um evento por capacidade encerrada. Nos demais casos o autor é obrigatório. A capacidade é nula somente em `membership_revoked`. Veja o [contrato de revogação](../../007-revogar-acesso-organizacao/contracts/membership-revocation.md). Retornar até 50 eventos por página, do mais recente ao mais antigo, com desempate por identificador do evento. O parâmetro opcional `cursor` continua a consulta sob o mesmo escopo. Aplicam-se os erros de autenticação, validação e sigilo descritos acima.


## Detalhes de paginação implementados

O cursor é um identificador decimal de evento, resolvido somente na igreja consultada. Cursor malformado ou que não identifica evento dessa igreja responde 400. A autorização administrativa é verificada antes de resolver o cursor. A comparação de instante e identificador ocorre no PostgreSQL, preservando a precisão dos instantes. O contrato OpenAPI está em [openapi.yaml](openapi.yaml).
