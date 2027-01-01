# Revisão das rotas HTTP da Reuniva API

O [contrato OpenAPI](../openapi.yml) descreve as operações atuais.

- `POST /organizations/{organizationId}/members` responde `201 Created` com o ID e `Location` apontando para a ficha.
- `PUT /organization-registrations/{organizationId}/completion` representa a conclusão única do cadastro. Repetir a solicitação com a mesma autorização preserva o estado e o histórico.
- Os formulários de confirmação e seus POSTs usam os novos caminhos `account-invitations/confirmations`, `recovery-requests/completions` e `membership-invitations/acceptances`. O início de conta via convite usa `POST /membership-invitations/account-requests`. Formulários e geradores de links usam as rotas atuais.
- A busca de fichas usa `QUERY /organizations/{organizationId}/members/search` para manter o nome pesquisado no corpo. O contrato descreve esse método em OpenAPI 3.2.
- A criação de sessão continua retornando `200 OK` com o token de acesso. O recurso `sessions/current` identifica a sessão autenticada.
- `PUT` e `DELETE` de `roster-entry` representam a participação ativa de uma ficha. O histórico é preservado quando a participação termina.
