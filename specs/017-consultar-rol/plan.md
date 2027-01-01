# Plano

Consultar a coleção em `GET /api/v1/organizations/{organizationId}/members`. A API retorna somente nome e e-mail dos membros ativos e calcula o total no mesmo snapshot da página. Reutilizar autorização de leitura, validação da paginação e índice de participações ativas. Sem migration.

- Ordem padrão por nome crescente, com ID como desempate.
- Exemplo de ordem decrescente: `GET /api/v1/organizations/{organizationId}/members?page=1&pageSize=25&order=desc`.
- Usar `order=asc` para nome crescente.
