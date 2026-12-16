# Plano de implementação — Base de vínculos para T005

Especificação [aprovada](spec.md). Recorte confirmado pelo responsável para desbloquear a T005. Desenho técnico aprovado pelo responsável em 2026-12-11 para a migration de vínculos e seus testes.

## Summary

Entregar uma migration versionada com a tabela real de vínculos organizacionais e testes de integração de suas restrições. A T005 poderá referenciar o identificador desse vínculo ao persistir permissões e auditoria.

## Technical Context

Reutilizar PostgreSQL, migrations SQL e Jest com pg existentes. A próxima migration disponível é 003_create_organization_memberships.sql, sujeita à conferência da sequência antes da implementação. Validar no banco descartável do Compose.

## Constitution Check

- Integridade referencial entre vínculo, conta e organização.
- No máximo um vínculo ativo por organização e conta.
- Histórico distinguível quando a mesma conta retorna à igreja.
- Testes de integração escritos antes da migration, com falha esperada e posterior aprovação.
- Nenhuma alteração de permissões ou concessão automática de autoridade por migração de dados existentes.
- Revisão do desenho aprovada quanto ao recorte. A jornada integrada permanece dependente dos demais marcos.

## Project Structure

- database/migrations/003_create_organization_memberships.sql contém o esquema.
- tests/integration/organization-memberships.integration-spec.ts valida restrições com dados sintéticos e migrations reais.
- specs/006-gestao-vinculos/ contém modelo, contrato de persistência e roteiro de validação.

## Execução

1. Conferir o harness PostgreSQL existente e escrever testes das restrições.
2. Criar a migration e executar os testes novamente.
3. Executar build e as suítes existentes aplicáveis.
4. Registrar o resultado e atualizar a dependência de T005 na especificação 005. A T005 continua pendente até a entrega de sua própria migration de permissões e auditoria.

## Critério de entrega

A migration aplica sobre as migrations publicadas, preserva registros anteriores, permite novo episódio após encerramento e impede vínculo ativo duplicado e referências inválidas. O contrato fica disponível para a T005.

## Evolução ORG-003

Issue: [#23 — ORG-003](https://github.com/MiqueiasGFernandes/reuniva-api/issues/23).

O plano acima registra o marco anterior. A evolução deve entregar convite organizacional por e-mail, aceite autenticado, ativação atômica do vínculo e das permissões selecionadas, saída voluntária e integração com a revogação administrativa existente. A migration 004 já contém permissões e auditoria. Confirmar no código e nos testes as operações disponíveis antes de reutilizá-las. IAM-006 estabelece a conta e verifica o e-mail. O convite de conta tem finalidade e validade próprias.

A implementação deve preservar isolamento entre igrejas, verificar autoridade vigente no envio e no aceite, impedir restauração por aceite antigo após revogação e manter ao menos um administrador. Os testes E2E devem validar os requisitos FR-001 a FR-017 e SC-001 a SC-006 com dependências reais e dados sintéticos. O desenho e os contratos da evolução orientam o detalhamento das tarefas.

## Desenho técnico proposto

Contexto confirmado em 2026-12-15. Node 26.14.0, TypeScript, NestJS, PostgreSQL e Jest existentes. A API usa `/api/v1`. O volume e a meta de latência não foram definidos. As migrations 003, 004 e 007 existem; a migration 013 foi confirmada como próxima sequência disponível. Não adicionar dependência sem justificativa.

- Criar convite organizacional próprio, com token opaco de uso único, resumo persistido e validade de sete dias. Reutilizar a porta de e-mail existente. Não reutilizar o convite de conta como vínculo.
- Na emissão, autenticar e autorizar na igreja, validar as permissões escolhidas, preservar privacidade da existência de conta e rejeitar vínculo já ativo na própria igreja. Serializar reenvio e aceite para que apenas o convite mais recente seja utilizável.
- No aceite, autenticar e verificar titularidade do endereço, validade e autoridade atual da pessoa convidante sob bloqueios compatíveis com os fluxos existentes. Criar vínculo, concessões e registro de auditoria em uma transação. Repetição de aceite não pode recriar vínculo revogado. A migration 007 não prevê evento de concessão de vínculo e precisa de evolução preservando histórico.
- Reutilizar o encerramento administrativo de IAM-005. A saída voluntária exige novo caminho, pois o caso de uso existente recusa autorrevogação. Preservar o bloqueio por igreja e a regra do último administrador.
- Adquirir bloqueios em ordem: contas em ordem determinística, igreja, vínculos, chave de e-mail por advisory lock e convite. Testar concorrência entre aceite, reenvio, cancelamento, revogação e perda de autoridade. A auditoria obrigatória do aceite é inserida diretamente na transação, sem usar o método de auditoria tolerante a falhas do rol.

### Portões constitucionais

Exigir TDD, jornadas E2E para regras de negócio, testes de integração para persistência e concorrência, autenticação e autorização no servidor, isolamento por igreja e logs sem credenciais ou dados pessoais. Gerar segredos por porta e persistir apenas seu resumo na fronteira de persistência. Documentar decisão arquitetural relevante. Os portões dependentes da implementação ainda não foram verificados.

### Integração, retomada e limpeza

- Ligar o início do IAM-006 à validação do convite vigente usando o endereço obtido no servidor. A porta interna `IStartAccountInvitationPort` delega a criação/verificação de conta ao fluxo IAM-006. Para conta existente, não enviar novo convite de conta, preservar a identidade e as credenciais e manter a mesma resposta externa. A sessão e o link organizacional continuam obrigatórios no aceite.
- Persistir um candidato antes de enviar e usar a mesma chave de idempotência e a mesma mensagem nas retomadas. Proteger o material de entrega necessário com criptografia e excluí-lo após a conclusão do envio. Em caso de resultado incerto, retomar com a mesma chave dentro da janela garantida pelo provedor. Encerrada essa janela sem confirmação, marcar falha definitiva e orientar reenvio. O aceite do convite só usa o candidato após a efetivação local. Ao efetivar, verificar na mesma transação se a tentativa continua atual, se o convite não foi cancelado e se já existe vínculo ativo. Impedir reativação por conclusão tardia.
- Aplicar a mesma ordem de bloqueios do encerramento existente, com contas em ordem determinística, organização e vínculos, seguida do convite quando necessário. Serializar cancelamento, aceite e efetivação. Manter auditoria e concessões na transação do aceite.
- Calcular a data de exclusão pelo primeiro evento terminal do convite vigente ou pelo próprio vencimento. Executar limpeza em lotes por tarefa periódica idempotente e recusar consultas e aceites após o limite de retenção mesmo se a limpeza estiver atrasada. Preservar a auditoria sem referência impeditiva à exclusão.
- Usar o [contrato HTTP](contracts/convite-organizacional.md) nos testes de autorização, estados de reenvio, retomada após reinício, resultado tardio, primeiros acessos e retenção.
