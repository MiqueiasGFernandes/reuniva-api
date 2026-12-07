# Pesquisa — ORG-002

## Conclusão e concorrência

**Decisão** Reutilizar a conclusão e sua porta de designação na transação existente. **Motivo** A ORG-001 já bloqueia conta e pedido, verifica prazo e reverte a designação por savepoint se necessário. **Alternativa** Transações separadas deixariam conclusão e poderes inconsistentes.

## Reenvio e histórico

**Decisão** Preservar histórico único por organização e reconhecer reenvio do titular mediante esse registro. **Motivo** A estratégia atual rejeita cadastro concluído, enquanto ORG-002 exige reenvio seguro. O histórico independe do vínculo revogável. **Alternativa** Usar a ausência do vínculo atual permitiria nova primeira designação após revogação.

## Identidade, poderes e auditoria

**Decisão** Integrar as portas de IAM e de permissões quando disponíveis e gravar evidência transacional da designação. **Motivo** Os providers atuais de identidade e designação estão indisponíveis e logs não constituem auditoria. **Alternativa** Fornecer identidade pelo cliente ou simular permissão em produção comprometeria autorização.
