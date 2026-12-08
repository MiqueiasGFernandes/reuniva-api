# Validação — ORG-001

## Validar o modelo SQL

Na raiz do repositório, use Docker com Compose v2 para abrir uma instância descartável, sem publicar porta no host.

~~~sh
(
  project="org001-model-$(date +%s)-$$"
  compose_file="$(mktemp)"
  trap 'docker compose -p "$project" -f "$compose_file" down --volumes && unlink "$compose_file"' EXIT
  cat > "$compose_file" <<'YAML'
services:
  database:
    image: postgres:19.0
    environment:
      POSTGRES_USER: org001
      POSTGRES_DB: org001
      POSTGRES_HOST_AUTH_METHOD: trust
    healthcheck:
      test: ["CMD", "pg_isready", "-U", "org001", "-d", "org001", "-h", "127.0.0.1"]
      interval: 1s
      timeout: 3s
      retries: 30
YAML
  docker compose -p "$project" -f "$compose_file" up -d --wait &&
    docker compose -p "$project" -f "$compose_file" exec -T -u postgres database \
      psql -X -v ON_ERROR_STOP=1 -U org001 -d org001 \
      < specs/001-register-organization/database-model.sql
)
~~~

O resultado esperado é a criação da tabela `organization_registrations` e do índice de vencimento. O Compose remove a instância temporária ao sair. O recurso pertence ao projeto Compose criado pelo comando.

## Validar a aplicação após a implementação

Com Node.js 26 LTS e Docker Compose, executar `npm ci`, `npm run build` e `docker compose -f docker-compose.yml up -d --wait`. O comando `npm run test:e2e` deve aplicar as migrations SQL na base isolada, inicializar o app Nest de testes e usar o [contrato público](contracts/openapi.yaml). Executar `npm run test:integration` para verificar os fluxos internos com PostgreSQL e `npm run test:unit` para as verificações isoladas. Encerrar o banco de teste com `docker compose -f docker-compose.yml down`.

| Aceite | Resultado esperado |
|---|---|
| SC-001 | Cinco omissões individuais identificam o campo. Ausência de autenticação ou de aceite impede o envio. Um pedido aceito segue pendente e conclui com zero membros após a designação autorizada. |
| SC-002 | Repetições com a mesma chave e conta, inclusive concorrentes, mantêm a identificação e criam uma organização. Dados diferentes na mesma chave resultam em conflito. Uma segunda conta com a mesma chave inicia um pedido independente. |
| SC-003 | Os cadastros coincidentes recebem identificações distintas. A mantém sua ficha, B começa vazio. O acesso indevido falha e preserva sigilo. |
| SC-004 | Se uma ação administrativa global vier a integrar o fluxo, validar autorização e trilha de responsável, ação e momento. |
| SC-005 | O titular consulta e retoma o pedido pendente. Compare o `404` de uma conta indevida com o de um identificador inexistente. |
| SC-006 | No limite exato de 30 dias, retomada e designação tardia falham. A base guarda apenas o marcador. Repetir a chave original falha, um novo pedido pode começar e a remoção da conta apaga seu marcador. Pedidos concluídos ou ainda no prazo seguem disponíveis. |
| SC-007 | Excluir uma conta com pedido pendente remove os dados e impede designação posterior. Testar também a disputa com designação e confirmar a preservação dos cadastros já concluídos e dos pedidos de outras contas. |
| SC-008 | Corrigir por PUT antes do prazo mantém identificação e vencimento. Reenviar o POST original devolve os valores corrigidos sem criar outro cadastro. Comparar o erro de outra conta com o de pedido inexistente. Edição após vencimento ou conclusão falha. |

Usar Faker com semente fixa, relógio controlado e transações coordenadas para testar concorrência e o limite do prazo sem esperar pelo relógio de parede. A jornada integrada com IAM, ORG-002 e rol usa os contratos dessas funcionalidades. A evidência do descarte consulta a linha no PostgreSQL além de verificar sua indisponibilidade pela API.

## Evidências da implementação

- Ambiente validado com Node.js 26.14.0 e PostgreSQL 19.0. A instalação limpa, o build Nest, a aplicação da migration, a inicialização compilada e a validação estrutural do OpenAPI passaram. Após as correções da revisão, as seis suítes E2E passaram com 21 testes em ordem padrão e com `--randomize --seed=1001`. A aplicação compilada respondeu `401 UNAUTHORIZED` ao POST sem autenticação.
- A primeira execução do contrato HTTP recebeu `404` nas rotas ainda ausentes. Os três cenários adicionais do ciclo de vida falharam antes do registro do serviço no Nest. Os cenários de reenvio e isolamento foram executados após a implementação correspondente.
- Os E2E usam HTTP real, um esquema PostgreSQL exclusivo por suíte, IAM e designação substituídos nas portas e um rol sintético por organização no teste de isolamento. IAM, ORG-002 e rol ainda precisam ser verificados com os adapters reais. Nenhuma ação administrativa global participa da jornada pública.
- O ambiente sem adapter de identidade recusa o acesso. A conexão é configurada por `DATABASE_URL`, e as chaves de HMAC ficam em `REGISTRATION_HMAC_KEY_V<n>` como 32 bytes em hexadecimal. A maior versão configurada assina novos pedidos. Versões anteriores continuam necessárias enquanto forem referenciadas.
- O prazo encerra a disponibilidade no instante limite. Se a designação atravessar o prazo, a transação reverte a designação e descarta os dados do pedido. O descarte reconcilia a base na inicialização, agenda a próxima execução pelo vencimento conhecido mais próximo e volta a consultar a base em até 30 segundos após cada varredura. As falhas individuais são registradas por contagem e os demais pedidos vencidos continuam a ser processados em lotes.
- A auditoria de produção retornou zero vulnerabilidades. A auditoria completa apontou 18 alertas moderados no grafo de desenvolvimento, associados a `glob` e `minimatch`. O gate de auditoria completa segue pendente.
