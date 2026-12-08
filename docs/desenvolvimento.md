# Desenvolvimento e validação

Use a versão do Node.js indicada em `.nvmrc`. Instale as dependências com `npm ci`.

`LOG_LEVEL` define o nível mínimo dos logs do NestJS: `fatal`, `error`, `warn`,
`log`, `debug` ou `verbose`. O padrão é `log`; valores inválidos impedem a inicialização.
Cada requisição recebe um `X-Request-Id` gerado pelo servidor para correlação.

- `npm run build`: compila a aplicação.
- `npm run test:unit`: executa os testes unitários.
- `npm run test:integration`: executa os testes de integração.
- `npm run test:e2e`: executa a suíte configurada em `tests/jest-e2e.json`.

Os testes que acessam PostgreSQL usam o banco descartável de `docker-compose.yml`.
Inicie-o com `docker compose -f docker-compose.yml up -d --wait` e encerre-o com
`docker compose -f docker-compose.yml down` após a validação. Consulte o setup dos testes
para os requisitos de cada suíte; a porta publicada é atribuída pelo Docker.

## Fluxo de feature e merge em `main`

Crie cada alteração em uma branch `feature/<nome>` baseada em `main`. A cada `push` para `feature/**`, o GitHub executa `merge-gate`, que passa por `npm run build` e `npm test` com PostgreSQL descartável. Após sucesso, o Gate abre um pull request para `main` se ainda não houver um aberto para a branch. Escritas diretas em `main` são bloqueadas. O merge só é liberado com esse check verde na ponta atualizada em relação a `main`; o push de merge em `main` continua disparando o deployment no Render.

A funcionalidade selecionada pelo Spec Kit está em `.specify/feature.json`. Sua
especificação, plano, tarefas e instruções de validação ficam no diretório indicado.
