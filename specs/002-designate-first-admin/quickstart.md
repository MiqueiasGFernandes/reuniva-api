# Validação — ORG-002

Após implementação, com Node.js 26.14.0 e Docker Compose, executar na raiz:

```sh
npm ci
npm run build
docker compose -f docker-compose.yml up -d --wait
npm run test:e2e
npm run test:integration
npm run test:unit
docker compose -f docker-compose.yml down
```

Usar dados sintéticos, relógio controlado e PostgreSQL isolado. Começar com E2E falhando pelo comportamento esperado. Validar o [contrato](contracts/designation.md) e o [modelo](data-model.md).

| Cenário | Resultado esperado |
|---|---|
| Titular confirma pedido válido | Uma designação, cadastro concluído, vínculo e auditoria. Antes da confirmação não há autoridade. |
| Repetição ou resposta perdida | Mesmo resultado e uma única designação, sem duplicar vínculo ou auditoria. |
| Contas distintas e acesso entre igrejas | Apenas titular pode confirmar. Contas indevidas recebem resposta indistinguível de pedido inexistente. |
| Concorrência, expiração e exclusão | Uma única designação válida ou nenhuma. Vencimento no limite e exclusão impedem conclusão tardia. Falha após gravação reverte os efeitos. |
| Revogação posterior | Histórico continua e nova primeira designação não é criada. |
| Auditoria e permissões | Identificar igreja, autorizador, destinatário, ação e instante. Conferir que poderes estão limitados à igreja e não incluem leitura ou edição de fichas. |
| Autorização da auditoria | Administração autenticada com vínculo ativo consulta somente a própria igreja. Administração apenas de B, vínculo encerrado e acesso apenas de consulta ou manutenção recebem recusa sem divulgação do histórico de A. |
| Efeito da designação | Após a confirmação, o primeiro administrador concede manutenção a outra conta já vinculada em A pela rota real; a auditoria identifica organização, autor, destinatário, ação, capacidade e instante. Não exige cadastro de ficha. |

A identidade real e o esquema de vínculos estão disponíveis. O marco usa esses componentes reais. Para o cenário de efeito da designação, o vínculo da conta destinatária é preparado no teste; o fluxo real de convites/vínculos e as operações de ficha não são dependências desta validação.


## Revisão do plano em 2026-12-14

Especificação e plano revisado aprovados pelo responsável em 2026-12-14.
Validar a rota de confirmação e a consulta de evento único do [contrato](contracts/designation.md).
Após confirmação, conferir vínculo administrativo ativo e histórico únicos,
pedido concluído e ausência de permissões implícitas de leitura/manutenção.
Após encerrar o vínculo em preparação isolada, repetir confirmação: deve preservar
o resultado histórico sem restaurar autoridade. Isso não comprova o fluxo real de
encerramento da 006. Falhas de auditoria e prazo devem reverter todos os efeitos.
Executar a consulta com sessão inválida, administração apenas de B, vínculo
encerrado e consulta/manutenção isoladas; nenhuma tentativa revela o histórico de A.

Nenhum teste novo foi executado nesta revisão documental. As tarefas foram atualizadas para o plano aprovado, com IDs anteriores preservados
e novos itens para persistência e consulta de auditoria. Próxima etapa: executar
a implementação pelos ciclos TDD e dependências de tasks.md.


## Implementação do marco em 2026-12-14

Node 26.14.0 e PostgreSQL descartável do Compose usados. A migration 005 cria o
histórico único de primeira designação, referenciando contas, igreja e episódio
real da migration 003. O provider real substitui o provider indisponível. A
confirmação grava vínculo administrativo, histórico e conclusão na mesma transação,
sem conceder leitura ou manutenção de fichas implicitamente.

O teste de persistência falhou inicialmente pela ausência da migration 005.
Após criá-la, os 11 testes de esquema passaram. Os cenários HTTP falharam pela
rota inexistente; a chamada direta à conclusão com identidade real falhou com
Designation rejected antes do provider real. Após implementação, passaram os
cenários de confirmação, idempotência, isolamento e auditoria. Os testes de prazo
precisaram remover os vínculos sintéticos do rol da igreja ainda pendente: suas
FKs impediam a limpeza de expiração. As expectativas de prazo e rollback foram
mantidas. O harness legado foi preservado com substitutos apenas nos testes e
consulta de histórico coerente com o contrato atualizado da porta.

Os testes específicos incluem unicidade concorrente, igualdade de autora e
destinatária, erros de entrada/sessão, auditoria por administração vigente,
reenvio sem restaurar autoridade encerrada, conflito sem histórico, rollback por
falha de histórico ou conclusão, vencimento durante a transação e concorrência
com encerramento da conta solicitante. O roteiro usa encerramento de episódio
por preparação SQL isolada; isso não entrega o fluxo real da 006.

Naquele escopo, T017 permanecia bloqueada pelos fluxos reais de vínculo da
secretaria e de fichas. A concessão real de manutenção após primeira designação
foi validada com vínculo sintético da destinatária. Esse registro antecede a
redefinição posterior de SC-001 abaixo.
Nenhuma migration foi aplicada a produção. A seleção persistente do Spec Kit
permanece em 005, sem troca de branch ou descarte de alterações existentes.


Validação final: `npm run build` passou; `npm test` aprovou 157 testes em 29 suítes,
com 34 cenários específicos da primeira administração. A coleta inicial de
cobertura com raiz global em tests retornou 0/0 e não foi considerada evidência.
A execução válida foi `npm test -- --rootDir=. --coverage
--coverageReporters=text-summary --coverageReporters=json-summary
--collectCoverageFrom='src/**/*.ts'`: 96,21% de linhas, 93,72% de statements,
80,70% de branches e 96,19% de funções. As linhas de domínio somaram 107/107
(100%); a conclusão compartilhada e os novos arquivos da primeira administração
atingiram 100% de linhas. Os logs de erro nessa execução correspondem aos
cenários sintéticos de falha e aos testes do filtro, todos aprovados.

19/20 tarefas concluídas naquele escopo; T017 permanecia pendente segundo os
critérios anteriores, sem skip ou redução do aceite então vigente.
O PostgreSQL descartável foi encerrado após a validação. Nenhuma alteração foi
publicada nem aplicada a banco de produção.

## Critério atualizado sem dependência de fichas em 2026-12-14

A Issue #22 e SC-001 foram ajustadas para validar a primeira designação e seu
efeito autorizado sem exigir convite, vínculo real da secretaria ou CRUD. O E2E
confirma a designação pela identidade real, concede manutenção pela rota real a
uma conta com vínculo A preparado no teste e verifica que a auditoria registra
corretamente organização, autor, destinatário, ação, capacidade e instante. Os
cinco arquivos E2E/integração específicos passaram: 34 testes em 5 suítes;
`npm run build` também passou. Os cenários cobrem titularidade, retomada,
disputa, isolamento, persistência e consulta da auditoria. O ensaio não afirma
que convites, vínculo real da secretaria ou CRUD foram implementados.
