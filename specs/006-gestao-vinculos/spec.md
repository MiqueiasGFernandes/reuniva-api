# Feature Specification: Gestão de vínculos com igrejas

**Created**: 2026-12-11

**Status**: Aprovada pelo responsável em 2026-12-11

**Input**: ORG-003. Convites administrativos com aceite, permissões escolhidas no convite e encerramento de vínculos para sustentar o acesso ao rol.

**Issue**: [#23 — Vincular uma pessoa à organização](https://github.com/MiqueiasGFernandes/reuniva-api/issues/23).

## Clarifications

### Session 2026-12-11

- A administração autorizada ou a própria pessoa pode encerrar o vínculo, com interrupção imediata dos acessos.
- O último vínculo administrativo só pode ser encerrado quando houver outro administrador ativo na igreja.
- Convite para pessoa com vínculo ativo na mesma igreja tem o envio bloqueado. A administração é informada de que o vínculo já existe e nenhuma permissão é alterada.
- Um novo envio para o mesmo e-mail na mesma igreja substitui o convite pendente anterior após o provedor aceitar o novo envio, renova o prazo de sete dias e usa as permissões escolhidas no novo envio. Se o provedor falhar, o convite anterior permanece válido até seu prazo original e a administração é informada da falha. Somente o convite vigente pode ser aceito.

- A administração informa diretamente o e-mail do convite, sem consultar diretório de contas. O resultado da emissão não revela se já existe uma conta para o endereço. A pessoa aceita para ativar o vínculo.
- O convite é enviado por e-mail e pode alcançar pessoas sem conta. A pessoa sem conta primeiro cria e verifica sua conta pelo fluxo IAM-006, depois inicia sessão e aceita o convite com o mesmo e-mail verificado.
- O convite vale sete dias. Após vencer, a administração pode enviar novo convite.
- A administração escolhe no convite, de forma independente, as permissões de consulta e manutenção que está autorizada a conceder. Essas permissões são ativadas no aceite.
- Se a pessoa convidante perder a autoridade necessária antes do aceite, o aceite é impedido e exige novo convite autorizado.

### Session 2026-12-15

- Q: Por quanto tempo o Reuniva deve guardar os dados de um convite de vínculo depois que ele for aceito, cancelado, substituído ou vencer? → A: Excluir os dados do convite sete dias após seu encerramento, preservando separadamente a auditoria.

- Q: A administração deve poder cancelar um convite de vínculo antes de ele ser aceito? → A: Sim. Administração autorizada da própria igreja pode cancelá-lo imediatamente.

- Q: O que deve acontecer com o convite anterior quando a administração envia outro para o mesmo e-mail e o provedor de e-mail falha? → A: Manter o convite anterior válido até o provedor aceitar o novo envio, respeitando seu prazo original, e informar a falha à administração.

- Q: Como uma pessoa com conta já existente deve comprovar que controla o e-mail convidado antes de aceitar o vínculo? → A: Usar sessão da conta correspondente e o link recebido no e-mail convidado.

- Q: Como uma pessoa sem conta deve iniciar a criação de acesso ao receber um convite para uma igreja? → A: O convite da igreja oferece o início da criação de conta; após verificar o e-mail e entrar, a pessoa aceita o vínculo.

- Q: Quando a administração convida alguém que já tem conta, qual dado deve identificar o destinatário? → A: Usar o e-mail da conta.
- Q: Quais permissões a administração pode escolher ao enviar um convite de vínculo? → A: Escolher consulta e manutenção separadamente, conforme sua autoridade.
- Q: Uma pessoa sem conta deve aceitar o convite de vínculo antes ou depois de criar e verificar sua conta? → A: Criar e verificar a conta, depois entrar e aceitar o convite.
- Q: Como a administração deve informar o e-mail da pessoa convidada sem consultar um diretório de contas? → A: Digitar o e-mail e não revelar se já existe uma conta.
- Q: O que o Reuniva deve fazer se o provedor aceitar o reenvio, mas a aplicação falhar antes de efetivar a troca dos convites? → A: Retomar a mesma troca. Até sua efetivação, manter o convite anterior no prazo original. Se a troca for irrecuperável, informar à administração que é preciso reenviar.

## Recorte de entrega confirmado

O marco anterior entregou o esquema de vínculos para desbloquear a T005 de acesso ao rol. A evolução atual abrange as histórias de convite, aceite e encerramento descritas abaixo. A conclusão da migration não representa o aceite integral da ORG-003.

## User Scenarios & Testing

### User Story 1 - Convidar e aceitar (P1)

A administração convida uma pessoa por e-mail e escolhe seu acesso à igreja. A pessoa confirma sua participação ao aceitar.

**Motivo da prioridade** — Habilita a participação autorizada na igreja.

**Teste independente** — Convidar uma pessoa com conta e outra sem conta, concluir identificação e aceitar com os e-mails convidados.

**Cenários de aceite**

1. Dado convite válido e autoridade vigente, quando a pessoa aceita com a conta correspondente ao e-mail verificado, o vínculo e as permissões escolhidas entram em vigor juntos.
2. Dada uma pessoa sem conta, o convite da igreja oferece o início da criação de conta pelo IAM-006. Ela cria e verifica sua conta, inicia sessão e então aceita o convite usando o mesmo e-mail verificado.
3. Dado convite vencido ou perda de autoridade da pessoa convidante, quando há tentativa de aceite, nenhum vínculo ou permissão é ativado.
4. Dada conta com outro e-mail, ou ausência do link recebido no endereço convidado, quando há tentativa de aceite, o convite permanece pendente e nenhum vínculo é ativado.
5. Dado convite pendente, quando o provedor aceita o reenvio para o mesmo e-mail na mesma igreja e o Reuniva efetiva a troca, somente o novo convite pode ser aceito, com novo prazo de sete dias e as novas permissões.
6. Dada pessoa com vínculo ativo na igreja, quando a administração tenta convidá-la, o envio é bloqueado, a administração é informada do vínculo existente e todas as permissões permanecem como estavam.
7. Dado convite pendente, a administração autorizada da própria igreja pode cancelá-lo. Após a confirmação, o link não ativa vínculo ou permissões, inclusive em disputa com aceite.
8. Se o provedor aceitar o reenvio e a troca falhar localmente, o link anterior permanece utilizável dentro do prazo original e o novo fica indisponível até a efetivação. A retomada conclui a mesma troca. Se a troca for irrecuperável, a administração recebe orientação para reenviar e o novo link permanece indisponível.
9. Sete dias após aceite, cancelamento, substituição ou vencimento, os dados do convite são excluídos e a auditoria permanece. Uma tentativa de aceite após a exclusão é recusada.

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

- Aceite no instante de vencimento é recusado. Convite cancelado não pode ser aceito, inclusive quando cancelamento e aceite ocorrem concorrentemente após confirmação do cancelamento.
- Repetição de aceite não duplica vínculo ou permissões nem restaura acesso revogado. Após a exclusão do convite, o aceite é recusado.
- Encerramento e operação protegida concorrentes preservam a recusa após o encerramento confirmado.
- Aceite do convite substituído é recusado, inclusive quando concorre com o novo envio. Falha do provedor preserva o convite anterior até seu prazo original e informa a administração.
- Convite para pessoa já vinculada tem envio bloqueado e preserva todas as permissões existentes.
- Tentativas simultâneas de encerrar vínculos administrativos devem preservar pelo menos um administrador ativo.

## Requirements

### Functional Requirements

- **FR-001** Somente administração autenticada com autoridade vigente na igreja pode enviar convites e selecionar permissões que está autorizada a conceder. O e-mail é informado diretamente pela administração, sem consulta a diretório de contas, e a resposta de emissão não revela se o endereço possui conta.
- **FR-002** O convite identifica igreja, e-mail da conta destinatária, pessoa convidante, permissões independentes de consulta e manutenção escolhidas e autorizadas pela pessoa convidante, e vencimento de sete dias após a emissão.
- **FR-003** O aceite exige conta ativa autenticada com o mesmo e-mail destinatário e apresentação do link do convite recebido nesse endereço, comprovando seu controle no aceite. O convite da igreja oferece à pessoa sem conta o início da criação de conta pelo IAM-006. Ela deve concluir a criação e verificação e iniciar sessão antes de aceitar o vínculo.
- **FR-004** Aceitar convite válido ativa vínculo e somente as permissões escolhidas e autorizadas de consulta e manutenção conjuntamente. Uma falha impede ativação parcial.
- **FR-005** Revalidar no aceite a autoridade necessária da pessoa convidante. Sua perda impede o aceite e exige novo convite autorizado.
- **FR-006** Convites vencidos são recusados e podem ser sucedidos por novo convite autorizado.
- **FR-007** Repetir um aceite concluído durante a retenção do convite preserva o vínculo e as concessões existentes sem duplicá-los ou restaurar acesso revogado. Após a exclusão do convite, a tentativa é recusada sem criar vínculo ou concessões.
- **FR-008** Encerrar um vínculo encerra os acessos de consulta e manutenção nele concedidos e preserva seu histórico.
- **FR-009** O retorno da mesma conta à igreja exige novo vínculo e novas concessões para recuperar acesso.
- **FR-010** Registrar igreja, responsável, pessoa afetada, ação e momento das mudanças, preservando sigilo dos dados das fichas.
- **FR-011** Validar identidade e autoridade na igreja em cada operação administrativa e impedir divulgação indevida entre igrejas.
- **FR-012** A administração com autoridade vigente na igreja pode encerrar vínculos dessa igreja. A própria pessoa pode encerrar seu vínculo. Após a confirmação, seus acessos por esse vínculo são interrompidos imediatamente. O tratamento do último administrador depende de FR-013.
- **FR-013** Impedir o encerramento do último vínculo administrativo da igreja, inclusive por saída voluntária. Exigir outro administrador ativo antes de confirmar o encerramento e preservar essa condição em operações simultâneas.
- **FR-014** Novo envio para o mesmo e-mail na mesma igreja substitui o convite pendente anterior quando o provedor aceita o novo envio e o Reuniva efetiva a troca, define novo prazo de sete dias e usa as permissões escolhidas no novo envio. Se o provedor falhar, o convite anterior permanece válido até seu prazo original e a administração é informada da falha. Se a efetivação falhar após o aceite do provedor, o Reuniva retoma a mesma troca. Até a efetivação, o convite anterior conserva seu prazo original e o novo fica indisponível. Se a troca for irrecuperável, o novo permanece indisponível e a administração recebe orientação para reenviar. Somente o convite vigente pode ser aceito.
- **FR-015** Bloquear o envio de convite para pessoa com vínculo ativo na mesma igreja e informar à administração autorizada que o vínculo já existe. A tentativa preserva todas as permissões existentes.

- **FR-016** A administração autenticada e autorizada na própria igreja pode cancelar convite pendente. Após a confirmação do cancelamento, seu link não pode ativar vínculo ou permissões.

- **FR-017** Excluir os dados do convite sete dias após aceite, cancelamento, substituição ou vencimento. Preservar separadamente os registros de auditoria.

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
