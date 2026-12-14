# Validação — Acesso ao rol

Após implementação e integração das dependências listadas no [plano](plan.md), use Node indicado em `.nvmrc`, `npm ci` e dados sintéticos. Inicie PostgreSQL com `docker compose -f docker-compose.yml up -d --wait`. Execute `npm run build`, `npm run test:unit`, `npm run test:integration` e `npm run test:e2e`. Encerre o banco com `docker compose -f docker-compose.yml down`.

Para validar o aceite isolado da IAM-003 (#3), não é necessário ter CRUD de fichas. Execute os cenários de concessão/auditoria em `tests/e2e/roster-access-grant.e2e-spec.ts` e a fronteira transacional em `tests/integration/roster-access-authorization.integration-spec.ts`. Esses testes não comprovam cadastro/correção de fichas; cada operação real deve integrar a fronteira quando implementada na issue responsável.

Os testes devem preparar duas igrejas, contas com sessões válidas, vínculos ativos, autoridade administrativa em A e consulta independente quando necessária. Verifique concessão, consulta e manutenção em A, correção de ficha criada por outra pessoa, recusa de concessão por pessoa com acesso de consulta e recusa de concessão ou retirada da própria manutenção por administrador, e ausência de acesso ou divulgação de existência em B. Retire manutenção e confirme recusa imediata de escrita, manutenção de consulta somente quando concedida separadamente e histórico de concessão e retirada com os cinco elementos. Confira repetição e concorrência. Para concessão e retirada, simule falha recuperável de auditoria e confirme estado persistido, aviso após commit e ausência de nova tentativa; confirme que falha do commit não retorna sucesso. Após perda e restabelecimento do vínculo, confirme que consulta e manutenção exigem nova concessão para recuperar o acesso correspondente. Confira um evento `membership_end` por capacidade encerrada, com autor nulo, igreja, pessoa e instante; simule falha recuperável da auditoria e confirme que vínculo e permissões são encerrados, com aviso após commit e sem nova tentativa. Confirme que falha do commit principal não relata sucesso.

Antes das dependências reais estarem disponíveis, fixtures isoladas permitem validar contratos e persistência, mas não comprovam a jornada integrada de cadastro e correção de fichas.

Os registros abaixo descrevem execuções históricas; as expectativas atuais são as do guia acima.

## Estado da preparação em 2026-12-08

Node 26.14.0 instalado e selecionado pelo nvm, dependências instaladas com `npm ci` e PostgreSQL descartável saudável. O provider de primeira designação em produção ainda retorna indisponibilidade. As migrations existentes criam apenas pedidos de cadastro, contas e sessões. Vínculos, permissões de consulta e fichas do rol ainda não possuem persistência ou operações reais. T003 pode preparar dados sintéticos no banco isolado de testes; o aceite integrado continua dependente das integrações reais.

A fixture de T003 usa contas e sessões reais no esquema de teste e semeia vínculos, administração e consulta em uma tabela exclusiva desse esquema. Em T008, a requisição com sessão válida passou. Os quatro cenários de concessão, retirada, consulta à auditoria e recusas estão na fase de falha esperada do TDD, pois as rotas ainda não existem. T005 aguarda o esquema real de vínculos para definir as referências da migração. A cobertura de paginação, persistência e fichas continua pendente.

Com Node 26.14.0, `npm run build` passou. Na execução completa de `npm test`, 89 testes passaram e os quatro cenários novos acima falharam com respostas de rota inexistente.

## Validação em 2026-12-11

Os testes HTTP de T008 agora incluem sessão ausente ou desconhecida, auditoria paginada com eventos no mesmo instante, isolamento dos eventos entre igrejas e recusa de auditoria para pessoa com manutenção. Cada cenário usa um esquema PostgreSQL descartável próprio. A autenticação das contas sintéticas passou. Os sete cenários das rotas do rol receberam respostas de rota inexistente, confirmando a falha esperada nesta etapa do TDD.

Com Node 26.14.0 e PostgreSQL do Compose, `npm run build` passou. Passaram também os 30 testes unitários e os 10 testes de integração. Na suíte E2E, 49 passaram e sete falharam, todos em `roster-access-grant.e2e-spec.ts`. A suíte agregada `npm test` confirmou os mesmos totais.

T005 continua bloqueada pela ausência do esquema real de vínculos. O provider de primeira designação ainda retorna indisponibilidade e as migrations publicadas cobrem apenas cadastro e identidade. Sem essas dependências, T006 e os cenários de transação e encerramento de vínculo de T009 e T019 permanecem pendentes. T008 também depende das operações reais do rol para verificar o cadastro, a correção de ficha de outra pessoa e a persistência de ambos.


## Dependência de vínculos entregue em 2026-12-11

A migration `database/migrations/003_create_organization_memberships.sql` fornece o esquema real de vínculos. Seus 14 testes de integração passaram, incluindo histórico de retorno e unicidade concorrente. O identificador id representa cada episódio e ended_at nulo identifica vínculo ativo. Consulte o [contrato de persistência](../006-gestao-vinculos/contracts/membership-persistence.md).

A dependência de esquema de T005 está resolvida. A próxima migration de permissões e auditoria deve referenciar esse vínculo e ainda precisa ser implementada. Primeira designação, operações de fichas e integração de encerramento permanecem pendentes.


## Retomada da funcionalidade 005 em 2026-12-11

A migration 004_create_roster_access.sql foi implementada. As permissões referenciam o episódio real de vínculo da migration 003, com capacidade independente de consulta ou manutenção e unicidade por vínculo e capacidade. O histórico de auditoria registra somente metadados de autorização e preserva referências reais.

As fixtures agora usam as migrations reais 003 e 004. Concessão e retirada usam autenticação existente, conta ativa, vínculos atuais e autoridade administrativa. Contas são bloqueadas em ordem determinística antes dos vínculos. O adapter reutiliza as transações existentes. Mudança e auditoria são atômicas. A leitura de auditoria é paginada por igreja e revalida autoridade a cada requisição.

A autorização compartilhada executa a operação protegida no callback da mesma transação, mantendo o vínculo bloqueado até o commit. Os testes de integração comprovam leitura independente, recusa de escrita, consulta incluída em manutenção, retirada imediata e recusa das concessões antigas após retorno. A integração com fichas reais permanece pendente.

A primeira execução dos três testes de persistência falhou pela ausência do arquivo da migration 004. Após implementá-la, passaram. Os cenários HTTP anteriormente em vermelho passaram com o controller e os adapters reais. Uma falha de teste de exclusão de vínculo foi ajustada para conferir a constraint específica de referência, pois o PostgreSQL reportou restrict_violation para ON DELETE RESTRICT. A proteção contra exclusão foi mantida.

Build aprovado. A suíte agregada passou com 122 testes em 24 suítes antes do cenário adicional de cursor de outra igreja e perda de autoridade. Os resultados finais serão registrados após essa última execução.

T005 está concluída. A jornada integrada completa continua dependente da primeira designação, dos fluxos reais de vínculo, da concessão de consulta e das operações de fichas. T009 e T019 ainda exigem as corridas integradas com o encerramento real e as operações de fichas.

## Verificação da retomada em 2026-12-14

Com Node 26.14.0 e PostgreSQL descartável saudável, `npm run build` passou e
`npm test` aprovou 123 testes em 24 suítes, abrangendo os projetos unitário,
integração e E2E. Essa execução resolve o resultado final pendente da retomada
anterior, mas não comprova os cenários com fichas reais. Não foi medida cobertura
percentual nesta execução.

O workspace ainda não contém operações reais de consulta, cadastro ou correção de
fichas, concessão independente de consulta ou fluxo de encerramento de vínculos.
A funcionalidade 006 entrega somente o esquema de vínculos; o provider de primeira
designação continua retornando indisponibilidade. Portanto, T008, T009, T014 e
T016 a T021 permanecem pendentes nos termos de suas dependências e critérios de
aceite. Não foram criadas rotas ou regras dessas funcionalidades externas para
substituir as integrações ausentes. Os checklists foram apenas lidos.

## Desbloqueio guiado em 2026-12-14

A seleção permanece em 005-acesso-rol-igreja, na branch
`feature/005-acesso-rol-igreja`. A inspeção do módulo confirma identidade real e
provider de primeira designação indisponível. A 006 entrega somente o esquema;
encerramento de vínculos, concessão de consulta e fichas continuam pendentes.

Próxima etapa recomendada: esclarecer a [primeira administração](../002-designate-first-admin/spec.md),
que fornece a autoridade inicial. Em 2026-12-14, o responsável confirmou que a auditoria da designação pode ser
consultada pela administração com vínculo ativo na própria igreja. A decisão foi
incorporada a FR-006, aos casos de fronteira, ao contrato e ao roteiro de validação
da 002. A especificação atualizada foi aprovada pelo responsável em 2026-12-14. O plano
técnico da 002 foi aprovado pelo responsável e suas tarefas foram atualizadas.
A próxima ação é implementar o marco da 002 com testes antes do código. O plano existente também precisa conferir
as dependências já disponíveis e a ordem de testes antes de implementação.

Provas ainda necessárias: confirmação real gera autoridade e histórico na 002;
encerramento autorizado bloqueia acessos e preserva histórico na 006; concessão
real de consulta sustenta leitura independente; operações reais de fichas passam
pelos ensaios de persistência e isolamento da 005. A sequência recomendada não
declara esses bloqueios resolvidos nem amplia o recorte aprovado da 006.


## Dependência de primeira administração entregue em 2026-12-14

O marco técnico da [002](../002-designate-first-admin/quickstart.md#implementação-do-marco-em-2026-12-14)
foi implementado. A migration 005 preserva histórico único; o provider real cria
vínculo administrativo na mesma transação da confirmação e conclusão do pedido.
Foi comprovada a concessão real de manutenção pela pessoa recém-designada a uma
secretária com vínculo sintético. A auditoria da primeira designação exige
administração vigente da própria igreja. Repetição após término do vínculo não
restaura autoridade. Build e suíte agregada passaram: 157 testes em 29 suítes.

A primeira designação não é mais uma dependência ausente no workspace. Permanecem
pendentes os fluxos reais de vínculo da secretaria e encerramento, concessão
independente de consulta e fichas. Portanto, não marcar T008/T009/T014/T016–T021
como concluídas com base apenas nessa entrega. Próximo marco de desbloqueio:
planejar a evolução da 006 além do esquema aprovado, preservando suas regras de
encerramento e a integração transacional de permissões. O recorte ampliado ainda
precisa passar pelos gates correspondentes; não foi implementado nesta rodada.

## Implementação parcial da revisão de acesso

O administrador não pode conceder ou retirar a própria manutenção; o teste HTTP confirmou a falha anterior e passou após a correção. A migration 006 e os tipos de auditoria aceitam `membership_end` com autor nulo e impedem autoria inconsistente. A leitura HTTP de um evento sintético foi verificada. Build e suíte completa passaram: 167 testes em 30 suítes. A geração transacional do evento permanece dependente do fluxo real de encerramento de vínculo; T025 e T027 continuam pendentes de sua cobertura completa e integração.

## Validação da falha de auditoria em 2026-12-14

Concessão e retirada foram testadas com falha recuperável de auditoria: a mudança persiste, o aviso é emitido durante o processamento antes da resposta de sucesso e não ocorre nova tentativa. Falha no commit principal não retorna sucesso. `npm run build` passou e `npm test` aprovou 170 testes em 30 suítes. Encerramento real de vínculo e operações reais de fichas continuam pendentes de suas dependências.

## IAM-003 isolada de fichas em 2026-12-14

A Issue #3 foi atualizada: seu aceite exige autorização, concessão/retirada, isolamento por igreja e auditoria, sem depender das operações de fichas. T016 foi atendida como validação da fronteira compartilhada: a operação protegida executa apenas depois da checagem e dentro da transação; tentativas negadas por falta de permissão, escopo, retirada ou vínculo encerrado não chamam o callback. `npm run build` passou; `npm test -- --runTestsByPath tests/integration/roster-access-authorization.integration-spec.ts` passou (3 testes) e `npm test -- --runTestsByPath tests/e2e/roster-access-grant.e2e-spec.ts` passou (16 testes). O PostgreSQL descartável foi iniciado com Docker Compose. Cadastro e correção permanecem sem implementação e serão verificados com as operações de ficha responsáveis.
