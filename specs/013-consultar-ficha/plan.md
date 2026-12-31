# Plano da API

[Especificação](spec.md)

- Receber os UUIDs da igreja e da ficha em `GET /api/v1/organizations/{organizationId}/members/{memberId}`.
- Reutilizar a autorização transacional da busca e restringir a consulta pelos dois IDs. Responder com os campos autorizados e `Cache-Control: no-store`.
- Testar o percurso da busca até a consulta da ficha escolhida e a resposta uniforme para registros de outra igreja ou inexistentes.
