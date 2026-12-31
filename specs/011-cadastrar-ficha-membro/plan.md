# Plano técnico — Cadastro manual de ficha

[Issue #6](https://github.com/MiqueiasGFernandes/reuniva-api/issues/6) · [Especificação](spec.md)

- Adicionar `POST /api/v1/organizations/{organizationId}/members` com `name`,
  `email` e `phone` obrigatórios. Retornar HTTP 201 com `id` da ficha.
- Usar a autorização transacional existente para escrita no rol. Manter a resposta
  404 para solicitante autenticado sem acesso à operação na organização.
- Gravar ficha e evento de criação na mesma transação. Vincular a ficha à igreja
  e manter na auditoria a referência da ficha, a igreja, o autor, a ação e o momento.
- Usar o formato Problem Details da API para HTTP 400 com os nomes dos campos inválidos.
- Validar via HTTP e PostgreSQL com dados sintéticos, duas igrejas e permissões distintas.
