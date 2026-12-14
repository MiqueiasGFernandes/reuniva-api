# Modelo de dados — ORG-002

## Pedido de cadastro

A entidade existente associa organização, conta solicitante, estado e prazo de 30 dias. `pending` passa a `completed` somente após designação válida. Pedido vencido ou encerrado pela exclusão da conta não admite conclusão. As operações concorrentes compartilham a ordem de bloqueio da ORG-001.

## Primeira designação

Registro durável com organização, conta autorizadora, conta destinatária, ação e instante inequívoco. Nesta jornada, autorizadora e destinatária são a conta solicitante autenticada. Uma restrição única por organização preserva a primeira designação inclusive após revogação do vínculo. O registro fornece evidência consultável por pessoa autorizada, sem conteúdo das fichas. A criação e o vínculo administrativo são confirmados junto da conclusão do pedido.

## Autoridade inicial

Vínculo ativo restrito à organização designada, capaz de administrar vínculos e conceder permissões de consulta e manutenção do rol. As permissões de leitura e edição de fichas são próprias e não decorrem dessa autoridade. Sua representação usa `organization_memberships` da migration 003 com `is_administrator = true`. Revogação do vínculo não apaga o histórico da primeira designação.

Reenvio pelo titular após sucesso consulta o histórico e mantém os dados existentes. Qualquer erro ou concorrência deve evitar conclusão parcial, segunda designação ou concessão a outra conta.


## Persistência implementada em 2026-12-14

`organization_first_administrators` contém `organization_id` UUID como chave
primária referenciando a organização, `actor_account_id` e `target_account_id`
UUID referenciando contas, `membership_id` UUID referenciando o episódio inicial,
`action` com valor único `first-administrator-designated` e `occurred_at`
timestamptz obrigatório. Autora e destinatária devem ser iguais. A operação valida
que conta, organização e episódio correspondem; referências impedem exclusão dos
registros históricos. O vínculo deve ser criado ativo e administrativo na mesma
transação. Encerrá-lo futuramente preserva o histórico e não libera outra designação.

A leitura exige sessão e vínculo administrativo atuais na própria organização;
o vínculo histórico da destinatária não é a fonte de autorização da consulta.
