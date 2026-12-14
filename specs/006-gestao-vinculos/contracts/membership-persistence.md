# Contrato de persistência — Vínculo

A tabela organization_memberships tem o identificador id como referência estável de um episódio, organization_id e account_id como escopo e ended_at nulo como condição de atividade. is_administrator expressa autoridade administrativa.

A T005 deverá associar permissões ao episódio identificado por id, preservando coerência de organização e conta e permitindo verificar o vínculo vigente. Permissões do episódio encerrado não poderão autorizar um episódio novo.

Operações futuras de autorização e encerramento precisam compartilhar a transação e a ordem de bloqueios. A integridade do esquema não substitui essa coordenação no adapter de T006.

Este marco expõe um contrato SQL para consumidores internos. As rotas de convites e encerramento pertencem às entregas posteriores.
