# Modelo de persistência — ORG-001

O [script SQL](database-model.sql) materializa o desenho em uma base PostgreSQL vazia. O módulo `organizations` é dono da tabela. As migrations versionadas da implementação devem partir desse modelo.

~~~mermaid
erDiagram
    ORGANIZATION_REGISTRATIONS {
        text requester_account_id PK
        uuid idempotency_key PK
        uuid organization_id UK
        text state
        timestamptz identified_at
        timestamptz expires_at
        timestamptz completed_at
        boolean accepted_terms
        bytea original_request_mac
        integer original_request_mac_key_version
        text name
        text municipality
        text state_code
        text email
        text phone
    }
~~~

- A chave composta pela conta autenticada e pela chave de reenvio identifica a solicitação. O identificador da organização é único e se mantém entre os estados pendente e concluído. Nome, município, UF, e-mail e telefone podem coincidir entre pedidos.
- A restrição de estado exige os cinco dados e o aceite em cadastros pendentes ou concluídos. Um marcador vencido mantém os dois componentes da chave e o estado `expired`. O descarte retira também o identificador atribuído, o aceite e os horários do pedido original.
- Contas, administradores e fichas pertencem às respectivas funcionalidades. O desenho usa uma referência opaca à identidade autenticada. IAM integra a remoção dos pedidos pendentes e dos marcadores ao encerramento da conta. A conclusão com a ORG-002 exige a mesma fronteira transacional para a designação e a mudança de estado.

## Operações e concorrência

| Operação | Consistência |
|---|---|
| Envio e reenvio | Usar `INSERT ... ON CONFLICT` pela chave composta. Ler o resultado no mesmo escopo após resolver a disputa. O HMAC do payload original normalizado é imutável e inclui conta e chave do pedido. Recalcular com a versão de chave gravada e comparar em tempo constante. O mesmo payload devolve a representação atual. Payload diferente na mesma chave válida retorna conflito. Uma chave vencida retorna conflito e exige uma nova chave para um novo pedido. |
| Consulta da solicitação | Filtrar por conta autenticada e identificação. A consulta a um pedido inacessível, vencido ou inexistente devolve a mesma resposta. Consultas organizacionais passam também por vínculo e permissão. |
| Correção, designação e limpeza | Bloquear a mesma linha. A correção atualiza somente os cinco campos após verificar conta titular, estado e prazo. Após obter o bloqueio, consultar `clock_timestamp()` e comparar com `expires_at`. Um instante igual ao vencimento já exclui a conclusão. |
| Prazo e descarte | Capturar os instantes em UTC e definir o vencimento após 720 horas, sem extensão por retomada ou reenvio. Programar a limpeza para o vencimento, reconciliar pendências na inicialização e medir atraso sem incluir dados cadastrais nas métricas. A indisponibilidade do pedido começa no prazo mesmo durante uma falha da limpeza. |
| Encerramento de conta | Na mesma transação de IAM, bloquear primeiro a conta e depois remover seus pedidos pendentes e marcadores vencidos. Preservar os concluídos. Envio, correção e designação seguem a mesma ordem e verificam conta ativa após obter o bloqueio. |

Manter as chaves HMAC fora do banco e disponíveis por versão enquanto houver registros que as referenciem. Usar HMAC-SHA-256 com serialização estável dos campos normalizados. No vencimento, descartar impressão e versão junto com os dados cadastrais. Credenciais antigas não podem autorizar novas operações após o encerramento em IAM.

O índice parcial em `expires_at` permite localizar pendências vencidas. A documentação do PostgreSQL descreve os [bloqueios de linha](https://www.postgresql.org/docs/current/explicit-locking.html) e a diferença entre [relógio real e início da transação](https://www.postgresql.org/docs/current/functions-datetime.html).
