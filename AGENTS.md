# Reuniva — instruções para agentes

@RTK.md

O Reuniva é um SaaS multi-tenant de gestão eclesiástica. Antes de alterar um comportamento,
consulte a [Constituição](.specify/memory/constitution.md), a especificação da funcionalidade
e os componentes afetados. Use os termos do domínio na conversa e na especificação.
Escreva código, identificadores e contratos técnicos em inglês.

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

## Skills por especialidade

- **Produto, UX, marketing e negócio.** Quando houver dúvida sobre qual skill usar para
  descoberta, jornada, posicionamento ou métricas, consulte o [PM Skills Navigator](.agents/skills/pm-skills-navigator/SKILL.md).
- **Engenharia e qualidade.** Use o fluxo SDD abaixo. Para validar uma jornada web, consulte
  [Testes web](.agents/skills/webapp-testing/SKILL.md). Para avaliar uma versão antes da publicação,
  consulte [Prontidão da versão](.agents/skills/release-readiness/SKILL.md).
- **Integrações.** Consulte o [catálogo de automações](.agents/skills/composio-skills/) quando
  a tarefa envolver um serviço específico. Envios e publicações externas exigem autorização explícita.

## Da especificação à implementação

- Para uma funcionalidade nova, siga o [fluxo do Spec Kit](.specify/workflows/speckit/workflow.yml):
  `$speckit-specify`, `$speckit-plan`, `$speckit-tasks` e `$speckit-implement`.
  Se já houver artefatos para a funcionalidade, retome a etapa correspondente.
- Para um novo comportamento ou uma correção, comece com um teste que falhe pelo motivo
  esperado. Implemente o necessário para fazê-lo passar e depois refatore.
  Em correções, mantenha o teste como regressão.
- Implemente invariantes no domínio, coordene a operação no caso de uso e mantenha
  HTTP, persistência e integrações nos adapters. Verifique se a regra já existe
  no mesmo contexto antes de implementá-la.

## Dados e permissões

- Em operações organizacionais, valide no servidor a identidade, o vínculo com o tenant
  e a permissão para a ação. Aplique o escopo também a consultas, arquivos, cache e jobs.
- Cubra o acesso permitido e a tentativa de acesso indevido entre organizações.
  Verifique que a resposta à tentativa indevida preserva o sigilo sobre a existência do recurso.
- Use dados sintéticos nos testes. Mantenha credenciais, tokens e dados pessoais sensíveis
  fora dos logs e dos exemplos.

## Antes de entregar

Confira os critérios de aceite e a Definition of Done da Constituição. Execute os testes
e as verificações aplicáveis com os comandos definidos pelo projeto. Informe o que passou,
o que falhou e o que ficou sem verificação, com o motivo.
