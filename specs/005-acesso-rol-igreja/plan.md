# Plano de implementação — Acesso ao rol da igreja

**Branch** `005-acesso-rol-igreja` · **Data** 2026-12-08 · **Especificação** [spec.md](spec.md)

**Issues relacionadas consultadas em 2026-12-14** — [IAM-003 (#3), manutenção](https://github.com/MiqueiasGFernandes/reuniva-api/issues/3), [IAM-004 (#4), consulta independente](https://github.com/MiqueiasGFernandes/reuniva-api/issues/4), [IAM-005 (#5), revogação](https://github.com/MiqueiasGFernandes/reuniva-api/issues/5), [ROL-001 (#6), cadastro de ficha](https://github.com/MiqueiasGFernandes/reuniva-api/issues/6), [ROL-003 (#12), consulta do rol](https://github.com/MiqueiasGFernandes/reuniva-api/issues/12) e [ORG-003 (#23), vínculo](https://github.com/MiqueiasGFernandes/reuniva-api/issues/23). As Issues #3/#4/#5/#6/#12 têm critérios próprios e mantêm seu escopo; a #23 é dependência de vínculo cujo marco entregue contém somente o esquema. A conferência deve ser repetida ao retomar cada Issue.

## Summary

Permitir que a administração conceda e retire manutenção do rol, com consulta incluída enquanto a permissão estiver ativa. Autorizar cada operação por sessão, vínculo ativo e permissões da igreja. Registrar a auditoria quando possível, sem impedir a alteração de acesso se o registro falhar; emitir aviso sem nova tentativa e preservar consulta independente após a retirada.

## Technical Context

TypeScript 5.9.3, Node.js 26.14.0, NestJS 12.6.3, PostgreSQL com `pg`, migrations SQL e Jest. A API usa `/api/v1`, sessão Bearer e erros Problem Details. Não há meta de volume ou latência definida. Reutilizar autenticação de sessão e padrões de transação existentes, sem novas dependências.

A primeira designação administrativa já está implementada pela funcionalidade 002. As migrations 003 e 004 agora fornecem vínculos, permissões e auditoria. As operações reais de fichas continuam pendentes. O esquema de vínculos está disponível; a entrega efetiva ainda depende dos fluxos de gestão de vínculos e, para comprovar cadastro e correção, das operações de fichas. O desenho dessas funcionalidades permanece nos respectivos escopos. Fixtures sintéticas podem validar a fronteira desta funcionalidade, sem representar uma jornada integrada concluída.

## Constitution Check

| Gate | Antes e após o desenho |
|---|---|
| Arquitetura | Aprovado no desenho. Casos de uso e domínio com portas, adapters HTTP e PostgreSQL, sem duplicar identidade. |
| Segurança e privacidade | Aprovado no desenho. Negação por padrão, validação atual de sessão, vínculo e autorização na igreja; auditoria sem conteúdo das fichas. |
| Integridade | Aprovado no desenho. Alteração principal transacional, auditoria isolada por savepoint, unicidade e serialização contra retirada e perda de vínculo. Falhas recuperáveis de auditoria geram aviso após o commit; falha da transação principal não produz sucesso. |
| TDD e qualidade | Aprovado como plano. E2E para jornadas e isolamento, integração para concorrência e persistência. Fluxo integrado depende das funcionalidades citadas. |

## Project Structure

- `src/module/identity/` fornece autenticação da sessão existente.
- `src/module/organizations/` integra autoridade, vínculo e transações organizacionais; definir portas específicas para autorização do rol.
- `database/migrations/` recebe persistência versionada para permissões e auditoria, integrada ao episódio de vínculo da migration 003.
- `tests/e2e/` cobre as jornadas de negócio e `tests/integration/` a integridade concorrente.
- [research.md](research.md), [data-model.md](data-model.md), [contrato](contracts/access.md) e [quickstart.md](quickstart.md) detalham as decisões.

## Design

A sessão identifica a conta e nunca fornece, sozinha, autoridade organizacional. Para cada comando, validar sessão, vínculo ativo e autoridade administrativa na organização solicitada; recusar concessão ou retirada da própria permissão, conforme FR-001. A implementação atual verifica essa distinção. Operações de rol devem consultar a autorização vigente em sua própria transação, incluindo vínculo ativo. A permissão de manutenção concede leitura e escrita; consulta independente permanece após sua retirada. A autoridade administrativa não concede leitura do rol implicitamente, conforme ORG-002.

Concessão e retirada são idempotentes: repetição sem mudança de estado retorna sucesso sem novo evento de auditoria. Uma mudança efetiva tenta registrar auditoria em savepoint na transação principal; se a inserção falhar e a transação puder ser recuperada, reverter ao savepoint, concluir a alteração e emitir aviso após o commit, sem nova tentativa. Se conexão, recuperação do savepoint ou commit falharem, não afirmar que a mudança foi confirmada. O término do vínculo encerra as permissões de consulta e manutenção atomicamente com o vínculo e tenta registrar um evento por permissão encerrada, isolando cada falha de auditoria; um novo vínculo exige nova concessão para recuperar o acesso. A integração depende do futuro fluxo de encerramento da 006. Usar bloqueios transacionais em ordem consistente com os fluxos de identidade e vínculo para impedir que uma operação autorizada use vínculo ou permissão revogada concorrentemente. Negar por padrão se a integração necessária estiver indisponível. O acesso cruzado não pode revelar existência de fichas.

## Dependências e limites de aceitação

A integração real exige fluxos de gestão de vínculos, ainda ausentes, além de implementação de fichas para comprovar a jornada completa. Concessão de consulta e gestão de vínculos são dependências separadas. Os testes de autorização podem preparar vínculos e consulta diretamente em ambiente isolado. A implementação não está concluída para aceite integrado enquanto essas dependências não existirem e os cenários completos não passarem.

A consulta à auditoria exige sessão válida e vínculo administrativo ativo na igreja consultada. Filtrar os eventos por igreja antes da paginação.

A mudança do contrato de auditoria permite `actorAccountId` nulo e acrescenta `membership_end`; consumidores existentes devem ser adaptados. O fluxo real de encerramento ainda não existe: sua futura implementação deve aplicar o encerramento transacional e a tentativa de auditoria em todos os caminhos de término autorizados. O aviso não contém dados pessoais de fichas nem substitui o histórico.

## Estado após revisão do plano

T029 adaptou a concessão e retirada, e T028 verificou que o aviso ocorre antes da resposta de sucesso, após a transação concluir. A validação integrada do término de vínculo e das fichas permanece dependente das funcionalidades correspondentes. O aviso pode sinalizar perda de histórico, mas não o reconstrói.
