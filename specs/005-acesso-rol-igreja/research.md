# Pesquisa — Acesso ao rol

## Identidade e autoridade

**Decisão** Reutilizar validação da sessão de identidade e obter autoridade e vínculo atuais pela fronteira organizacional. **Motivo** O token identifica uma conta ativa, mas não atribui privilégios. A primeira designação real está implementada na funcionalidade 002. **Alternativa** Inferir autoridade do titular do cadastro ou da sessão, rejeitada por permitir privilégios implícitos e ignorar revogação.

## Permissões

**Decisão** Manter consulta e manutenção como permissões independentes, com manutenção implicando consulta somente enquanto ativa. **Motivo** Corresponde às decisões de clarificação. **Alternativa** Transformar manutenção em consulta permanente, rejeitada porque manteria acesso após retirada sem concessão própria.

## Integridade e concorrência

**Decisão** Manter alteração e bloqueios na transação principal e isolar cada inserção de auditoria em savepoint; em falha recuperável, reverter ao savepoint, confirmar a alteração e emitir aviso após commit, sem repetição. **Motivo** Cumpre a decisão de manter o acesso atualizado apesar de falha do histórico; PostgreSQL exige recuperação explícita após erro SQL. Falhas de conexão, recuperação ou commit podem impedir a confirmação e não devem ser relatadas como sucesso. **Alternativas** Rollback integral, rejeitado pela decisão de produto; inserção depois do commit, rejeitada por ampliar a janela de perda. O aviso não substitui auditoria durável.

## Dependências

### Decisão confirmada para a dependência ORG-003

O responsável confirmou validade de sete dias para o convite. Após o vencimento, a administração poderá enviar um novo convite.

O responsável escolheu que a administração selecione no convite as permissões que serão ativadas no aceite. O planejamento de ORG-003 deverá coordenar a ativação do vínculo e dessas permissões com a funcionalidade de concessões, preservando a auditoria. Se a pessoa convidante perder a autoridade necessária antes do aceite, o aceite será impedido e será exigido novo convite de uma pessoa autorizada. Essa decisão foi confirmada pelo responsável.

Em 2026-12-11, o responsável escolheu convite da administração com aceite da pessoa para estabelecer o vínculo com a igreja. O vínculo fica ativo após o aceite. O convite será enviado por e-mail e poderá alcançar pessoas sem conta, que deverão criar uma conta antes do aceite. A conta usada para aceitar deve ter o e-mail convidado verificado. A entrega do convite e a verificação de titularidade do e-mail entram no planejamento. A dependência está documentada em [006-gestao-vinculos](../006-gestao-vinculos/spec.md); seu recorte de implementação atual entrega somente o esquema, conforme o [plano](../006-gestao-vinculos/plan.md).

**Decisão** Usar PostgreSQL, NestJS e Jest existentes. O esquema real de vínculos está disponível na migration 003 e o de permissões e auditoria na migration 004. Os fluxos de gestão de vínculos, a concessão independente de consulta e as operações de fichas continuam pendentes, conforme o [estado de validação](quickstart.md#verificação-da-retomada-em-2026-12-14). **Alternativa** Providers fictícios em produção, rejeitada porque não garantem isolamento nem habilitam a jornada real.

## Encerramento automático auditado

**Decisão** Registrar um evento por capacidade ativa encerrada, com ação `membership_end` e autor nulo, em savepoint na transação que encerra o vínculo; uma falha recuperável gera aviso após commit, sem impedir o encerramento nem nova tentativa. **Motivo** Preserva motivo, pessoa, igreja e instante sem atribuir uma ação automática a uma pessoa. **Alternativa** Reutilizar `revoke`, rejeitada por ocultar o motivo e confundir a autoria. A migration 004 exige autor não nulo e aceita apenas `grant` e `revoke`; uma nova migration versionada deve atualizar essas restrições e preservar eventos existentes.
