# Plano

GET /api/v1/organizations/{organizationId}/members/roster?page=1&pageSize=25. Ordenar por nome e ID, retornar somente nome e e-mail e calcular o total no mesmo snapshot da página. Reutilizar autorização de leitura, validação da paginação e índice de participações ativas. Sem migration.
