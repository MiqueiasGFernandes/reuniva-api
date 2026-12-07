# Modelo de dados — ORG-002

## Pedido de cadastro

A entidade existente associa organização, conta solicitante, estado e prazo de 30 dias. `pending` passa a `completed` somente após designação válida. Pedido vencido ou encerrado pela exclusão da conta não admite conclusão. As operações concorrentes compartilham a ordem de bloqueio da ORG-001.

## Primeira designação

Registro durável com organização, conta autorizadora, conta destinatária, ação e instante inequívoco. Nesta jornada, autorizadora e destinatária são a conta solicitante autenticada. Uma restrição única por organização preserva a primeira designação inclusive após revogação do vínculo. O registro fornece evidência consultável por pessoa autorizada, sem conteúdo das fichas. A criação e o vínculo administrativo são confirmados junto da conclusão do pedido.

## Autoridade inicial

Vínculo ativo restrito à organização designada, capaz de administrar vínculos e conceder permissões de consulta e manutenção do rol. As permissões de leitura e edição de fichas são próprias e não decorrem dessa autoridade. Sua representação integra os contratos de permissões quando disponíveis. Revogação do vínculo não apaga o histórico da primeira designação.

Reenvio pelo titular após sucesso consulta o histórico e mantém os dados existentes. Qualquer erro ou concorrência deve evitar conclusão parcial, segunda designação ou concessão a outra conta.
