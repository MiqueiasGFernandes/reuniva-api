# Plano da API

- Usar `PUT /api/v1/organizations/{organizationId}/members/{memberId}/roster-entry`.
- Autorizar manutenção no escopo da igreja e gravar a entrada com a conta responsável e o horário. O próprio registro histórico documenta a ação de entrada.
- A migration 016 cria o histórico e permite somente uma entrada ativa por ficha. A consulta do rol da Issue #12 usará entradas sem data de saída.
