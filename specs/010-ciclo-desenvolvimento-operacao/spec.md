# Feature Specification: Ciclo de Desenvolvimento e Operação

**Feature Branch**: `feature/29-devx-001-ciclo-desenvolvimento-operacao`

**Created**: 2026-12-15

**Status**: Validada para execução pela instrução do responsável de executar o fluxo com verificações autônomas

**Input**: Issue [#29 — Documentar o ciclo de desenvolvimento e operação](https://github.com/MiqueiasGFernandes/reuniva-api/issues/29), aberta e consultada em 2026-12-15. Sem labels, comentários ou dependências registradas. Critérios de aceite originais preservados abaixo como requisitos.

## User Scenarios & Testing

### User Story 1 — Conduzir uma feature da Issue ao deployment (Priority: P1)

A pessoa responsável consulta o backlog atual, escolhe uma Issue respeitando prioridade e dependências, concebe a mudança a partir de seus critérios de aceite e conduz o trabalho pela branch própria até confirmar qual revisão chegou ao ambiente Render.

**Why this priority**: Esta sequência organiza o trabalho de produto e engenharia numa única trilha verificável e reduz o risco de desenvolver trabalho bloqueado, misturar Issues ou confundir o código aprovado com o código implantado.

**Independent Test**: Uma pessoa percorre o guia usando uma Issue sintética ou real, identifica a fonte da Issue, os gates de aprovação, a branch e os comandos de validação; em seguida consegue localizar o merge gate e o deployment correspondente à revisão mesclada.

**Acceptance Scenarios**:

1. **Given** Issues abertas com prioridades e dependências diferentes, **When** a pessoa seleciona o próximo trabalho, **Then** usa a ordem de prioridade e sequência já documentada, respeitando bloqueios e sem usar uma lista paralela.
2. **Given** uma Issue selecionada, **When** a pessoa inicia a concepção, **Then** consulta a descrição, critérios, estado, dependências e relações atuais e os rastreia na spec, plano e tarefas, cumprindo as verificações definidas e aguardando aprovação humana quando exigida.
3. **Given** uma Issue pronta para implementação, **When** a pessoa prepara e publica a alteração, **Then** usa a branch própria baseada em `main`, mensagens Conventional Commits, validação local aplicável e push para acompanhar o `merge-gate`.
4. **Given** um pull request aprovado e integrado em `main`, **When** o deployment correspondente termina, **Then** a pessoa confirma o estado terminal e identifica a revisão implantada no Render, seguindo uma checagem HTTP não mutável quando existir uma rota apropriada.

### User Story 2 — Diagnosticar uma falha sem expor dados protegidos (Priority: P2)

Quando build, merge gate, inicialização, disponibilidade HTTP ou persistência falha, a pessoa responsável usa evidências e passos de reprodução para localizar a etapa afetada, registra o diagnóstico e retoma o ciclo a partir da causa identificada.

**Why this priority**: O troubleshooting torna o ciclo utilizável quando a automação encontra falhas e reduz tentativas de deploy sem evidência.

**Independent Test**: Revisar o procedimento contra cenários de falha de CI e de deploy; cada cenário indica onde obter a evidência, como correlacioná-la com a revisão/solicitação e o que registrar sem incluir segredos ou dados pessoais.

**Acceptance Scenarios**:

1. **Given** um `merge-gate` vermelho, **When** a pessoa investiga, **Then** identifica o job e etapa que falhou, consulta logs e artefatos disponíveis e reproduz o comando local correspondente antes de corrigir.
2. **Given** um deployment Render com falha ou ainda em andamento, **When** a pessoa investiga, **Then** identifica serviço e revisão do deploy, diferencia logs de build dos de runtime e só considera a verificação concluída após estado terminal e sinal de saúde conhecido.
3. **Given** logs que podem conter informação sensível, **When** a pessoa compartilha diagnóstico, **Then** remove credenciais, tokens, dados pessoais e conteúdo de cadastros e utiliza `X-Request-Id` para correlação quando disponível.

### Edge Cases

- A Issue de maior prioridade está bloqueada por dependência; o fluxo deve indicar como seguir o grafo de dependências sem ultrapassar o bloqueio.
- Uma Issue não contém critérios de aceite suficientes ou precisa de decisão do responsável; o fluxo deve registrar a questão e aguardar a decisão antes de criar trabalho dependente.
- O push dispara múltiplas execuções do merge gate; a pessoa precisa distinguir a execução da branch e revisão atuais das execuções canceladas ou obsoletas.
- O deployment ainda está em andamento ou falha; isso não pode ser apresentado como deployment concluído.
- A API não possui atualmente uma rota de saúde dedicada; o procedimento não pode inventar uma nem tratar uma rota mutável como health check. Se não houver rota segura já existente, registrar a limitação do sinal HTTP e propor instrumentation numa Issue separada.
- Não há acesso ao Render ou ao GitHub Actions no contexto de trabalho; a pessoa deve identificar o acesso ausente e não declarar evidência que não observou.

## Requirements

### Functional Requirements

- **FR-001**: O guia MUST identificar as Issues abertas do GitHub como fonte de verdade do backlog e explicar a ordenação por prioridade, sequência da feature e dependências conforme `docs/desenvolvimento.md`.
- **FR-002**: O fluxo MUST começar pela descrição e critérios atuais da Issue, incluindo estado, labels, dependências, comentários e relações com PRs; cada critério MUST ser rastreado sem ampliar escopo implicitamente.
- **FR-003**: O fluxo MUST orientar a concepção e execução dos gates atuais do Spec Kit: spec validada antes de plano, plano validado antes de tasks e tasks antes da implementação. A skill preserva aprovações explícitas exigidas e consulta o responsável em decisões materiais.
- **FR-004**: Cada Issue MUST permanecer em uma spec e branch próprias no padrão `feature/<numero>-<slug>`, derivada de `main`; dependências MUST ser implementadas na ordem aprovada.
- **FR-005**: O guia MUST definir o formato Conventional Commits e explicar quando validar localmente, como fazer push e como identificar o `merge-gate` aplicável à revisão atual.
- **FR-006**: O fluxo MUST explicar como abrir e acompanhar um pull request para `main`, validar o gate exigido pela ponta atualizada e verificar o deployment disparado pelo merge em `main` no Render.
- **FR-007**: A verificação de deployment MUST distinguir estados em andamento, terminais com sucesso e falha, identificar a revisão/commit implantado e indicar um sinal de saúde observável sem assumir uma rota que não existe.
- **FR-008**: O troubleshooting MUST cobrir falhas de CI/build, deploy, inicialização, disponibilidade HTTP e conexão/persistência do PostgreSQL, apontando as evidências pertinentes e o próximo passo de reprodução ou escalonamento.
- **FR-009**: Relatórios e procedimentos MUST excluir segredos, credenciais, tokens, cookies, dados pessoais e conteúdo de cadastros; MUST usar o identificador de requisição para correlacionar logs quando aplicável.
- **FR-010**: A documentação MUST complementar `docs/desenvolvimento.md` e `docs/guia-harness.md`, apontar para comandos e regras existentes e MUST NOT criar backlog paralelo, duplicar procedimentos já mantidos ou mudar configuração de produção.
- **FR-011**: Lacunas que dependam de alteração de código, infraestrutura, configuração do Render ou política GitHub MUST ser registradas como trabalho separado, sem serem implementadas implicitamente nesta entrega.

### Issue #29 acceptance criteria traceability

| Critério original da Issue #29 | Requisitos |
|---|---|
| O guia explica como consultar as Issues abertas e dependências, ordenando por prioridade e sequência do identificador da feature conforme `docs/desenvolvimento.md`, sem usar código ou uma lista paralela como fonte de verdade. | FR-001, FR-002 |
| O fluxo começa pela Issue e critérios de aceite atuais, registra decisões e segue os gates já definidos para spec, plano e tasks; não inicia etapa dependente sem aprovação exigida. | FR-002, FR-003 |
| O guia explica a convenção de branch por número e slug da Issue, baseada em `main`, e mantém uma branch por Issue. | FR-004 |
| O guia define Conventional Commits para mensagens de commit, orienta validação local antes do push e explica como acompanhar o merge gate da branch. | FR-005 |
| O guia explica como identificar e acompanhar o deployment do Render disparado após merge em `main`, confirmando o estado terminal do deploy e verificando a aplicação implantada. | FR-006, FR-007 |
| O fluxo aponta como investigar falhas de CI, build, deploy, inicialização, saúde e persistência usando evidências adequadas, e como registrar causa, correção e reprodução. | FR-008 |
| Os procedimentos evitam registrar ou compartilhar segredos, credenciais, tokens, dados pessoais ou conteúdo de cadastros em comandos, logs e relatórios. | FR-009 |
| O guia complementa `docs/desenvolvimento.md` e `docs/guia-harness.md`, aponta para os comandos já existentes e não duplica o backlog nem redefine as regras aprovadas. | FR-010, FR-011 |

## Key Entities

- **Issue**: registro de backlog que contém prioridade, critérios de aceite, estado e dependências; fonte de verdade de produto e Tasklog.
- **Feature branch**: linha de trabalho vinculada a uma Issue, contendo sua spec, plano, tarefas e commits.
- **Pull request**: revisão e integração da branch em `main`, vinculada à Issue correspondente.
- **Deployment**: execução de publicação no Render associada a um commit e a um estado de execução.
- **Evidence record**: referência segura a execução, logs, revisão e comando de reprodução que sustentam um diagnóstico.

## Success Criteria

### Measurable Outcomes

- **SC-001**: Todos os oito critérios de aceite originais da Issue #29 têm mapeamento explícito para requisitos e seções do guia.
- **SC-002**: Uma revisão documental consegue seguir a trilha Issue → decisão/spec/plano/tasks → branch/commits/push → merge gate/PR → deployment, sem transições sem dono ou fonte de verdade não identificada.
- **SC-003**: Os cenários de falha descritos permitem apontar uma fonte de evidência e um passo de reprodução ou escalonamento sem incluir valores secretos ou dados pessoais no relatório.
- **SC-004**: O guia diferencia claramente confirmação do estado do deployment e confirmação da saúde HTTP da aplicação, identificando explicitamente qualquer sinal ainda indisponível no projeto.

## Assumptions

- O trabalho desta Issue é documental; não adiciona código, automação, dependências nem configuração no GitHub ou Render.
- GitHub Issues permanecem a fonte de verdade do backlog, conforme a política existente.
- O merge em `main` continua disparando deployment no Render, conforme documentado; acesso e detalhes operacionais do serviço são configurados fora deste repositório.
- Não existe rota de saúde dedicada no código atual; a documentação deve preservar esse limite até que uma Issue própria aprove a instrumentation necessária.
- Decisões de produto e UX surgidas no ciclo usam as skills locais pertinentes e permanecem vinculadas à Issue.

## Decisões de Clarify

- Prioridade segue as regras vigentes do backlog e o grafo de dependências. A Issue #29 é a primeira entrega deste harness por aderência ao pedido.
- A pessoa operadora precisa saber qual ação tomar diante de falha sem examinar múltiplos procedimentos. A hipótese Lean UX é verificável seguindo as etapas com uma Issue real e identificando a evidência que permite avançar.
- A skill conduz as verificações autônomas. O executor interativo permanece disponível para uso manual. Revisões explícitas requeridas preservam sua autoridade.
