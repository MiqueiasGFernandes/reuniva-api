# Plano de implementação — Recuperar acesso à conta

**Branch** `feature/24-iam-007-recuperar-acesso` · **Data** 2026-12-15 · **Especificação** [spec.md](spec.md)

**Issue** [IAM-007 (#24)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/24) · **Pesquisa** [research.md](research.md) · **Modelo** [data-model.md](data-model.md) · **Contrato** [account-recovery.md](contracts/account-recovery.md) · **Validação** [quickstart.md](quickstart.md)

## Resumo

Implementar a recuperação de senha por e-mail, preservando respostas públicas uniformes, links de uso único por 30 minutos e invalidação imediata dos links anteriores. Uma fila durável permite retornar antes do provedor. A confirmação atualiza a senha, consome o link e revoga as sessões na mesma transação. O login passa a revalidar o hash sob bloqueio antes de persistir uma nova sessão.

## Contexto técnico

**Linguagem/versão** TypeScript 5.9.3, Node.js 26.14.0  
**Dependências** NestJS 12.6.3, `pg`, Jest 30.5.2 e capacidades existentes de identidade e e-mail  
**Armazenamento** PostgreSQL; `identity_recovery_tokens` já existe na migration 002  
**Testes** Jest E2E HTTP e integração com PostgreSQL descartável  
**Plataforma** API NestJS no Node.js 26  
**Tipo** API web  
**Metas de desempenho** Responder sem aguardar o provedor de e-mail; não há meta de vazão ou latência aprovada  
**Restrições** Segredos fora do banco e dos logs; atualização e revogação atômicas; fila compartilhada entre instâncias; nenhum vínculo organizacional alterado  
**Escopo** Solicitação e conclusão de recuperação, entrega resiliente, limitação por IP, revogação de sessões e proteção da corrida entre login e redefinição

IAM-001 (#1) e IAM-006 (#21) estão marcadas como concluídas. Para o desenvolvimento local da IAM-007, esta branch foi rebaseada sobre a branch local do IAM-006, disponibilizando o adaptador Resend e as migrations 008–010 sem modificar `main` ou publicar alterações. Antes de abrir o PR ou integrar esta feature, IAM-006 ainda precisa estar em `main`. A migration desta feature segue a sequência com o número 011.

## Verificação da Constituição

| Gate | Avaliação antes do desenho |
|---|---|
| Arquitetura e domínio | Aprovado. Casos de uso dependem de ports. PostgreSQL, HMAC e Resend permanecem em adapters. Reutilizar o modelo de conta e senha existente. |
| Segurança e privacidade | Aprovado com controles registrados. Resposta `202` uniforme, entrega fora da requisição, token armazenado somente como hash, HMAC com finalidade separada, validação e limite por IP, sem logs de dados pessoais. |
| Integridade e concorrência | Aprovado. Bloquear a conta antes de tokens e sessões. Consumo, senha e revogação transacionais. Login revalida o hash que foi verificado antes de inserir a sessão. |
| Dados e migrações | Aprovado. Reutilizar a tabela de tokens da migration 002 e acrescentar migration aditiva para a fila após a migration 010 do IAM-006. |
| Testes e qualidade | Aprovado como plano. E2E para jornadas e privacidade, integração PostgreSQL para concorrência e atomicidade, validação de configuração e adaptador de envio. |
| Dependências | Aprovado. Nenhuma dependência nova. |

## Decisões de pesquisa

A decisão sobre a fila e a derivação do token está registrada no [ADR da recuperação](adr-recovery-delivery.md).

Ver [research.md](research.md). A fila armazena uma intenção e uma referência de conta, sem e-mail ou token em texto claro. O token é reproduzível pelo worker a partir do identificador aleatório da intenção e de uma chave HMAC versionada, enquanto o banco persiste somente seu resumo. Para endereços válidos desconhecidos, registrar uma intenção sem conta e descartá-la no processamento, mantendo o mesmo passo de gravação antes da resposta `202`.

## Estrutura do repositório

### Documentação desta feature

```text
specs/009-recuperar-acesso/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/account-recovery.md
└── checklists/requirements.md
```

### Código e testes

```text
database/migrations/011_create_identity_recovery_infrastructure.sql
src/module/identity/
├── application/ports/
├── application/use-cases/
├── domain/exceptions/
├── domain/use-cases/
├── infrastructure/
├── infrastructure/providers/
└── presentation/
tests/e2e/identity/account-recovery.e2e-spec.ts
tests/integration/identity/account-recovery.integration-spec.ts
tests/unit/identity/
```

**Decisão estrutural** Reutilizar `identity_accounts`, `identity_sessions`, `identity_recovery_tokens`, o verificador e o hasher de senha, a porta de relógio e o gateway de e-mail do IAM-006. Acrescentar uma tabela enxuta de entregas duráveis e uma porta para produzir o token recuperável por chave. Não criar módulo ou dependência externa.

## Desenho

### Solicitação

Validar o DTO antes de contar a solicitação. Aplicar o limite de cinco solicitações por IP em janela fixa de 15 minutos. Para todo e-mail válido, inserir uma intenção durável e responder `202` com o mesmo corpo. A intenção desconhecida usa `account_id = null`; o worker a descarta sem enviar e-mail. Para conta ativa, bloquear a conta, invalidar os tokens ativos e cancelar intenções anteriores antes de inserir a nova intenção, tudo na mesma transação.

O worker busca intenções elegíveis com lease para execução entre instâncias. Para uma intenção ativa, deriva o mesmo token usando o identificador da intenção e a versão da chave, persiste somente o resumo na tabela existente, monta a mensagem e chama o gateway fora da transação. A chave de idempotência deriva da intenção. Após aceite, conclui a intenção e a remove quando seguro. Falhas transitórias usam retentativas com espera crescente enquanto o link estiver válido, por até 30 minutos desde a emissão. A espera na fila antes da primeira emissão não consome a validade do link. O prazo começa quando o worker registra o resumo do token pela primeira vez e não é renovado nas retentativas. Rejeição definitiva encerra a intenção e invalida seu token. Uma intenção substituída não envia mensagem.

### Conclusão e sessão

Aplicar o limite de 30 conclusões por IP em janela fixa de um minuto antes de validar o segredo, depois de validar a forma do DTO. Resolver a conta pelo resumo do token, iniciar transação, bloquear primeiro a conta e depois o token, e revalidar estado, prazo e uso. Na mesma transação, gravar o novo hash da senha, consumir o token e revogar todas as sessões.

O login continua verificando o hash fora da transação. Ao persistir a sessão, bloqueia a conta e confirma que ela segue ativa e que o hash continua igual ao hash previamente verificado. Se uma redefinição ganhou a corrida, o login retorna o erro genérico de credenciais inválidas. Se o login ganhou, a redefinição espera pelo bloqueio e revoga essa sessão ao concluir.

### Limites e privacidade

Persistir os contadores por operação, início de janela UTC e HMAC do endereço, compartilhados pelo PostgreSQL entre instâncias. Configurar a chave HMAC versionada fora do código. A migration limpa janelas e intenções vencidas pelo runner existente. Não registrar e-mail, senha, token, chave, nem identificador que revele existência da conta. Logs de entrega identificam somente etapa e resultado técnico.

## Rastreamento dos critérios

- IAM-007, resposta uniforme e envio apenas para conta ativa → US1, FR-001/002 e SC-001.
- Uso único, substituição e limite de 30 minutos → US1/US2, FR-003/006/007 e SC-002.
- Senha, sessões e corrida com login → US2/US3, FR-004/005 e SC-003.
- Limitação por origem e resposta `429` → FR-008/009 e SC-004.
- Privacidade de conta, token e logs → FR-002/010, US3 e SC-005.
- Nenhuma mudança organizacional → FR-011 e SC-006.
- Retentativas dentro da validade → FR-012 e T019.
- Retomada após reinício → SC-001 e T021.
- Recebimento em caixa de teste autorizada antes da liberação → SC-007 e T020.

## Dependências e limites de aceitação

O aceite local requer as migrations 011 e 012 e o adaptador de e-mail aprovado. A integração do IAM-006 em `main` segue necessária antes do PR ou da liberação desta feature. O E2E live do Resend depende de ambiente autorizado e pode ser opt-in. Build, testes automatizados e cenários de entrega simulada não dependem do provedor real.

## Complexidade

Sem violação constitucional ou dependência nova. A fila durável, o lease entre instâncias e o token reproduzível são necessários para combinar envio após a resposta, recuperação após reinício e armazenamento somente do resumo do segredo.
