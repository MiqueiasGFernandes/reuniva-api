# Plano técnico — Busca de membros

[Issue #7](https://github.com/MiqueiasGFernandes/reuniva-api/issues/7) · [Especificação](spec.md)

- Usar `POST /api/v1/organizations/{organizationId}/members/search` com corpo
  `{ name, page? }` para manter o nome digitado fora da URL e do identificador
  de ocorrência de erro. Responder com `Cache-Control: no-store`.
- Retornar `{ items, total }`. Cada item tem `id`, `name`, `email` e `phone`.
  Usar páginas de 25 itens, ordenadas por nome e identificador. O número da
  página deve ser um inteiro entre 1 e 2.147.483.647.
- Buscar trecho literal do nome sem diferenciar maiúsculas de minúsculas.
  Aplicar o escopo da igreja antes da paginação e da contagem na mesma consulta.
- Reusar a autorização transacional do rol, exigindo manutenção para acesso
  aos dados das fichas. Preservar as respostas 401 e 404 do autorizador.
- Cobrir o contrato pelo endpoint com PostgreSQL e dados sintéticos. O aceite
  de toque, teclado e foco precisa ser demonstrado na interface web.
