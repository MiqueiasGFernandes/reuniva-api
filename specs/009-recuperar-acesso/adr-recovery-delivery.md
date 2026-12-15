# ADR — Entrega de e-mail para recuperação de acesso

**Status** Decisão registrada no plano da IAM-007.

## Contexto

A solicitação deve responder antes da chamada ao provedor, sobreviver a reinícios e persistir somente o resumo do token de recuperação.

## Decisão

Registrar a intenção no PostgreSQL antes de responder. Um worker assume a entrega por prazo limitado e deriva o mesmo token nas retentativas usando o identificador aleatório da intenção e uma chave HMAC versionada, com finalidade exclusiva de recuperação. O banco armazena somente o resumo do token. O envio usa uma chave de idempotência por intenção.

## Consequências

Instâncias podem retomar entregas pendentes sem guardar o link em texto claro. As versões das chaves usadas por entregas pendentes devem permanecer disponíveis. A validade começa na emissão e não é renovada nas retentativas.

Enviar dentro da requisição vincularia a resposta à latência do provedor. Guardar o link em claro exporia o segredo no banco. Gerar outro token a cada tentativa poderia invalidar um link já enviado. A [pesquisa](research.md) detalha as alternativas.
