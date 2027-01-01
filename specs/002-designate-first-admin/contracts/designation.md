# Contrato de confirmação da primeira administração

`PUT /api/v1/organization-registrations/{organizationId}/completion` exige Bearer token e corpo JSON `{ "confirm": true }`. A operação expressa a confirmação da própria conta autenticada. Antes da confirmação, a aplicação consumidora apresenta a igreja consultada pelo GET de cadastro e informa que a autoridade permite administrar vínculos e conceder permissões do rol.

- `200` retorna `organizationId` e `status: "completed"` após sucesso ou repetição pelo mesmo titular, sem criar outra designação.
- `400` indica corpo inválido ou confirmação ausente.
- `401` indica autenticação inválida.
- `404` usa a mesma resposta para identificador inexistente ou pedido de outra conta, sem revelar igreja, identidade ou histórico.
- `409` indica pedido vencido do titular ou cadastro concluído sem designação compatível. Não cria poderes.
- `403` indica designação recusada por estado incompatível, como vínculo já existente; não promove autoridade nem conclui o cadastro.
- Falha de persistência retorna `500` padronizado e não conclui parcialmente a operação.

A identidade destinatária é obtida no servidor. O registro da designação, a autoridade e a conclusão compartilham a transação. O acesso à auditoria exige sessão válida e vínculo administrativo ativo na própria igreja, revalidados em cada consulta; consulta ou manutenção do rol não bastam. A auditoria expõe organização, autorizador, destinatário, ação e instante. O contrato de consulta está abaixo.


## Consulta da auditoria da primeira designação

`GET /api/v1/organizations/{organizationId}/first-administrator/audit` exige Bearer
válido, conta ativa e vínculo administrativo ativo na organização. Não confere
leitura de fichas. Responde `200` com `organizationId`, `actorAccountId`,
`targetAccountId`, `action: "first-administrator-designated"` e `occurredAt` em UTC.
Há um único evento por organização; não há cursor nem paginação.

Sessão inválida responde `401`; UUID inválido responde `400`. Falta de autoridade,
vínculo encerrado, organização inacessível ou histórico inexistente recebem o
mesmo `404`, com `type: about:blank`, `title: Not Found`, `status: 404`,
`detail: Resource not found.`. Verificar autoridade antes de buscar o histórico.
Todos os erros seguem Problem Details em `application/problem+json`; o filtro
preenche `instance`. Consulta e manutenção do rol não autorizam esta rota.
