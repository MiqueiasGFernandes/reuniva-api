# Feature Specification: Autenticar usuário para acessar sua igreja

**Feature Branch**: `003-user-auth`

**Created**: 2026-12-07

**Status**: Draft

**Issue**: [IAM-001 (#1)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/1)

## Escopo

Esta especificação cobre somente autenticar uma identidade de acesso já existente e iniciar uma sessão. Autenticação responde **quem é a pessoa**; não concede acesso a uma igreja. Vínculos, permissões, consultas ao rol, logout, recuperação de senha e criação da conta têm critérios próprios nas issues relacionadas abaixo.

## Esclarecimentos

- A pessoa entra com e-mail e senha gerenciados pelo Reuniva.
- A criação da primeira conta é separada e está em [IAM-006 (#21)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/21).
- Uma conta ativa pode iniciar sessão mesmo sem vínculo organizacional; o login não consulta nem depende do vínculo.
- A ficha de membro não cria credenciais de acesso; essa separação é coberta por [IAM-006 (#21)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/21).
- A sessão expira 24 horas após a entrada.
- Recuperação de conta está em [IAM-007 (#24)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/24). Logout está em [IAM-002 (#2)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/2).
- Vínculo e autorização organizacional são cobertos por [ORG-003 (#23)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/23), [IAM-003 (#3)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/3), [IAM-004 (#4)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/4), [IAM-005 (#5)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/5) e [ROL-003 (#12)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/12).

## Cenários de usuário e testes

### US1 — Iniciar sessão com uma conta existente

**Prioridade**: P1

Uma pessoa com conta ativa entra com seu e-mail e senha e recebe uma credencial de sessão. O cenário é testado via HTTP, sem exigir igreja, vínculo, permissão ou dados do rol.

**Critérios de aceite**

1. **Dado** uma conta ativa com credenciais válidas, **quando** a pessoa envia e-mail e senha, **então** a API responde `200` com `accessToken` e persiste a sessão com validade de 24 horas.
2. **Dado** uma conta ativa sem vínculo organizacional, **quando** a pessoa entra, **então** a sessão é iniciada sem consultar nem depender do vínculo.
3. **Dado** e-mail desconhecido, senha incorreta ou conta encerrada, **quando** a pessoa tenta entrar, **então** a API responde com o mesmo `401` sem indicar qual condição falhou.
4. **Dado** um corpo inválido ou incompleto, **quando** a pessoa tenta entrar, **então** a API responde `400`.

## Requisitos funcionais

- **FR-001**: O sistema MUST autenticar com e-mail e senha de uma conta ativa existente.
- **FR-002**: Uma autenticação válida MUST emitir uma sessão identificada por `accessToken` e válida por 24 horas desde a entrada.
- **FR-003**: Uma conta ativa MUST poder iniciar sessão sem que o login consulte ou dependa de vínculo organizacional.
- **FR-004**: E-mail desconhecido, senha incorreta e conta encerrada MUST resultar em respostas `401` equivalentes, sem indicar qual condição falhou.
- **FR-005**: O endpoint MUST validar e-mail e senha obrigatórios e rejeitar campos desconhecidos.
- **FR-006**: O segredo de sessão em texto puro MUST NOT ser persistido; persistir somente seu resumo criptográfico.

## Critérios de sucesso

- **SC-001**: Os cenários HTTP de credenciais válidas retornam sessão utilizável, mesmo sem vínculo organizacional.
- **SC-002**: Os cenários de e-mail desconhecido, senha incorreta e conta encerrada retornam respostas `401` equivalentes.
- **SC-003**: O teste confirma validade de 24 horas.

## Pressupostos

- As contas usadas nos testes são preexistentes ou fixtures sintéticas; o fluxo de criação e a separação entre ficha e credencial pertencem a IAM-006 (#21).
- A autorização é verificada pelo recurso organizacional que cada operação acessa. O aceite de IAM-001 não depende da implementação dessas operações.
