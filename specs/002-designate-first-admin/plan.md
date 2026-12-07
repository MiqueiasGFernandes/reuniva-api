# Plano de implementação — Primeira administração da igreja

**Funcionalidade** ORG-002 · **Seleção Spec Kit** `002-designate-first-admin` · **Data** 2026-12-07

**Especificação** [spec.md](spec.md)

## Summary

A conta solicitante consulta o cadastro pendente, conhece os poderes iniciais e confirma sua própria designação. A conclusão, o vínculo administrativo e a evidência de auditoria são persistidos atomicamente. O histórico de primeira designação sobrevive à revogação do acesso.

## Technical Context

TypeScript 5.9.3, Node.js 26.14.0, NestJS 12.6.3, PostgreSQL com `pg`, migrations SQL e Jest. A API usa `/api/v1`. O piloto não define volume ou meta numérica de latência. O projeto possui a ORG-001 implementada, mas os providers de identidade e designação retornam indisponibilidade. IAM #21, concessões #3 e #4 e revogação #5 são dependências de integração, não se presumem implementadas.

## Constitution Check

| Gate | Antes e depois do design |
|---|---|
| Arquitetura e domínio | Aprovado no desenho. Usar entidades, portas e casos de uso existentes, com adapters de HTTP e persistência. |
| Segurança e isolamento | Aprovado no desenho. Autenticar no servidor, conferir titularidade e negar acesso entre organizações sem revelar existência. |
| Integridade, privacidade e auditoria | Aprovado no desenho. Histórico único, vínculo e conclusão transacionais, com auditoria sem conteúdo do rol. |
| TDD e testes | Aprovado no desenho. Cenários E2E de negócio, concorrência e testes de integração para persistência. A jornada real depende das integrações indicadas. |

## Project Structure

- `src/module/organizations/` contém a conclusão, as portas e o controller de cadastro.
- `database/migrations/` contém migrations SQL versionadas.
- `tests/e2e/` e `tests/integration/` cobrem jornada e persistência.
- [research.md](research.md), [data-model.md](data-model.md), [contrato](contracts/designation.md) e [quickstart.md](quickstart.md) detalham o desenho.

## Design

Reutilizar `CompleteOrganizationRegistrationUseCase` e `RegistrationDesignation`, preservando a ordem de bloqueio conta → pedido, a consulta do relógio após bloqueio e o savepoint que reverte a designação se o prazo vencer durante a operação. Expor confirmação autenticada e explícita. A identidade vem da sessão, nunca do corpo. Para repetição da confirmação pelo mesmo titular, adaptar o tratamento de `completed` para reconhecer a designação original e devolver o mesmo resultado sem criar novos vínculos ou auditorias. Um pedido já concluído sem evidência compatível não habilita nova designação.

A implementação da porta grava designação histórica, autoridade inicial e auditoria na mesma transação usada pela conclusão. Aplicar unicidade por organização no banco. A autoridade inicial permite administrar vínculos e conceder permissões do rol, sem conceder leitura ou edição do rol implicitamente. Adaptar os contratos das dependências existentes quando disponíveis, sem criar implementações fictícias para produção. Falhas de integração revertem a operação. Testar a corrida com expiração, exclusão de conta, repetição e contas distintas.

A execução do ensaio completo depende de IAM e dos módulos de concessões e rol. Até sua disponibilidade, validar as fronteiras com substitutos apenas nos testes e registrar a jornada integrada como pendente.
