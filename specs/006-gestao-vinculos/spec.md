# Feature Specification: Gestão de vínculos com igrejas

**Created**: 2026-12-11

**Status**: Aprovada pelo responsável em 2026-12-11

**Input**: ORG-003. Convites administrativos com aceite, permissões escolhidas no convite e encerramento de vínculos para sustentar o acesso ao rol.

## Clarifications

### Session 2026-12-11

- A administração autorizada ou a própria pessoa pode encerrar o vínculo, com interrupção imediata dos acessos.
- O último vínculo administrativo só pode ser encerrado quando houver outro administrador ativo na igreja.
- Convite para pessoa com vínculo ativo na mesma igreja tem o envio bloqueado. A administração é informada de que o vínculo já existe e nenhuma permissão é alterada.
- Um novo envio para o mesmo e-mail na mesma igreja substitui o convite pendente anterior, renova o prazo de sete dias e usa as permissões escolhidas no novo envio. Somente o convite mais recente pode ser aceito.

- A administração envia convite e a pessoa aceita para ativar o vínculo.
- O convite é enviado por e-mail e pode alcançar pessoas sem conta. O aceite exige conta autenticada com o e-mail convidado verificado.
- O convite vale sete dias. Após vencer, a administração pode enviar novo convite.
- A administração escolhe no convite as permissões ativadas no aceite.
- Se a pessoa convidante perder a autoridade necessária antes do aceite, o aceite é impedido e exige novo convite autorizado.

## Recorte de entrega confirmado

O responsável limitou a entrega atual ao esquema real de vínculos necessário para desbloquear a T005 de acesso ao rol. As decisões aprovadas sobre convites e encerramento orientam a evolução posterior. O aceite deste marco exige persistência versionada e testes de integridade do vínculo.

## User Scenarios & Testing

### User Story 1 - Convidar e aceitar (P1)

A administração convida uma pessoa por e-mail e escolhe seu acesso à igreja. A pessoa confirma sua participação ao aceitar.

**Motivo da prioridade** — Habilita a participação autorizada na igreja.

**Teste independente** — Convidar uma pessoa com conta e outra sem conta, concluir identificação e aceitar com os e-mails convidados.

**Cenários de aceite**

1. Dado convite válido e autoridade vigente, quando a pessoa aceita com a conta correspondente ao e-mail verificado, o vínculo e as permissões escolhidas entram em vigor juntos.
2. Dada uma pessoa sem conta, quando recebe o convite, ela pode criar sua conta e verificar seu e-mail antes de aceitar.
3. Dado convite vencido ou perda de autoridade da pessoa convidante, quando há tentativa de aceite, nenhum vínculo ou permissão é ativado.
4. Dada conta com outro e-mail, quando tenta aceitar, o convite permanece pendente e nenhum vínculo é ativado.
5. Dado convite pendente, quando a administração envia outro para o mesmo e-mail na mesma igreja, somente o mais recente pode ser aceito, com novo prazo de sete dias e as novas permissões.
6. Dada pessoa com vínculo ativo na igreja, quando a administração tenta convidá-la, o envio é bloqueado, a administração é informada do vínculo existente e todas as permissões permanecem como estavam.

### User Story 2 - Encerrar e restabelecer vínculo (P1)

O encerramento do vínculo interrompe os acessos da pessoa à igreja e preserva o histórico.

**Motivo da prioridade** — Impede uso de permissões após o fim do vínculo.

**Teste independente** — Encerrar um vínculo ativo, tentar consultar e manter o rol e depois estabelecer novo vínculo.

**Cenários de aceite**

1. Dado encerramento autorizado confirmado, a próxima operação protegida é recusada.
2. Dada pessoa que retorna à mesma igreja, o novo vínculo preserva o histórico e exige nova concessão para recuperar permissões anteriores.
3. Dada uma pessoa com vínculo ativo, quando confirma sua saída e há outro administrador ativo caso ela seja administradora, o vínculo é encerrado e seus acessos são interrompidos.
4. Dado o último administrador ativo, quando alguém tenta encerrar seu vínculo, a operação é recusada e o vínculo permanece ativo, inclusive em tentativas simultâneas.

### User Story 3 - Preservar o isolamento entre igrejas (P1)

A administração atua somente nas igrejas onde possui autoridade vigente.

**Teste independente** — Preparar duas igrejas e tentar convidar ou encerrar vínculos na igreja sem autoridade.

**Cenários de aceite**

1. Uma administradora somente de A recebe recusa ao tentar administrar vínculos de B, sem divulgação de informações reservadas de B.

### Edge Cases

- Aceite no instante de vencimento é recusado.
- Repetição de aceite não duplica vínculo ou permissões.
- Encerramento e operação protegida concorrentes preservam a recusa após o encerramento confirmado.
- Aceite do convite substituído é recusado, inclusive quando concorre com o novo envio.
- Convite para pessoa já vinculada tem envio bloqueado e preserva todas as permissões existentes.
- Tentativas simultâneas de encerrar vínculos administrativos devem preservar pelo menos um administrador ativo.

## Requirements

### Functional Requirements

- **FR-001** Somente administração autenticada com autoridade vigente na igreja pode enviar convites e selecionar permissões que está autorizada a conceder.
- **FR-002** O convite identifica igreja, e-mail destinatário, pessoa convidante, permissões escolhidas e vencimento de sete dias após a emissão.
- **FR-003** O aceite exige conta ativa autenticada e titularidade verificada do e-mail destinatário.
- **FR-004** Aceitar convite válido ativa vínculo e permissões conjuntamente. Uma falha impede ativação parcial.
- **FR-005** Revalidar no aceite a autoridade necessária da pessoa convidante. Sua perda impede o aceite e exige novo convite autorizado.
- **FR-006** Convites vencidos são recusados e podem ser sucedidos por novo convite autorizado.
- **FR-007** Repetir um aceite concluído preserva o vínculo e as concessões existentes sem duplicá-los.
- **FR-008** Encerrar um vínculo encerra os acessos de consulta e manutenção nele concedidos e preserva seu histórico.
- **FR-009** O retorno da mesma conta à igreja exige novo vínculo e novas concessões para recuperar acesso.
- **FR-010** Registrar igreja, responsável, pessoa afetada, ação e momento das mudanças, preservando sigilo dos dados das fichas.
- **FR-011** Validar identidade e autoridade na igreja em cada operação administrativa e impedir divulgação indevida entre igrejas.
- **FR-012** A administração com autoridade vigente na igreja pode encerrar vínculos dessa igreja. A própria pessoa pode encerrar seu vínculo. Após a confirmação, seus acessos por esse vínculo são interrompidos imediatamente. O tratamento do último administrador depende de FR-013.
- **FR-013** Impedir o encerramento do último vínculo administrativo da igreja, inclusive por saída voluntária. Exigir outro administrador ativo antes de confirmar o encerramento e preservar essa condição em operações simultâneas.
- **FR-014** Novo envio para o mesmo e-mail na mesma igreja substitui o convite pendente anterior, define novo prazo de sete dias e usa as permissões escolhidas no novo envio. Somente o convite mais recente pode ser aceito.
- **FR-015** Bloquear o envio de convite para pessoa com vínculo ativo na mesma igreja e informar à administração autorizada que o vínculo já existe. A tentativa preserva todas as permissões existentes.

### Key Entities

- **Convite** — Proposta de vínculo a uma igreja com destinatário, autoria, permissões e prazo.
- **Vínculo** — Associação vigente ou encerrada entre conta e igreja, com histórico distinguível em um retorno.
- **Concessão** — Permissão ativada para o vínculo por autorização administrativa.
- **Registro de auditoria** — Evidência de mudanças de vínculo e concessões com autoria e momento.

## Success Criteria

### Measurable Outcomes

- **SC-001** Nos ensaios com e sem conta prévia, 100% dos aceites válidos ativam o vínculo e exatamente as permissões escolhidas.
- **SC-002** Nenhum aceite vencido, de conta incompatível ou sem autoridade vigente ativa vínculo ou permissão.
- **SC-003** Nenhuma operação protegida iniciada após encerramento confirmado usa o acesso anterior.
- **SC-004** Todo retorno preserva o histórico e exige novas concessões para recuperar acesso.
- **SC-005** Nenhuma tentativa entre igrejas modifica vínculos ou revela informações reservadas.
- **SC-006** Todas as tentativas de convidar pessoa já vinculada têm envio bloqueado, informam o vínculo existente e preservam suas permissões.

## Assumptions

- Autenticação existente será reutilizada. Entrega de convite e verificação de e-mail são dependências a planejar.
- A primeira designação administrativa integra o vínculo inicial, conforme ORG-002.
- As concessões e sua auditoria devem ser coordenadas com a especificação de acesso ao rol.
- Os ensaios usam contas, igrejas e e-mails sintéticos.
