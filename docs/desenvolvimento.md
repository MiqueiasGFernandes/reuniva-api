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
agendador. Não incluir credenciais, dados pessoais nem conteúdo das fichas ou da
auditoria nos logs.

- `npm run build`: compila a aplicação.
- `npm run test:unit`: executa os testes unitários.
- `npm run test:integration`: executa os testes de integração.
- `npm run test:e2e`: executa a suíte configurada em `tests/jest-e2e.json`.

Os testes que acessam PostgreSQL usam o banco descartável de `docker-compose.yml`.
Inicie-o com `docker compose -f docker-compose.yml up -d --wait` e encerre-o com
`docker compose -f docker-compose.yml down` após a validação. Consulte o setup dos testes
para os requisitos de cada suíte; a porta publicada é atribuída pelo Docker.

## Fluxo de feature e merge em `main`

Crie cada alteração em uma branch `feature/<nome>` baseada em `main` e abra um pull request para `main`. Escritas diretas em `main` são bloqueadas. A cada `push` para `feature/**`, o GitHub executa `merge-gate`, que valida o prefixo e passa por `npm run build` e `npm test` com PostgreSQL descartável. O merge só é liberado com esse check verde na ponta atualizada em relação a `main`; o push de merge em `main` continua disparando o deployment no Render.

A funcionalidade selecionada pelo Spec Kit está em `.specify/feature.json`. Sua
especificação, plano, tarefas e instruções de validação ficam no diretório indicado.
