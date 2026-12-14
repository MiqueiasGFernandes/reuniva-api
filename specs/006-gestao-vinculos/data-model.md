# Modelo — Base de vínculos

## organization_memberships

- id UUID identifica um episódio de vínculo e é chave primária.
- organization_id UUID obrigatório referencia organization_registrations.organization_id, a identificação organizacional hoje publicada.
- account_id UUID obrigatório referencia identity_accounts.id.
- is_administrator boolean obrigatório registra a autoridade administrativa, com padrão false.
- started_at timestamptz obrigatório registra o início em UTC.
- ended_at timestamptz opcional registra o encerramento. Ausência identifica vínculo ativo.

Exigir ended_at maior ou igual a started_at quando preenchido. Um índice único parcial em organization_id e account_id com ended_at nulo impede dois vínculos ativos. Retorno cria outro id e preserva o episódio encerrado. Referências usam bloqueio de exclusão de registros referenciados para preservar histórico.

A migration cria a estrutura vazia. A primeira designação e os fluxos autorizados de criação e encerramento preencherão os registros em suas próprias entregas.
