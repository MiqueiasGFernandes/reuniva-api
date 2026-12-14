# Plano de implementação — Primeira administração da igreja

**Funcionalidade** ORG-002 · **Seleção Spec Kit** `002-designate-first-admin` · **Data** 2026-12-07

**Especificação** [spec.md](spec.md), aprovada pelo responsável em 2026-12-14.

**Revisão técnica** 2026-12-14 · Plano revisado aprovado pelo responsável em 2026-12-14.

## Summary

A conta solicitante consulta o cadastro pendente, conhece os poderes iniciais e confirma sua própria designação. A conclusão, o vínculo administrativo e a evidência de auditoria são persistidos atomicamente. O histórico de primeira designação sobrevive à revogação do acesso.

## Technical Context

TypeScript 5.9.3, Node.js 26.14.0, NestJS 12.6.3, PostgreSQL com `pg`, migrations SQL e Jest. A API usa `/api/v1`. O piloto não define volume ou meta numérica de latência. A ORG-001, a autenticação real de sessões e as migrations 003 (vínculos) e 004 (permissões e auditoria do rol) estão disponíveis no workspace. A implementação do provider real e seus resultados estão registrados no [quickstart](quickstart.md#implementação-do-marco-em-2026-12-14). Concessão e retirada de manutenção já possuem rotas reais; concessão independente de consulta, encerramento de vínculos e operações de fichas continuam pendentes. Não adicionar dependências.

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

Reutilizar `CompleteOrganizationRegistrationUseCase` e `IRegistrationDesignationPort`, preservando a ordem de bloqueio conta → pedido, a consulta do relógio após bloqueio e o savepoint que reverte a designação se o prazo vencer durante a operação. Expor confirmação autenticada e explícita. A identidade vem da sessão, nunca do corpo. Para repetição da confirmação pelo mesmo titular, adaptar o tratamento de `completed` para reconhecer a designação original e devolver o mesmo resultado sem criar novos vínculos ou auditorias. Um pedido já concluído sem evidência compatível não habilita nova designação.

A implementação da porta grava designação histórica, autoridade inicial e auditoria na mesma transação usada pela conclusão. Aplicar unicidade por organização no banco. A autoridade inicial permite administrar vínculos e conceder permissões do rol, sem conceder leitura ou edição do rol implicitamente. Adaptar os contratos das dependências existentes quando disponíveis, sem criar implementações fictícias para produção. Falhas de integração revertem a operação. Testar a corrida com expiração, exclusão de conta, repetição e contas distintas.

A primeira designação usa identidade e vínculo administrativo reais e não depende de fichas nem da concessão independente de consulta. SC-001 será verificado pela concessão real de manutenção a outra conta já vinculada em A e pela auditoria correta dessa concessão. O fluxo real de convite/vínculo e o CRUD de fichas pertencem às funcionalidades respectivas e não são pré-requisitos de ORG-002.


## Desenho revisado para implementação

- Reutilizar `CompleteOrganizationRegistrationUseCase`; o adapter HTTP autentica a
  sessão por um caso de uso com contrato no domínio e chama a conclusão existente.
  Validar UUID e DTO com `confirm` exatamente `true` pelo ValidationPipe. Não criar
  outra implementação das regras de prazo e titularidade.
- A próxima migration disponível (005, conferir sequência na execução) cria
  `organization_first_administrators`: organização como chave primária e FK,
  autora e destinatária como FKs para contas, vínculo como FK para o episódio da
  003, ação de primeira designação e instante UTC. Exigir autora igual à
  destinatária. O registro histórico é a própria evidência de auditoria da
  designação; não inserir esse evento em `roster_access_audit`, cujo contrato
  aceita somente concessão/retirada de capacidades do rol. Preservar referências
  com restrição de exclusão. Não preencher dados históricos presumidos.
- Implementar o provider real de `REGISTRATION_DESIGNATION` com ports tipados
  conforme os padrões atuais. Na transação da conclusão, criar episódio
  administrativo ativo e registro histórico juntos. Gerar UUID pelo port de
  identificadores e obter instante pelo port de relógio. Manter a conta bloqueada
  antes do pedido; o episódio só é criado após ambos. Não promover silenciosamente
  um vínculo preexistente incompatível: falhar e reverter a operação.
- Para pedido `completed`, reconhecer sucesso apenas se o histórico corresponder
  à igreja e à conta solicitante. Não exigir vínculo ainda ativo nem recriá-lo:
  a repetição confirma o resultado histórico, sem restaurar autoridade revogada.
  Sem histórico compatível, manter conflito. Unicidade por organização protege
  contra nova primeira designação. Preservar as estratégias de falha e o savepoint
  que reverte efeitos se o prazo vencer durante a designação.
- Expor leitura de um único evento de primeira designação por igreja conforme o
  contrato revisado. Reutilizar `AccessRosterAdministrationUseCase` para autenticar
  e bloquear conta e vínculo administrativo na mesma transação da leitura, após
  conferir sua interface. A consulta usa um port específico de histórico e filtra
  por organização no banco. Não adicionar paginação para um registro único.
- Registrar providers e casos de uso em `OrganizationsModule`. Preservar os
  contratos existentes de cadastro, a rota de auditoria de permissões e fixtures;
  adaptar o harness para aplicar a nova migration quando usar o provider real.

## Ordem de execução e validação

1. Revisar as tarefas existentes sem perder seus IDs, alinhando-as a este desenho
   antes da implementação.
2. Escrever testes de persistência antes da migration e cenários HTTP antes das
   alterações de casos de uso e controller. Confirmar falha pelo comportamento
   esperado, usando contas, sessões e vínculos reais em banco descartável.
3. Cobrir titularidade, corpo inválido, isolamento A/B, unicidade, repetição após
   revogação, conflito sem histórico, prazo no limite, exclusão da conta,
   concorrência e rollback de vínculo/histórico/conclusão, inclusive falha após
   gravação e vencimento durante a designação.
4. Cobrir consulta da auditoria por administração ativa da própria igreja e recusa
   para sessão inválida, outra igreja, vínculo encerrado e consulta/manutenção
   isoladas. Confirmar autoridade antes de consultar a existência do histórico.
5. Executar build e suítes unitária, integração e E2E. Registrar separadamente o
   resultado do marco e os cenários integrados ainda bloqueados. A criação real de
   vínculo administrativo desbloqueia a autoridade inicial da 005, mas não entrega
   convites, encerramento, concessão de consulta ou fichas.

## Constitution Check após revisão

Desenho compatível com ports, domínio independente, TDD, transações, auditoria e
negação por padrão. Nenhuma exceção solicitada. Aprovação do desenho não equivale
à execução de testes nem ao aceite integrado; validar as garantias na implementação.

## Critério de aceite atualizado em 2026-12-14

ORG-002 não exige CRUD ou convite/vínculo real da secretaria. SC-001 é demonstrado
pela confirmação da designação real, concessão de manutenção pela rota real a
uma conta com vínculo ativo preparado no teste e conferência de autoria no
histórico de IAM-003. Os testes específicos passaram; o resultado detalhado está
em [quickstart](quickstart.md#critério-atualizado-sem-dependência-de-fichas-em-2026-12-14).
