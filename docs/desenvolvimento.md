# Desenvolvimento e validação

Use a versão do Node.js indicada em `.nvmrc`. Instale as dependências com `npm ci`.

`LOG_LEVEL` define o nível mínimo dos logs do NestJS: `fatal`, `error`, `warn`,
`log`, `debug` ou `verbose`. O padrão é `log`; valores inválidos impedem a inicialização.
Cada requisição recebe um `X-Request-Id` gerado pelo servidor para correlação.

Os casos de uso usam o contrato compartilhado `IApplicationLoggerPort`. Cada evento
inclui `event`, mensagem em português, contexto do caso de uso e `requestId`
(nulo fora de requisições). Mudanças confirmadas usam `log`, consultas usam `debug`
e verificações internas de acesso usam `verbose`; `LOG_LEVEL` mantém o filtro
padrão do NestJS. Resumos de expiração ficam no caso de uso, sem repetição no
agendador. Não incluir credenciais, dados pessoais nem conteúdo dos cadastros ou da
auditoria nos logs.

- `npm run build`: compila a aplicação.
- `npm run test:unit`: executa os testes unitários.
- `npm run test:integration`: executa os testes de integração.
- `npm run test:e2e`: executa a suíte configurada em `tests/jest-e2e.json`.
- `npm run test:resend:e2e`: executa somente os E2E que enviam e-mail real, após validar as credenciais e o destinatário autorizado.

Consulte o [guia do harness E2E](guia-harness.md) para executar a suíte com envio real desativado e acompanhar as prioridades de evolução.

Os testes que acessam PostgreSQL usam o banco descartável de `docker-compose.yml`.
Inicie-o com `docker compose -f docker-compose.yml up -d --wait` e encerre-o com
`docker compose -f docker-compose.yml down` após a validação. Consulte o setup dos testes
para os requisitos de cada suíte; a porta publicada é atribuída pelo Docker.

## Fluxo de feature e merge em `main`

Cada Issue tem uma spec e uma branch próprias: `feature/<numero>-<slug>`, criada de `main`, e um pull request correspondente para `main`. Não agrupe Issues independentes na mesma branch/spec. Para Issues dependentes, implemente primeiro os pré-requisitos e mantenha uma spec e branch por Issue. Escritas diretas em `main` são bloqueadas. A cada `push` para `feature/**`, o GitHub executa `merge-gate`, que valida o prefixo e passa por `npm run build` e `npm test` com PostgreSQL descartável. O merge só é liberado com esse check verde na ponta atualizada em relação a `main`; o merge revisado em `main` inicia as migrations de produção. Com Auto-Deploy em `After CI Checks Pass`, o Render aguarda o workflow antes de publicar. O agente acompanha o SHA no Render e usa o deploy manual somente quando o automático não iniciar, conforme a skill da entrega.

Continue cada Issue na worktree já vinculada à sua branch. Não crie outra worktree para a mesma Issue, a menos que haja uma necessidade técnica ou pedido explícito do responsável.

A funcionalidade selecionada pelo Spec Kit está em `.specify/feature.json`. Sua
especificação, plano, tarefas e instruções de validação ficam no diretório indicado.

### Priorizar e acompanhar Issues

O backlog de Issues do GitHub é o Tasklog de produto e execução. Antes de iniciar
uma feature, carregue a Issue pela API, incluindo descrição, critérios de aceite,
labels, dependências e estado; use esse conteúdo como entrada do `$speckit-specify`.
Para escolher a próxima Issue, use o identificador `[P<PRIORIDADE>]
[<FEATURE-NAME>-00<NÚMERO>]`: prioridade determina urgência e o número determina
a sequência da feature no Tasklog. Não ordene pela data de criação ou atualização.
Confira dependências e bloqueios antes de avançar; a ordenação não os sobrepõe.
Mantenha o link da Issue em `spec.md` e `plan.md`, e mapeie seus critérios para as
tasks técnicas. Atualize estado, tasklist e relações de dependência na Issue ao
iniciar, concluir ou bloquear trabalho; confira os critérios e evidências antes
de fechar a Issue.

Ordene a execução pelo grafo de dependências existente nas Issues, respeitando
prioridade e bloqueios: primeiro pré-requisitos de identidade e organização;
depois vínculo e autorização; em seguida capacidades de leitura e escrita do rol;
por último, ensaios integrados que dependam dessas entregas. A prioridade declarada
na Issue organiza o backlog, mas não permite iniciar uma dependência antes de seus
pré-requisitos. Se o projeto GitHub oferecer campos de prioridade/status e
tasklists/sub-issues, use-os como controle; `tasks.md` é o detalhamento técnico
subordinado e deve apontar para a Issue, nunca competir com ela.

Para executar uma Issue do backlog até o deploy, use a [skill feature-harness](../.agents/skills/feature-harness/SKILL.md).

## Migrations SQL no Neon de produção

O workflow `merge-gate.yml` roda `database/migrate.py` no push para `main`.
Configure o secret `NEON_PRODUCTION_DATABASE_URL` com a conexão direta ao banco
`reuniva`. No Render, configure `Auto-Deploy → After CI Checks Pass` para que
a publicação espere o término das migrations.

O script serializa as execuções com um lock do PostgreSQL, mantém nomes e
checksums na tabela `public.reuniva_schema_migrations` e aplica os arquivos
pendentes em uma transação. Os arquivos devem começar com `BEGIN;` e terminar
com `COMMIT;`. Cada migration aplicada deve permanecer no repositório com o
conteúdo original.

Em um banco que já recebeu migrations manualmente, registre os arquivos já
aplicados no histórico com os checksums da revisão correspondente antes da
primeira execução automatizada.
