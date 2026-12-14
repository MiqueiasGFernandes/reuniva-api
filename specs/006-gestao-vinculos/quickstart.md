# Validação — Base de vínculos

Use Node de .nvmrc e as dependências já instaladas. Inicie o PostgreSQL descartável com `docker compose -f docker-compose.yml up -d --wait`.

Escreva e execute os testes de integração antes da migration, confirmando falha pela ausência da tabela. Após implementá-la, execute `npm run test:integration` e `npm run build`. Execute as suítes existentes aplicáveis para conferir regressões. Encerre o banco com `docker compose -f docker-compose.yml down`.

Verifique criação de vínculo com conta e organização reais do esquema de testes, recusa de referências inexistentes, recusa de vínculo ativo duplicado, aceitação da mesma conta em igrejas diferentes, encerramento seguido de novo episódio com outro id e preservação do histórico. Verifique recusa de término anterior ao início e de exclusão dos registros referenciados.

A suíte 005 possui cenários HTTP em falha esperada porque suas rotas ainda não existem. Registre essas falhas separadamente dos resultados deste marco.

## Resultado da implementação em 2026-12-11

Node 26.14.0 e PostgreSQL descartável do Compose utilizados. A primeira execução dos 14 testes falhou porque o arquivo da migration 003 ainda não existia. Após criar a migration, os 14 testes passaram.

`npm run build` passou. `npm test` executou 110 testes, com 103 aprovados e as sete falhas já existentes em roster-access-grant.e2e-spec.ts, causadas pelas rotas do rol ainda ausentes. As 21 demais suítes passaram, incluindo os testes novos de integridade e concorrência.

A migration 003 cria organization_memberships com referências reais, autoridade administrativa false por padrão, instantes de início e encerramento, restrição temporal e unicidade parcial do vínculo ativo. O banco de testes foi encerrado após a validação.

O esquema está disponível para a T005. A migration de permissões e auditoria continua pendente. Nenhuma migration foi aplicada a produção. As rotinas futuras que excluem contas ou organizações deverão respeitar as referências que preservam o histórico dos vínculos.
