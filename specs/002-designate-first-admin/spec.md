# Feature Specification: Designar o primeiro administrador da igreja

**ORG-002 · P0 · 7 de dezembro de 2026 · Especificação aprovada pelo responsável em 2026-12-14**

Ao concluir o cadastro de uma igreja, alguém precisa poder dar acesso à secretaria pela primeira vez. A pessoa responsável deve saber qual igreja passará a administrar e que ações poderá autorizar. [Issue #22](https://github.com/MiqueiasGFernandes/reuniva-api/issues/22)

## Clarifications

### Session 2026-12-07

- Q: No piloto, quem pode assumir a primeira administração da igreja e em que momento os poderes passam a valer? → A: Somente quem abriu o pedido pode assumir, ao confirmar explicitamente a primeira administração na mesma conta autenticada.

### Session 2026-12-14

- Q: Quem poderá consultar a auditoria da primeira designação administrativa de uma igreja? → A: Administração com vínculo ativo na própria igreja, seguindo a regra da auditoria de concessões do rol.

## User Scenarios & Testing

### User Story 1 — Dar o primeiro acesso à secretaria (P1)

A igreja A tem um pedido de cadastro válido e ainda aguarda a primeira designação. O representante que abriu o pedido já se identificou e declarou estar autorizado a representar a igreja.

1. A pessoa solicitante autenticada identifica a igreja A, conhece os poderes e confirma explicitamente que assume a primeira administração. Ela conclui o primeiro acesso sem depender de um administrador anterior. O cadastro passa a concluído e a igreja tem um primeiro administrador.
2. No ensaio integrado, a pessoa designada autoriza uma conta já vinculada a manter o rol de A usando a rota real de concessão. A auditoria da concessão identifica a pessoa designada como autora e a conta destinatária. O vínculo da conta destinatária pode ser preparado no teste; o CRUD de fichas e o fluxo real de vínculos não fazem parte desta entrega.
3. Antes de concluir a designação, a pessoa destinatária ainda não pode fazer essa concessão. Se o processo for interrompido, a conta que abriu o pedido consegue identificar a etapa pendente e retomá-la dentro do prazo original.

### User Story 2 — Preservar a autoridade da igreja (P1)

Usar duas igrejas fictícias, A e B. Cada cenário pode ser ensaiado separadamente.

1. Uma pessoa autenticada sem autorização inicial, uma pessoa do rol e um administrador de B tentam assumir A. Cada tentativa é recusada sem revelar se A existe ou quem a administra.
2. A resposta a uma designação bem-sucedida se perde. A repetição pela mesma pessoa resulta em uma única designação e preserva a identidade de quem recebeu os poderes.
3. Duas tentativas simultâneas para o mesmo pedido envolvem contas diferentes. Somente a conta solicitante pode receber a autoridade, mediante confirmação explícita. A ordem de chegada não autoriza outra conta.
4. Uma igreja que já teve primeiro administrador perde seu último acesso administrativo. Tentar a primeira designação novamente mantém o histórico e não habilita outra pessoa.

### Edge Cases

- A consulta à auditoria é recusada para administração somente de outra igreja, vínculo administrativo encerrado e pessoas apenas com consulta ou manutenção do rol, sem revelar o histórico da igreja.

- Ao atingir 30 dias da identificação de uma igreja ainda pendente, ou após a exclusão da conta solicitante durante a pendência, a designação tardia não concede autoridade.
- Dois pedidos independentes podem conter dados cadastrais idênticos. O primeiro acesso de cada pedido vale exclusivamente para a organização correspondente.

## Requirements

### Functional Requirements

- **FR-001.** Para a primeira designação, exigir cadastro pendente válido e confirmação explícita da primeira administração pela conta solicitante autenticada, após apresentar a igreja e os poderes iniciais. A própria conta solicitante recebe os poderes no momento da confirmação.
- **FR-002.** Concluir o cadastro e habilitar a primeira administração como um único resultado para a igreja. Enquanto faltar uma condição, manter o pedido válido retomável pela conta solicitante e a autoridade inativa.
- **FR-003.** Limitar a autoridade inicial à igreja designada. No ensaio do piloto, ela permite administrar os vínculos e conceder as permissões de manutenção e consulta do rol. A leitura ou edição de fichas exige permissão própria.
- **FR-004.** Preservar uma única primeira designação por organização em reenvios e disputas. Uma vez efetivada, encerrar o caminho de primeira designação inclusive se o acesso administrativo for revogado depois.
- **FR-005.** Recusar tentativas sem autorização, preservando o sigilo sobre outras igrejas, responsáveis e fichas.
- **FR-006.** Permitir somente à administração autenticada com vínculo ativo na própria igreja consultar a auditoria da primeira designação e identificar quem autorizou, quem recebeu os poderes, a igreja, a ação e o momento. Permissões de consulta ou manutenção do rol, por si só, não autorizam essa consulta. Os registros dessa designação devem dispensar o conteúdo das fichas do rol.

### Key Entities

- **Pedido de cadastro da igreja.** Identifica a organização, a conta solicitante, o prazo e a situação do primeiro acesso.
- **Primeira designação.** Relaciona a organização, quem autorizou e quem recebeu poderes, com o momento da efetivação. Esse histórico distingue uma igreja nova de outra que perdeu o acesso.
- **Permissão da secretaria ou da liderança.** Concessão posterior feita por quem administra a igreja. Cada concessão identifica seu próprio responsável.

## Success Criteria

### Measurable Outcomes

- **SC-001.** Em um ensaio com dados fictícios, o primeiro administrador consegue identificar sua igreja e conceder manutenção a outra conta já vinculada. A concessão real é registrada com a igreja, a pessoa designada como autora, a conta destinatária, a capacidade e o instante. Não é necessário cadastrar uma ficha para comprovar ORG-002.
- **SC-002.** Nas três tentativas indevidas da história 2, há zero concessões e nenhuma revelação sobre A. Quem recebeu poderes em A continua sem poder conceder acesso em B.
- **SC-003.** No reenvio após sucesso há exatamente uma primeira designação. Em disputa, há no máximo uma, concedida somente à conta solicitante após sua confirmação explícita. Em pedido vencido, encerrado por exclusão da conta ou de igreja já administrada, há zero novas designações.
- **SC-004.** Em cada designação efetivada no ensaio, a pessoa que revisa a auditoria consegue identificar a igreja, as duas partes e o momento, inclusive quando a mesma pessoa autoriza e recebe a designação.

## Assumptions

- O piloto segue o cadastro autônomo aprovado para a ORG-001. A mesma conta pode retomar seu pedido pendente dentro do prazo. [Especificação do cadastro](../001-register-organization/spec.md)
- O escopo proposto para os poderes iniciais é o mínimo descrito em FR-003. A identidade vem da [#21](https://github.com/MiqueiasGFernandes/reuniva-api/issues/21). As concessões usadas para demonstrar o resultado pertencem à [#3](https://github.com/MiqueiasGFernandes/reuniva-api/issues/3) e à [#4](https://github.com/MiqueiasGFernandes/reuniva-api/issues/4). A [#5](https://github.com/MiqueiasGFernandes/reuniva-api/issues/5) cobre revogação. Recuperar a administração de uma igreja já cadastrada é outra jornada.
