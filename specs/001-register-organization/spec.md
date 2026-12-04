# Feature Specification: Cadastrar a organização

**ORG-001 · P0 · 4 de dezembro de 2026 · Esclarecida para planejamento**

Uma igreja que chega ao Reuniva precisa de uma identificação própria para que as operações administrativas autorizadas possam referenciá-la. Seu rol começa vazio. [Issue #20](https://github.com/MiqueiasGFernandes/reuniva-api/issues/20) · [PRD do piloto](../../docs/prd-piloto-secretaria.md) · [Constituição](../../.specify/memory/constitution.md)

## Clarifications

### Session 2026-12-04

- Q: Quem inicia e conclui o cadastro no piloto? → A: Um representante da igreja inicia e conclui o cadastro pelo Reuniva, sem aprovação manual da equipe.
- Q: Que comprovação o Reuniva deve exigir para que uma pessoa autenticada possa cadastrar uma igreja em nome dela? → A: A pessoa declara que está autorizada a representar a igreja marcando um checkbox de aceite dos termos.
- Q: Quando a organização é considerada cadastrada? → A: Quando possui identificação própria, rol vazio e primeiro administrador designado. Se a designação for interrompida, o cadastro fica pendente.
- Q: Como cadastrar sede e congregações no piloto? → A: A congregação tem cadastro próprio quando administra seu rol e decide quem pode acessá-lo. Nos demais casos, integra a organização da sede.
- Q: O nome da organização precisa ser exclusivo? → A: Não. Organizações distintas podem usar o mesmo nome.
- Q: Quais campos da organização são obrigatórios? → A: Nome, município, UF, e-mail e telefone da organização. São coletados para identificar a organização e possibilitar contato.
- Q: O que o Reuniva deve fazer quando dois pedidos independentes de cadastro informam o mesmo nome, município, UF, e-mail e telefone da igreja? → A: Permitir a conclusão do segundo pedido com identificação própria, sem revelar o cadastro anterior nem conceder acesso a ele.
- Q: A partir de que etapa um cadastro interrompido pode ser retomado, e quem pode retomá-lo? → A: Após a aceitação dos dados e a identificação da organização, somente a pessoa solicitante autenticada na mesma conta pode retomar o cadastro e consultar os dados enviados e a etapa pendente.
- Q: Como o piloto deve tratar a correção do nome, município, UF, e-mail ou telefone depois que o cadastro da igreja estiver concluído? → A: A correção após a conclusão fica para outra entrega.
- Q: Por quanto tempo o Reuniva deve guardar os dados de um cadastro que ficou pendente antes da designação do primeiro administrador? → A: 30 dias a partir da identificação da organização. Ao vencer o prazo, o pedido pendente expira e seus dados cadastrais são excluídos.
- Q: Por quanto tempo devemos guardar o marcador de um pedido vencido? → A: Enquanto a conta existir. O marcador guarda a referência da conta e a chave do pedido para recusar reenvios antigos.
- Q: O que deve acontecer com um cadastro de igreja ainda pendente se a conta que o solicitou for excluída antes da primeira designação? → A: Encerrar o pedido e excluir seus dados cadastrais com a conta, impedindo uma designação tardia.
- Q: Como o representante deve corrigir um dado da igreja que só percebeu estar errado depois de enviar o pedido e antes da primeira designação? → A: A conta solicitante pode corrigir os dados no mesmo pedido pendente, preservando a identificação da organização e o prazo original.

## User Scenarios & Testing

Usar dados sintéticos. A e B representam organizações distintas nos ensaios. Uma congregação constitui uma organização própria quando administra seu rol e decide quem pode acessá-lo.

### User Story 1 - Concluir o primeiro cadastro

O representante da igreja que inicia e conclui o cadastro precisa reconhecer quando a organização está cadastrada e quais informações ainda exigem correção.

1. **Cadastro válido.** Dada uma organização nova, quando os dados são aceitos e o primeiro administrador está designado, a organização concluída pode ser referenciada individualmente. Uma consulta posterior por pessoa habilitada retorna zero membros.
2. **Campo ausente.** Executar cinco tentativas com dados sintéticos, omitindo um campo diferente em cada uma (nome, município, UF, e-mail e telefone). Quem preenche identifica qual informação corrigir e a organização não aparece como cadastrada.
3. **Cadastro autônomo.** Quando o representante atende às condições de cadastro, consegue concluir a operação pelo Reuniva sem intervenção da equipe. Sem autenticação ou sem aceite dos termos, o envio do pedido é recusado.

4. **Designação interrompida.** Após a aceitação dos dados e a identificação da organização, se a designação do primeiro administrador for interrompida, o cadastro permanece pendente. Antes do vencimento e com a mesma conta autenticada, a pessoa solicitante consulta os dados cadastrais que enviou e retoma a etapa pendente com a identificação original. Outra conta tem a retomada recusada sem descobrir a existência do pedido. O cadastro só aparece como concluído após a designação.
5. **Prazo vencido.** Ao completar 30 dias desde a identificação da organização, um pedido que continua pendente vence. Seus dados cadastrais são excluídos, a pessoa solicitante precisa iniciar outro pedido e a designação tardia não conclui o pedido vencido. Um cadastro já concluído e os cadastros de outras organizações permanecem disponíveis para seus usuários autorizados.
6. **Conta excluída.** Quando a conta solicitante é excluída antes da primeira designação, os pedidos pendentes dessa conta são encerrados e seus dados cadastrais são excluídos. Uma tentativa posterior de designação não conclui esses pedidos.
7. **Correção antes da designação.** Antes do vencimento, a pessoa solicitante autenticada na mesma conta pode corrigir os dados enviados. Após validar a correção, o Reuniva mantém a identificação da organização e o prazo original. Outra conta não consegue corrigir os dados nem descobrir a existência do pedido.

### User Story 2 - Reenviar um pedido cuja resposta se perdeu

Quem concluiu um pedido e perdeu a resposta precisa poder repeti-lo com segurança. Dada uma criação bem-sucedida, quando a mesma pessoa autenticada reenvia a solicitação, existe exatamente uma organização correspondente àquela operação, com a identificação original. O reenvio do pedido original não desfaz correções feitas na etapa pendente. Um reenvio por outra conta não confirma a existência do pedido nem concede acesso.

### User Story 3 - Cadastrar outra organização preservando o sigilo

1. **Isolamento.** Dada uma ficha em A, quando B é cadastrada, consultas autorizadas em cada uma retornam respectivamente a ficha original e zero membros. Uma pessoa com autorização só em A não obtém acesso aos dados de B.
2. **Dados coincidentes.** Dado um segundo pedido independente com o mesmo nome, município, UF, e-mail e telefone de A, quando as demais condições são satisfeitas, o pedido conclui o cadastro de B com identificação própria e rol vazio. A pessoa sem vínculo autorizado com A não recebe confirmação da existência de A nem acesso a seu rol, contagem, contatos de responsáveis ou poderes administrativos em A.
3. **Ação administrativa global.** Se o fluxo utilizar tal ação, uma pessoa sem autorização explícita tem a tentativa recusada sem efetivar a mudança. Ao executar a ação autorizada, é possível identificar responsável, ação e momento sem registrar conteúdo pessoal sensível.

4. **Congregação autônoma.** Quando uma congregação mantém seu rol e decide quem pode acessá-lo, recebe cadastro próprio. Uma pessoa autorizada somente na sede não consegue consultar o rol da congregação.
5. **Congregação integrada à sede.** Quando a congregação mantém as fichas, mas a sede decide quem pode acessá-las, a congregação integra a organização da sede. Nesse caso, a quantidade de organizações cadastradas permanece a mesma.

### Edge Cases

Uma resposta perdida depois da conclusão tem resultado definido na história 2. Se houver interrupção antes da aceitação dos dados e da identificação da organização, a pessoa preenche os dados novamente. A coincidência de dados entre pedidos independentes não bloqueia nem mescla os cadastros. O reenvio do mesmo pedido continua sujeito a FR-003.

## Requirements

### Functional Requirements

- **FR-001.** O cadastro só pode ser concluído quando a organização possui identificação própria, inicia com rol vazio e tem seu primeiro administrador designado. A organização concluída pode ser referenciada em operações autorizadas (história 1).
- **FR-002.** O cadastro exige nome, município e UF para identificar a organização e e-mail e telefone para possibilitar contato. A pessoa deve poder identificar cada campo obrigatório ausente. Uma solicitação incompleta não pode ser apresentada como cadastro concluído (história 1).
- **FR-003.** O reenvio da mesma solicitação pela conta autenticada que a enviou deve preservar a identificação e a quantidade de organizações criadas após perda da resposta de sucesso. O reenvio por outra conta deve preservar o sigilo sobre o pedido (história 2).
- **FR-004.** O cadastro deve preservar dados, contagens, vínculos e permissões das demais organizações. Pedidos independentes podem concluir cadastros com identificações próprias mesmo quando os cinco campos obrigatórios coincidem. A coincidência não revela a existência de cadastro anterior nem concede acesso a ele (história 3).
- **FR-005.** Cada ação administrativa global que integrar o fluxo deve exigir autorização explícita e ser rastreável por responsável, ação e momento (história 3).

- **FR-006.** O representante da igreja deve estar autenticado para iniciar e concluir o cadastro pelo Reuniva sem aprovação manual da equipe, declarando que está autorizado a representá-la por meio de um checkbox de aceite dos termos (história 1).

- **FR-007.** A congregação tem cadastro próprio quando administra seu rol e decide quem pode acessá-lo. Na ausência de qualquer uma dessas condições, integra a organização da sede (história 3).

- **FR-008.** Após a aceitação dos dados e a identificação da organização, somente a pessoa solicitante autenticada na mesma conta pode consultar os dados cadastrais que enviou, ver a etapa pendente e retomar o pedido com a identificação original, até o vencimento. A retomada não concede permissões organizacionais. Uma tentativa por outra conta deve preservar o sigilo sobre o pedido (história 1).

- **FR-009.** A solicitação de cadastro ainda pendente vence após 30 dias contados da identificação da organização. No vencimento, os dados cadastrais do pedido pendente devem ser excluídos, e o pedido deixa de poder ser retomado ou concluído. A referência da conta e a chave do pedido vencido são guardadas enquanto a conta existir, para recusar reenvios da mesma solicitação. A pessoa deve iniciar um novo pedido para prosseguir. O vencimento não afeta cadastros concluídos nem outros pedidos (história 1).

- **FR-010.** Excluir a conta solicitante encerra seus pedidos ainda pendentes, exclui os dados cadastrais desses pedidos e impede sua conclusão posterior. Cadastros concluídos e pedidos de outras contas são preservados (história 1).

- **FR-011.** Enquanto o pedido estiver pendente e dentro do prazo, somente a conta solicitante autenticada pode corrigir os cinco dados cadastrais, sujeitos às validações de FR-002. A correção preserva a identificação e a data de vencimento. O reenvio do pedido original preserva a correção. Uma tentativa por outra conta não revela a existência do pedido (histórias 1 e 2).

### Key Entities

**Organização** é a unidade administrativa identificada no Reuniva. **Solicitação de cadastro** é o pedido referente a uma organização, associado à conta da pessoa solicitante que o enviou. **Rol** é a relação de membros daquela organização. Sua contagem inicial permite verificar o isolamento na criação.

## Success Criteria

### Measurable Outcomes

- **SC-001.** No ensaio da primeira organização, antes da primeira designação há zero cadastros concluídos. Após a designação, satisfeitas as demais condições, há uma organização concluída com identificação própria e zero membros. Em cada uma das cinco tentativas de omissão, a pessoa identifica o campo a corrigir e observa zero cadastros concluídos naquela tentativa.
- **SC-002.** Duas apresentações da mesma solicitação, com perda da primeira resposta de sucesso, resultam em uma única organização.
- **SC-003.** No ensaio com A e B, as consultas autorizadas retornam respectivamente um e zero membros. A tentativa indevida revela zero registros privados e concede zero permissões. Em um pedido independente com os cinco campos iguais aos de A, o cadastro de B recebe identificação própria, sem revelar a existência de A nem conceder permissões em A.
- **SC-004.** Para toda ação administrativa global exercitada, a tentativa sem autorização produz zero alterações e a execução autorizada permite identificar responsável, ação e momento.

- **SC-005.** No ensaio de interrupção após a identificação da organização e antes do vencimento, a pessoa solicitante vê os dados enviados e a etapa pendente, retoma o cadastro com a identificação original e conclui uma única organização após a designação. Outra conta não obtém confirmação de que o pedido existe, acesso aos dados nem novas permissões.

- **SC-006.** No ensaio de vencimento, um pedido que continua pendente ao completar 30 dias tem seus dados cadastrais excluídos e resulta em zero cadastros concluídos para o pedido, inclusive após tentativa de retomada, reenvio com a mesma chave ou designação tardia. A remoção da conta elimina seu marcador de pedido vencido. Um cadastro concluído antes do prazo e um pedido pendente ainda dentro do prazo permanecem disponíveis para suas contas autorizadas.
- **SC-007.** Após excluir uma conta com um pedido pendente, os dados cadastrais desse pedido são removidos e uma tentativa posterior de designação resulta em zero cadastros concluídos para ele. Os cadastros concluídos e os pedidos pendentes de outras contas permanecem disponíveis para pessoas autorizadas.
- **SC-008.** Ao corrigir um dado antes da designação, o titular consulta o novo valor com a mesma identificação e a mesma data de vencimento. Reenviar o pedido original mantém o valor corrigido e a quantidade de organizações. Após o vencimento ou a conclusão, a correção por esse fluxo não é aplicada.

## Assumptions

Os perfis usados para conferir o rol e o resultado da primeira designação são condições dos ensaios da ORG-001. A execução da primeira designação administrativa pertence à [ORG-002](https://github.com/MiqueiasGFernandes/reuniva-api/issues/22) e os demais vínculos à [ORG-003](https://github.com/MiqueiasGFernandes/reuniva-api/issues/23).

A edição dos dados cadastrais após a conclusão da organização fica para outra entrega.
