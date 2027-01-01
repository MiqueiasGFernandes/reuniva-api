# Revisão das rotas HTTP da Reuniva API

O [contrato OpenAPI](../openai.yml) descreve as operações existentes. As propostas abaixo preservam essa referência para uma migração gradual dos clientes.

| Operação | Ajuste proposto | Cuidados de compatibilidade |
| --- | --- | --- |
| `POST /organizations/{organizationId}/members` | Incluir `Location` com a URI da ficha criada no `201 Created`. | Manter o corpo com o ID. É a melhoria mais simples e aditiva. |
| `POST /organization-registrations/{organizationId}/complete` | Avaliar modelar a conclusão como um recurso único, por exemplo `PUT /organization-registrations/{organizationId}/completion`, caso a repetição seja idempotente. | Conferir as transições, o replay e os clientes antes de oferecer a rota complementar. O POST atual representa um comando de domínio válido. |
| `QUERY /organizations/{organizationId}/members/search` | Validar o método pelo Render, proxies e SDKs antes de escolher outra interface. Se a compatibilidade exigir uma alternativa, usar uma operação de consulta com corpo JSON. | O nome pesquisado deve ficar fora da URL. OpenAPI 3.2 descreve `QUERY`, mas a implementação de clientes e intermediários deve ser verificada. |
| `POST /identity/sessions` | Avaliar `201 Created` se a API passar a expor uma URI da sessão recém-criada. | O `200 OK` atual entrega um token e pode continuar enquanto o contrato tratar a chamada como autenticação. |
| Caminhos `confirm`, `complete`, `accept` e `start-account` dos convites e da recuperação | Em uma futura versão, avaliar recursos próprios para confirmações e solicitações. | Manter formulários e links de e-mail atuais. As rotas GET exibem páginas. Os POSTs processam a confirmação e os tokens seguem no corpo. |

`PUT` e `DELETE` de `roster-entry` representam a participação ativa de uma ficha. O histórico fica preservado quando a participação termina. A concessão de manutenção e os vínculos também têm endereços próprios e podem continuar com `PUT` e `DELETE`.
