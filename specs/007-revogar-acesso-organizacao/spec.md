# Especificação: Revogar o acesso de uma pessoa à igreja

**Feature Branch**: `feature/5-iam-005-revoke-access`  
**Criada em**: 2026-12-14  
**Estado**: Aprovada pelo responsável em 2026-12-14  
**Issue**: [IAM-005 (#5)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/5) — aberta, prioridade P0

**Entrada**: Permitir que a administração retire o acesso de quem deixa de atuar naquela igreja.

## Limite e dependências

Esta Issue cobre o encerramento administrativo do vínculo ativo de uma pessoa com uma igreja e a interrupção imediata dos acessos concedidos por esse vínculo. Uma permissão de rol isolada não equivale ao vínculo: a concessão e a retirada de permissões continuam sob [IAM-003 (#3)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/3) e [IAM-004 (#4)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/4). O término de vínculo deve encerrar as permissões associadas àquela igreja.

A [ORG-003 (#23)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/23) depende da revogação definida nesta Issue para impedir que repetir uma solicitação antiga restaure o acesso. A evolução mais ampla de ORG-003, como convites e autosserviço, permanece fora deste escopo. A regra já aprovada para gestão de vínculos também se aplica: o último vínculo administrativo só pode terminar se outro administrador permanecer ativo.

## Cenários de usuário e testes

### História 1 — Retirar o acesso de uma pessoa (P1)

Uma pessoa administradora quer retirar o acesso de alguém que deixou de atuar na igreja sob sua responsabilidade.

**Prioridade**: Impede que uma pessoa continue consultando ou alterando dados da igreja depois que sua atuação termina.

**Teste independente**: Preparar duas igrejas, uma pessoa administradora autorizada em A e uma pessoa com permissões em A e B. Revogar o vínculo em A e tentar novamente operações protegidas em ambas as igrejas.

**Cenários de aceite**:

1. **Dado** um vínculo ativo e uma pessoa administradora autorizada na igreja A, **quando** ela revoga o vínculo de outra pessoa, **então** a confirmação ocorre somente depois que o acesso dessa pessoa a A foi encerrado.
2. **Dada** uma sessão já aberta pela pessoa cujo vínculo foi encerrado, **quando** ela tenta uma nova operação protegida em A, **então** a operação é recusada, sem executar efeitos nem devolver dados protegidos.
3. **Dada** uma pessoa vinculada e autorizada nas igrejas A e B, **quando** seu vínculo com A é encerrado, **então** o acesso a A é recusado e o acesso autorizado a B continua funcionando.
4. **Dada** uma revogação confirmada, **quando** a administração consulta o histórico de acesso, **então** o evento identifica igreja, autora, pessoa afetada, ação e momento sem incluir dados pessoais das fichas.

### História 2 — Impedir revogação sem autoridade (P1)

Uma pessoa sem autoridade administrativa na igreja não deve conseguir retirar o acesso de outra pessoa.

**Teste independente**: Tentar revogar o vínculo sem sessão válida, com permissão apenas de manutenção ou consulta, ou com administração apenas em outra igreja; conferir que o estado e o histórico não mudam.

**Cenários de aceite**:

1. **Dada** uma pessoa sem autoridade administrativa vigente em A, **quando** tenta revogar um vínculo em A, **então** a operação é recusada e não altera vínculo, permissões ou histórico.
2. **Dada** uma pessoa administradora somente em B, **quando** tenta revogar um vínculo em A, **então** a operação é recusada sem revelar informações reservadas de A.

### História 3 — Preservar uma administração ativa (P1)

A igreja deve continuar tendo pelo menos uma pessoa administradora com vínculo ativo.

**Teste independente**: Tentar encerrar o último vínculo administrativo e, em seguida, repetir o cenário com duas revogações concorrentes de administradores.

**Cenários de aceite**:

1. **Dado** o último vínculo administrativo ativo em A, **quando** alguém tenta encerrá-lo, **então** a operação é recusada e o vínculo permanece ativo.
2. **Dados** dois vínculos administrativos ativos em A e tentativas concorrentes de encerrá-los, **quando** ambas são processadas, **então** no máximo uma é concluída e pelo menos uma administração permanece ativa.

### Casos de borda

- Uma falha recuperável ao registrar a auditoria não restaura o acesso: a revogação confirmada permanece efetiva, gera aviso operacional sem dados das fichas e não tenta gravar o mesmo evento novamente, conforme a decisão registrada para acesso ao rol.
- Se a transação que encerra o vínculo não puder ser confirmada, o sistema não informa sucesso.
- Um novo vínculo futuro não reativa permissões anteriores; elas exigem nova concessão autorizada.

## Requisitos

### Requisitos funcionais

- **FR-001** Somente uma pessoa autenticada com autoridade administrativa vigente na igreja pode encerrar o vínculo de outra pessoa nessa igreja.
- **FR-002** Ao confirmar o encerramento, o acesso da pessoa à igreja deve cessar imediatamente para novas operações protegidas, inclusive em sessões já abertas.
- **FR-003** O encerramento deve afetar somente o vínculo e as permissões da igreja indicada. Vínculos e permissões em outras igrejas devem permanecer inalterados.
- **FR-004** Tentativas sem autoridade devem ser recusadas pelo servidor, sem alterar vínculo, permissões ou histórico e sem revelar dados reservados de outra igreja.
- **FR-005** Cada revogação confirmada deve permitir identificar no histórico a igreja, quem agiu, quem foi afetado, a ação e o momento, sem copiar dados pessoais das fichas. Se o registro falhar de forma recuperável, manter a revogação e gerar aviso sem nova tentativa.
- **FR-006** O encerramento do último vínculo administrativo ativo de uma igreja deve ser recusado, inclusive quando concorre com outro encerramento, de modo que pelo menos um administrador continue ativo.
- **FR-007** Encerrar o vínculo deve encerrar as permissões concedidas por esse vínculo. Um vínculo futuro exige novas concessões antes de restaurar o acesso ao rol.

### Entidades principais

- **Vínculo** — associação entre uma conta e uma igreja, ativa ou encerrada, com histórico preservado.
- **Permissão** — autorização de consulta ou manutenção concedida para uma pessoa em uma igreja; não sobrevive ao encerramento do vínculo correspondente.
- **Evento de acesso** — registro que identifica a igreja, autora, pessoa afetada, ação e instante da revogação.

## Critérios de sucesso

- **SC-001** Após a confirmação da revogação, zero novas operações protegidas na igreja encerrada são aceitas com base naquele vínculo, incluindo tentativas em sessões já abertas.
- **SC-002** Em todos os ensaios com duas igrejas, a revogação em A bloqueia o acesso a A e preserva os vínculos e permissões existentes em B.
- **SC-003** Toda revogação confirmada com auditoria disponível permite identificar igreja, autora, pessoa afetada, ação e momento; falha recuperável de auditoria produz aviso sem reativar o acesso.
- **SC-004** Nenhuma sequência concorrente de encerramento deixa a igreja sem vínculo administrativo ativo.

## Premissas

- A pessoa administradora e a pessoa afetada já possuem identidade e vínculo ativo.
- A autenticação existente continua válida para a conta; esta operação encerra somente o acesso à igreja indicada.
- A operação não cria vínculo, convite ou permissões. Essas jornadas seguem em ORG-003 (#23) e nas Issues de permissões correspondentes.
- Os ensaios usam contas e igrejas sintéticas.
