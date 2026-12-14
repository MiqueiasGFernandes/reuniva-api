# Feature Specification: Encerrar a sessão no Reuniva

**Criada em** 2026-12-08

## Clarifications

### Session 2026-12-08

- Q: O que a pessoa deve ver se o encerramento da sessão falhar e o servidor não confirmar a saída? → A: Informar que a saída falhou e permitir nova tentativa.
- Q: O que deve acontecer com uma operação protegida que já começou quando a pessoa encerra a sessão? → A: Permitir que operações cuja autenticação foi concluída antes da confirmação terminem; recusar autenticações concluídas depois dela.

## User Scenarios & Testing

### User Story 1 - Sair em um computador compartilhado (P1)

Ao terminar de consultar o rol, a pessoa quer encerrar a sessão para que quem usar o computador em seguida precise se autenticar.

**Prioridade e teste independente** — Este é o objetivo principal. Começar com uma sessão que permita consultar uma ficha e a relação de membros. Encerrar a sessão e verificar cada tentativa abaixo antes de entrar novamente.

1. Ao tentar reabrir a ficha pelo endereço usado antes da saída, a pessoa precisa se autenticar antes de consultar os dados.
2. Ao tentar abrir a relação em outra aba que compartilhava a sessão, a pessoa também precisa se autenticar.
3. Se uma operação protegida for solicitada com uma cópia da credencial obtida antes da saída, o servidor recusa a solicitação. A operação não produz efeitos nem devolve dados protegidos.

### Edge Cases

Se o servidor não confirmar o encerramento, a pessoa é informada de que a saída falhou e pode tentar novamente.

Operações protegidas cuja autenticação foi concluída antes da confirmação da saída podem terminar. Uma solicitação iniciada antes da saída, mas autenticada após a confirmação, deve ser recusada com a credencial encerrada.

Mesmo na primeira tentativa imediatamente após a saída, a credencial já deve ser recusada. Uma nova autenticação permite retomar as consultas autorizadas e a credencial anterior continua inválida.

## Requirements

### Functional Requirements

- **FR-001** A pessoa autenticada deve poder encerrar a sessão atual ao terminar de usar o Reuniva.
- **FR-004** Se o encerramento falhar sem confirmação do servidor, informar a falha e permitir nova tentativa.
- **FR-002** Após o encerramento, abrir uma ficha ou a relação de membros pela mesma sessão deve exigir nova autenticação.
- **FR-003** Após confirmar a saída, o servidor deve recusar novas operações protegidas solicitadas com a credencial da sessão encerrada, inclusive quando apresentada fora do computador original. Operações cuja autenticação foi concluída antes da confirmação podem terminar.

### Key Entities

- **Sessão** — período de acesso iniciado por uma autenticação e que a pessoa pode encerrar.
- **Credencial de sessão** — comprovação de acesso associada àquela sessão e cuja reutilização deve ser recusada após a saída.

## Success Criteria

### Measurable Outcomes

- **SC-001** Em ambos os destinos testados (ficha e relação), quem usar o computador após a saída precisa se autenticar para consultar os dados.
- **SC-002** Das tentativas de realizar uma operação protegida com a credencial encerrada, zero são aceitas, incluindo a primeira tentativa após a saída e outra após uma nova autenticação.

## Assumptions

O fluxo depende da autenticação existente e considera uma pessoa que já tem permissão para a consulta testada. A saída se aplica à sessão em uso.
