# Plano

Consultar a coleção em `GET /api/v1/organizations/{organizationId}/members`. A API retorna somente nome e e-mail dos membros ativos e calcula o total no mesmo snapshot da página. Reutilizar autorização de leitura, validação da paginação e índice de participações ativas. Sem migration.

- Ordem padrão por data de criação decrescente, com ID como desempate.
- Exemplo de ordem decrescente: `GET /api/v1/organizations/{organizationId}/members?page=1&pageSize=25&order=desc`.
- Usar `sortBy=name&order=asc` para nome crescente.
- Usar `sortBy=name` ou `sortBy=createdAt` (padrão). Para fichas mais recentes primeiro, usar `GET /api/v1/organizations/{organizationId}/members?sortBy=createdAt&order=desc`.
- A data é a criação da ficha registrada na auditoria. Fichas sem essa data aparecem no fim, com desempate pelo ID.
