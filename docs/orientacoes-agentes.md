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

- **Produto, UX, marketing e negócio.** Quando houver dúvida sobre qual skill usar para
  descoberta, jornada, posicionamento ou métricas, consulte o [PM Skills Navigator](../.agents/skills/pm-skills-navigator/SKILL.md).
- **Engenharia e qualidade.** Use o fluxo SDD abaixo. Para validar uma jornada web, consulte
  [Testes web](../.agents/skills/webapp-testing/SKILL.md). Para avaliar uma versão antes da publicação,
  consulte [Prontidão da versão](../.agents/skills/release-readiness/SKILL.md).
- **Integrações.** Consulte o [catálogo de automações](../.agents/skills/composio-skills/) quando
  a tarefa envolver um serviço específico. Envios e publicações externas exigem autorização explícita.
  Busque apenas a skill do serviço necessário; não carregue o catálogo inteiro na conversa.

## Da especificação à implementação

- Para uma funcionalidade nova, siga o [fluxo do Spec Kit](../.specify/workflows/speckit/workflow.yml):
  `$speckit-specify`, `$speckit-plan`, `$speckit-tasks` e `$speckit-implement`.
  Se já houver artefatos para a funcionalidade, retome a etapa correspondente.
  O fluxo exige aprovação da especificação antes do plano e do plano antes das tarefas;
  respeite esses gates e decisões já aprovadas. Se uma skill não aparecer no catálogo da sessão,
  consulte seu `SKILL.md` em `.agents/skills/speckit-<etapa>/` a partir da raiz e siga suas instruções.
