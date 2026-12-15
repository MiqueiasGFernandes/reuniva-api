# Plano — Criar a conta de acesso de uma pessoa

**Branch** `feature/21-iam-006-create-account`  
**Issue** [IAM-006 (#21)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/21)  
**Especificação** [spec.md](spec.md)  
**Status** Revisão de reenvio implementada, com verificações pendentes em [tasks.md](tasks.md)

## Resumo

Emitir o convite por comando de operação restrito e entregar o link pelo Resend. Usar um adaptador em memória nos testes automatizados e demonstrar a entrega real em caixa autorizada. O link vence 24 horas após a emissão. O reenvio mantém o convite anterior utilizável até a aceitação do envio pelo Resend e a efetivação da troca no banco. Se a aceitação remota ocorrer e a efetivação local falhar sem possibilidade de retomada, o anterior conserva o vencimento original e o operador emite outro convite, conforme decisão confirmada pelo responsável. A confirmação cria uma conta ativa na mesma transação que registra o consumo do convite.

## Contexto técnico

API NestJS e CLI em TypeScript no Node.js 26.14.0 indicado em `.nvmrc`. Convites persistidos em PostgreSQL e validação em Jest. O piloto usa emissões individuais, sem meta específica de volume ou latência. A chamada externa tem timeout explícito e tentativas limitadas; nenhuma transação de banco permanece aberta durante a chamada. Reutilizar as portas de e-mail, hash de senha, relógio e tokens e a identidade já usada no login. O caso de uso de criação existente grava uma conta ativa de imediato. Integrar sua lógica à confirmação transacional e conferir os consumidores do provedor de identidade das organizações antes de modificar contratos compartilhados.

## Fases de design

- Fase 0 registra a estratégia de publicação, retentativa e recuperação em [research.md](research.md).
- Fase 1 define as transições no [modelo](data-model.md), as respostas no [contrato](contracts/account-invitation.md) e os cenários no [guia de validação](quickstart.md).

## Estrutura

- `src/module/identity/` contém a emissão, a confirmação e seus adaptadores.
- `database/migrations/` recebe a migração de convites.
- `tests/unit/identity/`, `tests/integration/identity/` e `tests/e2e/identity/` cobrem regras, concorrência e a jornada até o login.

## Verificação constitucional

A camada de aplicação coordena o caso de uso pelas portas. A confirmação valida o segredo e a entrada no servidor e mantém criação e consumo atômicos. Os registros operacionais excluem credenciais, tokens e dados da pessoa. A autorização atual continua sendo exercitada no limite de cada igreja. Os testes automatizados usam PostgreSQL descartável e dados sintéticos. Configurar credencial e remetente do Resend fora do código. A rotina de retenção exclui o convite sete dias após conclusão, expiração ou invalidação. Aplicar proteção contra abuso à confirmação pública, manter segredo apenas em memória durante o envio e persistir somente seu resumo. Cobrir as regras de negócio com E2E e exercitar transações e concorrência com PostgreSQL descartável. Revisão após o design sem exceções constitucionais propostas.

## Rastreabilidade

| Critério | Verificação |
| --- | --- |
| SC-001 e SC-002 | Recebimento em caixa de e-mail autorizada, recusa de login antes da confirmação, orientação de retomada, vencimento no limite de 24 horas, autenticação após a confirmação e troca do link somente após aceite e efetivação local. |
| SC-003 | E-mail existente, inclusive de conta encerrada, preserva a conta, credenciais e vínculos. Cadastro isolado segue sem credencial. A evidência dessa regra em T011 depende da entrega de MEM-001 (#6). |
| SC-004 | Uma conta recém-criada inicia sessão e recebe recusa ao tentar operação protegida sem vínculo e permissão. T013 deve verificar diretamente cadastros, contagens e vínculos entre duas igrejas quando as interfaces correspondentes estiverem disponíveis. |
| SC-005 | Confirmações simultâneas do mesmo convite produzem uma conta. T010 verifica a persistência e T019 verifica duas confirmações concorrentes pela API e o login subsequente. Após a exclusão do convite, repetir a confirmação recebe orientação genérica. Pedidos distintos para pessoas homônimas com e-mails diferentes também permanecem distintos. |
| SC-006 | Respostas e logs de falha são inspecionados para verificar ausência de dados protegidos. |

## Decisão de produto confirmada

FR-001 e SC-001 associam a substituição do link ao aceite do Resend. O desenho atual espera também a efetivação no PostgreSQL. Se o provedor aceitar o envio e a efetivação falhar de forma irrecuperável, o link novo pode chegar inutilizável. O anterior conserva a validade original e a recuperação ocorre por nova emissão controlada. O responsável confirmou que esse comportamento é aceitável no piloto.

## Artefatos

[Decisões técnicas](research.md) · [Modelo de dados](data-model.md) · [Contrato](contracts/account-invitation.md) · [Validação](quickstart.md)
