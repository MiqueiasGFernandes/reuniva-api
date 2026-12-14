# Pesquisa — Base de vínculos para T005

Decisão do responsável — Limitar a entrega atual ao necessário para desbloquear T005.

Decisão de desenho — Usar tabela de episódios de vínculo, com UUID próprio, conta, organização, autoridade administrativa e instantes de início e encerramento. Reutilizar referências reais de identity_accounts e organization_registrations.

Motivo — A porta IRosterAccessPort já identifica permissões pelo membershipId. Um novo episódio permite distinguir retorno de uma concessão anterior. Unicidade parcial protege o vínculo ativo.

Alternativa avaliada — Usar a chave organização e conta como identidade permanente. Isso exigiria outro mecanismo para distinguir permissões de episódios anteriores.

Sequência — Entregar esquema e testes de integridade. Retomar a migration de permissões e auditoria de T005 sobre essa base. Coordenação transacional, primeira designação, convites, cadastro público, verificação de e-mail e envio pertencem às próximas entregas.

A pesquisa no código confirmou que existe IEmailGatewayPort sem adapter registrado, que não há verificação de e-mail persistida e que o provider de designação permanece indisponível. Essas integrações serão resolvidas nos marcos correspondentes.
