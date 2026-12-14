---
name: speckit-unblock
description: Diagnostique bloqueios de uma feature do Spec Kit e conduza seu desbloqueio passo a passo, resolvendo dependências, decisões e pré-requisitos até poder retomar a implementação.
---

# Desbloquear uma feature

Ajude o responsável a chegar à próxima ação executável e acompanhe sua conclusão.
Um relatório de bloqueios é o início do trabalho, não o resultado final. Considere
os argumentos e as decisões da conversa antes de perguntar ou escolher uma etapa.

## 1. Localizar e conferir o bloqueio

- Leia as instruções do projeto e a Constituição. Execute na raiz:
  `python3 .specify/scripts/python/check_prerequisites.py --json --paths-only`.
  Use os caminhos absolutos retornados para identificar a funcionalidade ativa.
  Se o usuário indicar outra, resolva seu diretório sem alterar a seleção ativa.
  Pergunte somente se houver mais de uma interpretação relevante.
- Leia os artefatos existentes da funcionalidade: `spec.md`, `plan.md`, `tasks.md`
  e os anexos pertinentes às tarefas pendentes. Se faltar um artefato, trate essa
  ausência como pré-requisito e encaminhe à etapa que o produz; não invente seu conteúdo.
- Confirme cada bloqueio nos arquivos atuais, nos contratos e, quando necessário,
  no código ou em uma verificação direcionada. Use relatórios anteriores como
  pistas. Um checkbox marcado, uma migration ou uma fixture não comprovam uma
  operação integrada. Diferencie ausência confirmada de falta de evidência.
- Consulte as specs das dependências antes de propor outra feature. Reutilize
  escopos e decisões aprovados, identificando a capacidade que ainda falta.

Apresente um mapa curto, com uma linha por causa, sem repetir o mesmo bloqueio
para cada tarefa afetada:

| Bloqueio | Evidência | Tarefas afetadas | Dependência ou decisão | Como comprovar o desbloqueio |
|---|---|---|---|---|

Classifique a causa: decisão pendente, artefato ausente/inconsistente, dependência
de implementação, ambiente ou serviço externo. Registre ciclos de dependência;
não tente resolvê-los alternando indefinidamente entre features.

## 2. Escolher a próxima ação

Ordene as dependências da mais básica para a feature bloqueada. Recomende o menor
recorte que entregue uma capacidade utilizável e seu contrato de integração,
preservando os critérios de aceite originais. Em um ciclo, proponha um contrato
ou recorte compartilhado; submeta mudanças de escopo à decisão do responsável.

- Continue diretamente quando o próximo trabalho já estiver autorizado e suas
  decisões estiverem registradas. Não peça aprovação repetida.
- Se faltar uma decisão de produto, acesso, arquitetura, custo ou escopo relevante,
  apresente uma pergunta por vez seguindo o formato da
  [speckit-clarify](../speckit-clarify/SKILL.md): impacto, recomendação justificada
  e alternativas viáveis. Use formulário quando disponível. Aguarde a resposta
  explícita antes do trabalho dependente e registre-a no artefato correspondente.
  Avance no trabalho independente enquanto aguarda. Limite cada rodada a cinco
  perguntas e deixe as demais decisões pendentes identificadas.
- Não transforme toda dependência em uma nova feature. Se o contrato já estiver
  aprovado, retome sua entrega; se houver apenas uma falha de ambiente, resolva-a
  dentro da autorização existente e confirme com a verificação que falhava.

## 3. Conduzir a etapa necessária

Leia e execute a skill indicada, em vez de apenas citar seu comando. Preserve
seus pré-requisitos, hooks, gates e limites de escrita:

| Situação confirmada | Etapa |
|---|---|
| Falta definir uma capacidade ou dependência nova | [speckit-specify](../speckit-specify/SKILL.md) |
| Falta uma decisão nos requisitos existentes | [speckit-clarify](../speckit-clarify/SKILL.md) |
| Spec aprovada e plano ausente ou recorte técnico a planejar | [speckit-plan](../speckit-plan/SKILL.md) |
| Plano aprovado e tarefas ausentes | [speckit-tasks](../speckit-tasks/SKILL.md) |
| Artefatos se contradizem | [speckit-reconcile](../speckit-reconcile/SKILL.md) |
| Tarefas disponíveis e pré-requisitos satisfeitos | [speckit-implement](../speckit-implement/SKILL.md) |

Aprovação da especificação precede o plano; aprovação do plano precede as tarefas.
Não infira aprovação de uma opção pré-selecionada, silêncio ou estado do código.
Ao chegar a um gate, apresente o artefato concreto para revisão e explique a regra
que exige a decisão, com link para sua origem. A invocação desta skill autoriza
o diagnóstico e a orientação documental; respeite a autorização da sessão para
implementação e ações externas.

Mantenha identificada a feature original ao trabalhar em uma dependência. Não
troque branch nem `.specify/feature.json` apenas para inspecioná-la. Se a etapa
delegada exigir essa seleção, explique a necessidade e respeite o workspace e
as alterações existentes; registre a seleção original e informe o contexto ativo
ao pausar. Volte à feature original quando a dependência estiver validada, sem
descartar mudanças ou reverter uma seleção posterior do usuário.

## 4. Verificar e retomar

Após cada ação, compare o resultado com a prova de desbloqueio definida no mapa.
Atualize o estado no `quickstart.md` existente ou, se ele não existir, em uma seção
`## Desbloqueio` do plano. Registre causa, dependência e caminho, decisão confirmada,
evidência de validação, pendências e próxima ação. Não crie um segundo registro se
já houver um adequado. Preserve histórico datado e IDs das tarefas.

Uma dependência entregue só desbloqueia as capacidades comprovadas. Reavalie os
consumidores e a integração na feature original. Deixe tarefas e checklists
pendentes até sua validação pela etapa responsável; esta skill não marca execução
por diagnóstico nem altera checklists de revisão.

Continue pelo próximo bloqueio enquanto houver trabalho autorizado e progresso.
Pause quando precisar de uma resposta, acesso externo ou pré-requisito que não
possa resolver; informe a ação concreta necessária e onde retomar. Se o mesmo
estado e a mesma falha se repetirem sem nova evidência, pare e explique a causa.
Não substitua dependências de produção por fixtures, remova proteções, enfraqueça
aceites ou declare a feature concluída apenas para eliminar o bloqueio.

Ao terminar a rodada, informe: feature original e contexto ativo, bloqueios
resolvidos com evidências, bloqueios restantes e próximo passo. Distinga
documentação consistente, dependência entregue, integração validada e aceite
completo. Se não houver bloqueio confirmado, encaminhe à implementação existente
sem criar trabalho adicional.
