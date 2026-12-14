# Tarefas — Base de vínculos para desbloquear T005

Entradas [plano aprovado](plan.md), [especificação](spec.md), [modelo](data-model.md), [contrato](contracts/membership-persistence.md) e [validação](quickstart.md).

O recorte aprovado entrega apenas o esquema real de vínculos e testes de integridade. As histórias de convite e encerramento completo da especificação seguem para entregas posteriores. A entrega atual é uma base compartilhada das três histórias.

## Fase 1 — Preparação

- [X] T001 Conferir Node de .nvmrc, dependências de package.json, banco descartável de docker-compose.yml, sequência em database/migrations/ e harness em tests/setup/organization-e2e.ts; registrar preparação em specs/006-gestao-vinculos/quickstart.md.

## Fase 2 — Base compartilhada, testes antes da migration

- [X] T002 Escrever tests/integration/organization-memberships.integration-spec.ts usando o PostgreSQL descartável e migrations reais. Confirmar falha pela ausência da tabela, cobrindo id UUID primário; organization_id UUID obrigatório referenciando organization_registrations.organization_id; account_id UUID obrigatório referenciando identity_accounts.id; is_administrator boolean obrigatório com padrão false; started_at timestamptz obrigatório; ended_at timestamptz opcional; término maior ou igual ao início; unicidade de vínculo ativo por igreja e conta; referências inválidas e preservação dos registros referenciados.
- [X] T003 Criar database/migrations/003_create_organization_memberships.sql com os campos e restrições de T002, índice único parcial para ended_at nulo e referências que impeçam exclusão de registros referenciados. Aplicar sobre 001 e 002, preservando os dados existentes e criando a tabela vazia.
- [X] T004 Completar e executar tests/integration/organization-memberships.integration-spec.ts para conferir a mesma conta em igrejas diferentes, encerramento seguido de novo episódio com outro id, preservação do histórico e recusa de vínculos ativos duplicados em operações concorrentes.

## Fase 3 — Validação e entrega para T005

- [X] T005 Executar build e testes aplicáveis conforme specs/006-gestao-vinculos/quickstart.md, corrigir regressões deste marco e registrar resultados. Identificar separadamente as falhas já existentes das rotas do rol.
- [X] T006 Atualizar specs/005-acesso-rol-igreja/quickstart.md com a disponibilidade do esquema e referência ao contrato em specs/006-gestao-vinculos/contracts/membership-persistence.md; manter T005 da funcionalidade 005 pendente até sua própria migration de permissões e auditoria ser implementada.

## Dependências e execução

T001 → T002 (falha esperada) → T003 → T004 → T005 → T006. T002 e T004 compartilham o mesmo arquivo e são sequenciais. O tamanho deste recorte favorece execução sequencial, sem tarefas paralelas.

## Critérios independentes das histórias

US1 recebe a base persistente para ativar vínculos futuramente. US2 recebe episódios distintos para preservar o histórico no retorno. US3 recebe escopo obrigatório por igreja e conta. Este marco é aceito pelos testes de integridade, enquanto os ensaios HTTP das histórias dependem das entregas posteriores.

## Estratégia incremental

Entregar migration e testes primeiro. Disponibilizar o contrato para retomar T005 de permissões e auditoria. A conclusão deste marco não representa aceite da jornada completa da ORG-003.
