# Plano

Usar DELETE no recurso roster-entry para encerrar a participação ativa. Responder 204 para ficha existente autorizada, inclusive quando já inativa. Reusar a autorização de manutenção e a transação PostgreSQL. A migration 017 associa o autor à data de saída, sem alterar registros de entrada. A atualização filtra igreja e ficha e só encerra a linha ativa. O evento operacional é emitido após o commit.
