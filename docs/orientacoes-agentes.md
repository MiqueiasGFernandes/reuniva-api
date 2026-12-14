# Orientações para agentes

O Reuniva é um SaaS multi-tenant de gestão eclesiástica. Antes de alterar um comportamento,
consulte a [Constituição](../.specify/memory/constitution.md), a especificação da funcionalidade
e os componentes afetados. Use os termos do domínio na conversa e na especificação.
Escreva código, identificadores e contratos técnicos em inglês.
Se uma leitura integral for bloqueada e `rtk bulk-read` estiver indisponível, leia o arquivo
em trechos com `sed`, incluindo todas as seções pertinentes à tarefa.

Para localizar arquivos de código, consulte primeiro o MCP CodeGraph com
`codegraph_symbol_search` e use o caminho retornado. Use `rg --files` para
nomes de arquivo, caminhos fora do índice ou quando o MCP estiver indisponível.

## Decisões com o responsável pelo projeto

- Avalie criticamente as propostas, inclusive as do responsável. Ao escolher uma especialidade
  ou etapa de processo, verifique o que ela acrescenta à decisão ou à entrega. Se identificar
  uma premissa frágil, uma perspectiva ausente ou trabalho redundante, explique o impacto
  com base nas evidências disponíveis e faça uma pergunta concreta para orientar a decisão.
- Antes de escolher uma nova dependência, discuta as alternativas com o responsável.
  Inclua o uso dos recursos existentes quando essa opção for viável.
- Consulte o responsável sempre que houver dúvida ou ambiguidade sobre um risco ou
  outra questão importante, como escopo, regra de negócio, segurança, dados, arquitetura ou custo.
- Explique o que precisa ser decidido, as alternativas viáveis e suas consequências.
  Apresente sua recomendação e o motivo, inclusive quando discordar. A decisão final cabe
  ao responsável. Aguarde sua confirmação explícita
  antes de executar qualquer etapa que dependa da decisão. O silêncio não constitui aprovação.
- Registre a decisão confirmada na especificação ou no plano correspondente.
- Siga sem nova consulta quando a decisão aplicável já estiver registrada ou quando a escolha
  for reversível e não alterar uma regra de negócio, risco ou custo relevante. Faça trabalho
  independente enquanto aguarda uma decisão necessária.

## Skills por especialidade

Leia o `SKILL.md` da skill escolhida e aplique suas instruções ao escopo solicitado.
Se ela não aparecer na sessão, abra o arquivo local pelo link ou em
`.agents/skills/<nome>/SKILL.md`. Para localizar outra especialidade, filtre os nomes
com `rg --files .agents/skills -g SKILL.md | rg -i '<termo>'` e confira a descrição
das candidatas. Carregue outra skill apenas quando a próxima etapa exigir.

| Objetivo atual | Como proceder |
| --- | --- |
| Iniciar ou retomar uma feature | Confira a [Issue](#conferência-de-issues-e-escopo) e siga a [etapa aplicável do Spec Kit](#da-especificação-à-implementação). |
| Esclarecer requisito ou obter decisão relevante | Siga [speckit-clarify](../.agents/skills/speckit-clarify/SKILL.md) e registre a resposta antes de avançar. |
| Avaliar se os requisitos são claros e verificáveis | Use [speckit-checklist](../.agents/skills/speckit-checklist/SKILL.md) para avaliar a redação dos requisitos. |
| Conferir consistência entre spec, plano e tarefas | Use [speckit-analyze](../.agents/skills/speckit-analyze/SKILL.md) para relatar divergências. Se o pedido incluir corrigi-las, use diretamente [speckit-reconcile](../.agents/skills/speckit-reconcile/SKILL.md), que já executa a análise. |
| Desbloquear uma feature | Use [speckit-unblock](../.agents/skills/speckit-unblock/SKILL.md) para identificar a dependência ou decisão pendente e retomar a etapa interrompida. |
| Registrar em `tasks.md` o que falta implementar | Use [speckit-converge](../.agents/skills/speckit-converge/SKILL.md) dentro do escopo da Issue. Para um diagnóstico somente leitura, compare o código com os critérios sem alterar as tarefas. |
| Revisar alterações locais, branch ou PR | Use [changes-review](../.agents/skills/changes-review/SKILL.md) com a base e o escopo pedidos. |
| Corrigir uma regressão com comportamento já especificado | Siga os [padrões de engenharia](padroes-engenharia.md), reproduza a falha em teste e valide a correção. Preserve a especificação vigente. |

Se nenhuma skill se aplicar, siga os guias de engenharia e [validação](desenvolvimento.md).

- **Produto, UX, marketing e negócio.** Quando houver dúvida sobre qual skill usar para
  descoberta, jornada, posicionamento ou métricas, consulte o [PM Skills Navigator](../.agents/skills/pm-skills-navigator/SKILL.md).
- **Engenharia e qualidade.** Para validar uma jornada web, consulte
  [Testes web](../.agents/skills/webapp-testing/SKILL.md). Para avaliar uma versão antes da publicação,
  consulte [Prontidão da versão](../.agents/skills/release-readiness/SKILL.md).
- **Integrações.** Consulte o [catálogo de automações](../.agents/skills/composio-skills/) quando
  a tarefa envolver um serviço específico. Envios e publicações externas exigem autorização explícita.
  Busque apenas a skill do serviço necessário; não carregue o catálogo inteiro na conversa.

## Conferência de issues e escopo

- As Issues abertas deste repositório são a fonte de verdade do backlog e o Tasklog do desenvolvimento. Antes de planejar, retomar ou ampliar uma feature, consulte as Issues pertinentes e suas dependências; não use `tasks.md`, memória de conversa ou código como substituto do estado atual da Issue.
- Para iniciar ou retomar uma Issue, obtenha pela API do GitHub seu número, título, estado, labels, descrição completa, critérios de aceite, dependências, comentários e relações com PRs. Passe a descrição e os critérios originais como entrada do `$speckit-specify`; preserve na spec o link e número da Issue e rastreie cada critério sem inventar escopo. Se a API/conector estiver indisponível, registre a limitação e não alegue sincronização.
- Antes de sugerir escopo adicional, procure Issues existentes que já sejam donas da funcionalidade. Se faltar Issue responsável, descreva a lacuna e proponha a criação/ajuste; não mova trabalho entre Issues implicitamente.
- Durante o desenvolvimento, acompanhe continuamente o estado da Issue e mantenha spec, plano, tasks e branch alinhados. Prepare as atualizações de status/tasklist conforme tarefas forem concluídas, bloqueadas ou descobertas; só escreva na Issue ou no PR quando a autorização do usuário para essa escrita externa estiver presente. Antes de declarar conclusão, releia critérios, evidências e dependências; não feche Issue antes dos critérios estarem demonstrados e do fluxo de integração aplicável estar concluído.
- Prefira campos de projeto/Tasklist/sub-issues nativos do GitHub. Se não existirem ou não forem acessíveis, mantenha `tasks.md` como detalhamento técnico subordinado à Issue e registre ali o link e o mapeamento Issue → tarefas; não crie um segundo backlog concorrente.

## Da especificação à implementação

- Para uma funcionalidade nova, siga o [fluxo do Spec Kit](../.specify/workflows/speckit/workflow.yml):
  `$speckit-specify`, `$speckit-plan`, `$speckit-tasks` e `$speckit-implement`.
  Se já houver artefatos para a funcionalidade, retome a etapa correspondente.
  O fluxo exige aprovação da especificação antes do plano e do plano antes das tarefas;
  respeite esses gates e decisões já aprovadas.
- A unidade padrão de trabalho é uma Issue por spec e uma branch `feature/<numero>-<slug>` por Issue. A spec nasce da descrição atual da Issue; o plano define implementação e dependências; `tasks.md` detalha o Tasklog da Issue. Registre o número/link da Issue em `spec.md` e `plan.md` e mantenha referências bidirecionais quando atualizar artefatos.
- Não combine Issues independentes numa mesma spec/branch. Issues dependentes podem ter specs distintas e branches distintas, implementadas na ordem do grafo de dependências. Uma integração transversal só entra em uma Issue dona explicitamente, com critérios de aceite registrados; caso contrário, abra/proponha Issue própria após conferir o backlog.
