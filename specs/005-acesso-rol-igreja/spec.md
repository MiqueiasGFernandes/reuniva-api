# Feature Specification: Acesso ao rol da igreja

**Criada em** 2026-12-08 · **Estado** Proposta para aprovação

**Objetivo** — A administração autoriza a secretaria a cadastrar e corrigir fichas do rol da própria igreja. [PRD do piloto da secretaria](../../docs/prd-piloto-secretaria.md#requisitos-e-critérios-de-aceite)

## Clarifications

### Session 2026-12-08

- Q: Quais fichas da igreja a pessoa autorizada pode corrigir? → A: Todas as fichas da igreja, inclusive as cadastradas por outra pessoa.
- Q: A administração também pode retirar a permissão concedida? → A: Sim, uma pessoa autorizada pode conceder e retirar a permissão.
- Q: Após a retirada da manutenção, a pessoa ainda pode consultar o rol? → A: Somente se tiver uma permissão de consulta concedida.
- Q: A permissão de manutenção inclui consulta às fichas? → A: Sim, enquanto estiver ativa.
- Q: A manutenção anterior volta a valer quando a pessoa volta a ser vinculada à igreja? → A: Não. Uma pessoa autorizada deve conceder novamente a manutenção.
- Q: A consulta anterior volta a valer quando a pessoa volta a ser vinculada à igreja? → A: Não. Uma pessoa autorizada deve conceder novamente a consulta.

## User Scenarios & Testing

### User Story 1 - Autorizar a secretaria (P1)

A administração da igreja A precisa delegar a manutenção do rol e poder identificar depois quem a autorizou.

**Cenário de aceite.** Dadas uma administradora autorizada e uma secretária vinculadas à igreja A, quando a administradora concede a permissão, a secretária consegue cadastrar uma ficha fictícia e corrigir outra já existente em A. A administradora da igreja A consulta o histórico de A e consegue identificar a administradora, a concessão e o momento em que ocorreu, sem encontrar conteúdo pessoal das fichas.

**Cenário de retirada.** Dada uma secretária com permissão de manutenção em A, quando uma administradora autorizada a retira, a próxima tentativa da secretária de cadastrar ou corrigir uma ficha em A é recusada. Ela só pode continuar consultando o rol se possuir permissão de consulta concedida. A auditoria identifica a igreja, quem retirou, quem perdeu a permissão, a ação e o momento.

### User Story 2 - Preservar o acesso de consulta (P1)

A liderança pode consultar o rol com os campos que lhe são permitidos.

**Cenário de aceite.** Dada uma pessoa com acesso apenas de consulta em A, ela consegue ler a relação. Ao tentar cadastrar, corrigir ou conceder manutenção a si ou a outra pessoa, recebe uma recusa. As fichas e as permissões permanecem como estavam.

### User Story 3 - Restringir o acesso à igreja autorizada (P1)

A igreja B precisa manter seu rol reservado mesmo quando outra igreja concede acesso à própria secretaria.

**Cenário de aceite.** Dada uma secretária autorizada apenas em A, suas tentativas de cadastrar ou corrigir em B são recusadas. Buscar, listar ou abrir diretamente uma ficha de B não revela dados, contagens nem a existência da ficha.

### Edge Cases

- Uma administradora autorizada apenas em A tenta conceder manutenção em B ou concedê-la em A a uma pessoa sem vínculo com A. Nenhuma permissão é concedida.
- Se a permissão foi revogada ou o vínculo deixou de valer durante uma sessão, a próxima tentativa de cadastro ou correção é recusada.
- Se o vínculo terminar e depois for restabelecido, a manutenção anterior não volta a valer. A pessoa só pode voltar a manter o rol após uma nova concessão autorizada.
- Se o vínculo terminar e depois for restabelecido, a consulta anterior também não volta a valer. A consulta requer nova concessão de consulta ou de manutenção.

## Requirements

### Functional Requirements

- **FR-001** Somente uma pessoa identificada, vinculada à igreja e autorizada a administrar o acesso ao rol pode conceder ou retirar a permissão de manutenção de outra pessoa vinculada àquela igreja.
- **FR-002** A permissão de manutenção habilita consulta, cadastro e correção de todas as fichas do rol da igreja concedente, inclusive fichas cadastradas por outra pessoa. Ela não confere autoridade para delegar acesso.
- **FR-003** Em cada operação, considerar a identidade, o vínculo e a permissão vigentes na igreja da ficha. Consulta isolada permite leitura dos campos autorizados e impede cadastro, correção e concessão.
- **FR-004** Impedir alterações e divulgação de dados, contagens ou existência de fichas de igrejas às quais a pessoa não tem acesso.
- **FR-005** Cada concessão ou retirada efetivada deve deixar um registro que identifique a igreja, quem realizou a ação, a pessoa afetada, a ação e o momento, sem copiar dados pessoais das fichas. O administrador com vínculo ativo pode consultar o histórico da própria igreja. Permissões de consulta ou manutenção do rol, por si só, não autorizam essa consulta.
- **FR-006** Após a retirada da permissão de manutenção, a consulta ao rol exige uma permissão de consulta concedida para a mesma igreja.
- **FR-007** O término do vínculo encerra a autorização de manutenção. Seu restabelecimento exige nova concessão, mesmo que a pessoa volte a ter vínculo com a mesma igreja.
- **FR-008** O término do vínculo encerra a permissão de consulta. Um novo vínculo com a mesma igreja exige nova concessão de consulta ou manutenção para permitir a leitura do rol.

### Key Entities

O vínculo associa uma pessoa a uma igreja. A concessão autoriza essa pessoa a manter as fichas do rol daquela igreja até a retirada da permissão ou a perda do vínculo. O registro de auditoria permite à administração reconstruir a concessão e a retirada.

## Success Criteria

### Measurable Outcomes

- **SC-001** Após a concessão, a secretaria conclui as duas tarefas do ensaio em A e a auditoria permite reconstruir 100% das concessões e retiradas pelos cinco elementos de FR-005.
- **SC-002** No cenário de consulta, a leitura autorizada funciona e nenhuma das quatro tentativas de escrita ou concessão altera fichas ou permissões.
- **SC-003** Nos ensaios entre igrejas, nenhuma tentativa altera o rol ou as permissões de B e nenhuma consulta revela se B possui fichas.
- **SC-004** Após revogação ou perda de vínculo, zero cadastros ou correções são aceitos com base na autorização anterior.

## Assumptions

As pessoas do ensaio já têm identidade e vínculo definidos. A especificação trata da autorização para manter fichas. Campos da ficha, migração de planilhas e regras de admissão de membros pertencem às respectivas funcionalidades do piloto. Os ensaios usam dados fictícios.
