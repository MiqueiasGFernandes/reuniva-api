---
name: speckit-reconcile
description: Revise e corrija em ciclos as inconsistências documentais apontadas pelo speckit-analyze (também chamado speckit-analyse). Use quando o usuário pedir remediação; para apenas emitir um relatório, use speckit-analyze.
---

# Reconciliar artefatos do Spec Kit

1. Execute a [skill de análise](../speckit-analyze/SKILL.md) na funcionalidade ativa, respeitando seus pré-requisitos, hooks e modo somente leitura. Se já houver relatório na conversa, aproveite-o como primeira rodada após confirmar a funcionalidade e conferir os achados nos arquivos atuais. Se faltar um artefato obrigatório, informe qual e encerre.
2. Na etapa de correção, confira cada achado contra a Constituição, as decisões aprovadas, os critérios de aceite e as dependências reais. O pedido explícito de corrigir autoriza as edições documentais compatíveis com essas decisões. Priorize achados críticos e altos e trate também os demais confirmados. Descarte falsos positivos com justificativa e referência.
3. Aplique a menor correção na fonte e sincronize apenas os documentos afetados da funcionalidade (especificação, plano, tarefas e respectivos anexos). Preserve edições do usuário, rastreabilidade dos requisitos, ordem das dependências e referências entre tarefas. Mantenha dependências indisponíveis identificadas como pendentes. Não implemente código, marque tarefas como executadas, enfraqueça critérios de aceite nem altere a Constituição para eliminar um achado.
4. Quando faltar uma decisão de produto ou de acesso, registre a pergunta para o usuário e avance nas correções independentes. Por exemplo, ordenar um teste antes da implementação decorre da Constituição; escolher quem pode ler a auditoria precisa de uma regra aprovada.
5. Após cada lote de edições, confira o diff e execute novamente a análise completa em modo somente leitura. Compare achados pela causa e localização, mesmo que os IDs mudem. Inclua regressões na rodada seguinte. Continue enquanto houver correção autorizada e progresso. Encerre quando a análise não apontar pendências confirmadas, restarem apenas bloqueios, ou o mesmo estado de documentos e achados se repetir. Nunca declare resolvido um achado apenas porque sua descrição mudou.
6. Informe a funcionalidade, quantas análises foram feitas, arquivos alterados, achados resolvidos, falsos positivos justificados e pendências com o motivo. Se houver uma decisão necessária, apresente a pergunta concreta. Distinga consistência documental de validação da implementação.
