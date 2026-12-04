# Pesquisa técnica — ORG-001

## Node.js, NestJS e testes

- **Decisão.** Node.js 26.14.0 LTS, NestJS 12.6.3, Jest 30.5.2 e Faker 10.6.0 como referência inicial para o lockfile. Usar o Nest CLI para build e resolução de aliases, e a suíte Nest com `fetch` nativo em uma porta efêmera.
- **Razão.** A LTS mais recente atende o requisito de Node da suíte Nest 12. Faker e Jest têm requisitos de interoperabilidade ESM que devem ser cobertos pelo primeiro ensaio E2E.
- **Alternativas.** Um cliente HTTP de teste dedicado acrescentaria uma dependência. Usar o `tsc` diretamente exigiria resolver separadamente os aliases no código emitido.
- **Fontes.** [Node.js releases](https://nodejs.org/en/about/previous-releases) · [NestJS 12.6.3](https://github.com/nestjs/nest/releases/tag/v12.6.3) · [NestJS testing](https://docs.nestjs.com/fundamentals/testing) · [Faker e Jest](https://fakerjs.dev/guide/upgrading#jest) · [Nest CLI](https://github.com/nestjs/nest-cli/releases).

## ADR-001 — PostgreSQL e SQL versionado

**Status** Aprovado · **Data** 2026-12-04 · **Escopo** ORG-001

- **Decisão.** Usar `pg` no adapter Nest e SQL versionado. Validar o desenho em PostgreSQL 19.0 e usar Docker Compose para o banco da suíte.
- **Razão.** O fluxo usa poucas consultas e precisa explicitar a ordem de bloqueio, relógio e transição. O adapter mantém uma conexão para toda a transação.
- **Alternativas.** TypeORM e Prisma adicionam convenções de mapeamento e gerenciamento de migrations. O responsável escolheu `pg` com SQL.
- **Fontes.** [Transações do node-postgres](https://node-postgres.com/features/transactions) · [Versões do PostgreSQL](https://www.postgresql.org/support/versioning/) · [Docker Compose](https://docs.docker.com/reference/cli/docker/compose/up/).

## Vencimento e reenvio

- **Decisão.** Apagar os dados cadastrais, a evidência de aceite e a identificação da organização vencida. Preservar somente a conta e a chave como marcador enquanto a conta existir. Consultas vencidas retornam indisponibilidade a partir do instante limite, mesmo se a limpeza física estiver atrasada.
- **Razão.** O marcador permite recusar reenvios tardios da mesma solicitação. A transição usa a mesma linha e a mesma restrição de unicidade do pedido original.
- **Alternativa.** Apagar a linha inteira e impor uma janela protocolar de aceitação para chaves datadas. O responsável escolheu manter o marcador.
- **Fontes.** [Restrições PostgreSQL](https://www.postgresql.org/docs/current/ddl-constraints.html) · [Bloqueios de linha](https://www.postgresql.org/docs/current/explicit-locking.html) · [Relógio PostgreSQL](https://www.postgresql.org/docs/current/functions-datetime.html).

## Correção pendente e encerramento de conta

- **Decisão.** Usar PUT para substituir os cinco campos cadastrais do pedido pendente. Preservar a identificação, a data de vencimento e a impressão HMAC do envio original. Integrar o descarte ao encerramento da conta em IAM.
- **Razão.** Repetir o PUT aplica a mesma representação sem criar outro pedido. Comparar o reenvio com a impressão do POST original evita tanto aplicar dados antigos sobre uma correção quanto confundir um conteúdo diferente com o pedido original. Serializar a exclusão com a designação impede concluir um pedido já encerrado.
- **Alternativas.** PATCH exigiria um contrato adicional para alterações parciais. Comparar o POST com os dados correntes faria a correção mudar o significado da chave. Uma limpeza desvinculada de IAM deixaria uma janela para concluir pedidos de contas excluídas.

## Versão da API e verificação

- **Decisão.** Usar versionamento por URI do Nest, contrato OpenAPI 3.1 em YAML e Jest E2E com banco real, conforme a estratégia de testes aprovada para o Reuniva.
- **Razão.** A versão fica visível no endereço, e a suíte testa autorização, contrato HTTP, domínio e persistência pelo comportamento entregue.
- **Alternativas.** Versões em cabeçalho e uma segunda suíte de testes unitários para as mesmas regras exigiriam, respectivamente, negociação adicional no cliente e manutenção duplicada de cenários. A decisão de testes foi incorporada à [Constituição](../../.specify/memory/constitution.md).
- **Fontes.** [Versionamento NestJS](https://docs.nestjs.com/techniques/versioning#uri-versioning-type) · [OpenAPI 3.1.2](https://spec.openapis.org/oas/v3.1.2.html).
