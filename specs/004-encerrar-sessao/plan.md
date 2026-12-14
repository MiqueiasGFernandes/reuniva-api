# Implementation Plan: Encerrar a sessão

**Branch**: `004-encerrar-sessao` | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

## Summary

Encerrar a sessão atual persistindo sua revogação antes de confirmar a saída. O reconhecimento de sessões existente consulta a revogação no servidor. A falha de confirmação deve ser comunicada ao cliente, que pode repetir a solicitação.

## Technical Context

**Language/Version**: TypeScript 5.9, Node.js 26.14.0  
**Primary Dependencies**: NestJS 12, pg, bibliotecas já instaladas  
**Storage**: PostgreSQL, tabela existente `identity_sessions`  
**Testing**: Jest, E2E HTTP e integração PostgreSQL  
**Target Platform**: servidor Node.js  
**Project Type**: API web  
**Performance Goals**: recusa imediata após confirmação, sem meta adicional de latência definida  
**Constraints**: revogação por sessão, credenciais fora de logs, operações protegidas verificam estado no servidor  
**Scale/Scope**: sessão corrente e consumidores de identidade existentes

## Constitution Check

**Antes da pesquisa — aprovado**. Usar caso de uso e port com adapters separados, validação na fronteira, dados sintéticos e testes E2E de regra de negócio. Manter autenticação distinta de autorização e preservar isolamento entre organizações. Utilizar os contratos de erro existentes e Problem Details para erros customizados. Não adicionar dependências.

**Após o desenho — aprovado condicional à implementação e validação**. Persistência de revogação e consulta existente suportam recusa entre instâncias. Testar falhas, repetição e operações protegidas. Confirmação de conformidade depende das suítes e da integração futura das telas.

## Project Structure

### Documentation (this feature)

```text
specs/004-encerrar-sessao/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── contracts/session-logout.md
```

### Source Code (repository root)

```text
src/module/identity/{domain,application,infrastructure,presentation}/
src/module/organizations/organizations.module.ts
tests/e2e/identity/
tests/integration/identity/
```

O módulo de identidade concentra o encerramento e a persistência. Os consumidores protegidos existentes devem continuar usando a verificação de sessão ativa. O aceite completo depende de integrar a ação de saída, a mensagem de falha e a nova tentativa ao cliente responsável e validar ficha, relação e abas nos respectivos consumidores. O repositório e o responsável por essa integração devem ser identificados antes da execução dessas tarefas.
