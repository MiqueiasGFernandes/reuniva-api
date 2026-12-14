# Pesquisa — ORG-002

## Conclusão e concorrência

**Decisão** Reutilizar a conclusão e sua porta de designação na transação existente. **Motivo** A ORG-001 já bloqueia conta e pedido, verifica prazo e reverte a designação por savepoint se necessário. **Alternativa** Transações separadas deixariam conclusão e poderes inconsistentes.

## Reenvio e histórico

**Decisão** Preservar histórico único por organização e reconhecer reenvio do titular mediante esse registro. **Motivo** A estratégia atual rejeita cadastro concluído, enquanto ORG-002 exige reenvio seguro. O histórico independe do vínculo revogável. **Alternativa** Usar a ausência do vínculo atual permitiria nova primeira designação após revogação.

## Identidade, poderes e auditoria

**Decisão** Integrar as portas de IAM e de permissões quando disponíveis e gravar evidência transacional da designação. **Motivo** A identidade real está registrada em OrganizationsModule; a designação passa a usar o adapter real descrito no plano, com resultados no quickstart. Logs não constituem auditoria. **Alternativa** Fornecer identidade pelo cliente ou simular permissão em produção comprometeria autorização.


## Revisão de dependências em 2026-12-14

**Decisão técnica proposta** Usar o episódio da migration 003 e histórico único
próprio para a primeira designação. **Motivo** A migration 004 registra capacidades
do rol, não autoridade administrativa. **Alternativa** Ampliar os eventos do rol
misturaria contratos independentes. A primeira designação não concede leitura ou
manutenção implicitamente e não precisa aguardar as operações de fichas.

**Decisão confirmada pelo responsável** Administração com vínculo ativo na própria
igreja pode consultar a auditoria da primeira designação. **Desenho proposto**
Leitura de evento único por igreja, com identidade e autoridade atuais na mesma
transação. Reutilizar a autorização administrativa já existente. **Alternativa**
Nova permissão de auditoria foi descartada pela escolha explícita do responsável.

**Decisão técnica proposta** Reenvio de conclusão compara histórico, não autoridade
atual. **Motivo** Revogação não transforma repetição em nova designação.
**Alternativa** Recriar o vínculo em um reenvio restauraria privilégios revogados.
