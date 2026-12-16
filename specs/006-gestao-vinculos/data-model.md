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

## organization_membership_invitations

A migration `013_create_organization_membership_invitations.sql` cria o registro operacional do convite:

- `id`, igreja, endereço normalizado, conta convidante e permissões booleanas independentes `grants_read` e `grants_maintenance`.
- `token_hash` único de 32 bytes; o token em texto claro nunca é persistido.
- Estado `pending`, `active`, `failed`, `accepted`, `cancelled`, `superseded` ou `expired`.
- Para entrega pendente: chave de idempotência, mensagem criptografada, versão da chave, início da janela e lease. O adapter deriva uma chave AES-GCM por HKDF da chave versionada existente; o material é removido ao efetivar ou encerrar a tentativa.
- Validade de sete dias a partir de `created_at`; aceite identifica a conta e o episódio de vínculo criado.
- Estado terminal, instante terminal e `retention_until` exatamente sete dias após o primeiro encerramento. Índices parciais permitem um convite ativo e um candidato pendente por igreja e endereço durante uma substituição.

O aceite cria vínculo, permissões, eventos do rol e auditoria do convite na mesma transação. Aceite repetido pelo mesmo destinatário é idempotente e nunca cria outro episódio após revogação.

## organization_membership_invitation_audit

Auditoria separada dos dados operacionais, com igreja, convite (UUID sem FK para preservar a história após exclusão), autor, destinatário quando conhecido, episódio quando aplicável, ação e instante. A auditoria não contém endereço de e-mail nem segredo. Ela permanece após a exclusão do convite operacional ao fim da retenção.
