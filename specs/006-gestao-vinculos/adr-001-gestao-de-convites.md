# ADR-001 — Gestão de convites organizacionais

- Estado: Aceita para implementação da Issue [#23 — ORG-003](https://github.com/MiqueiasGFernandes/reuniva-api/issues/23)
- Data: 2026-12-15
- Contexto: T007, revisão do contrato e da integração IAM-006

## Contexto

ORG-003 precisa convidar uma pessoa para uma igreja, ativar vínculo e permissões somente após aceite, iniciar criação/verificação de conta para quem ainda não tem conta, e preservar privacidade, histórico, auditoria e isolamento entre igrejas. IAM-006 já emite convite de conta, mas com finalidade e prazo próprios. O envio pode ser aceito pelo provedor antes de a aplicação confirmar a troca do convite.

## Decisões

1. **Manter convite organizacional separado do convite de conta IAM-006.** O primeiro identifica igreja, endereço, permissões, autoridade, token e validade de sete dias. IAM-006 continua responsável por criar/verificar a conta e mantém seu convite de 24 horas. O início de conta deriva o endereço do convite organizacional vigente no servidor; a sessão da conta correspondente e o link organizacional são exigidos para aceitar. Isso evita confundir verificação de conta com autorização de vínculo.
2. **Integrar IAM-006 por uma porta interna restrita.** Não chamar diretamente o caso de uso de emissão como se ele aceitasse o token organizacional. Reutilizar a capacidade existente de criação/verificação da conta sem expor se o endereço já está cadastrado e sem alterar credenciais de uma conta existente.
3. **Retomar somente dentro da janela idempotente do Resend.** Repetir com a mesma chave e o mesmo payload por até 24 horas. O adapter já transmite `Idempotency-Key`; após a janela sem confirmação, marcar a tentativa como irrecuperável e orientar novo envio. Fonte: [Resend — Idempotency Keys](https://resend.com/changelog/idempotency-keys).
4. **Ativar vínculo, permissões e auditoria na mesma transação.** O aceite deve bloquear e verificar autoridade, cancelamento, vigência e tentativa atual antes de persistir qualquer efeito. Repetição ou conclusão tardia não restaura um vínculo revogado.
5. **Preservar o convite anterior durante a tentativa de troca.** Só substituir após aceite do provedor e efetivação local. Falha de envio mantém o convite anterior até seu prazo original; falha local após aceitação é retomada com a chave e o payload originais.
6. **Manter saída voluntária como operação distinta da revogação administrativa.** A operação existente impede autorrevogação. A nova saída encerra apenas o vínculo da sessão na igreja escolhida, reutiliza as proteções transacionais e preserva o último administrador.

## Alternativas consideradas

- **Usar o convite IAM-006 como convite organizacional:** rejeitada porque esse registro não contém igreja nem permissões e seu token expira em 24 horas.
- **Conceder vínculo diretamente durante a emissão:** rejeitada porque o e-mail e o aceite são necessários para confirmar a identidade destinatária.
- **Gerar outra chave ou alterar conteúdo numa retomada:** rejeitada porque quebra a deduplicação do provedor e pode enviar links distintos para o mesmo estado local.
- **Permitir que o convite sobreviva à perda da autoridade de quem convidou:** rejeitada porque a autorização precisa continuar válida no aceite.
- **Reutilizar a revogação administrativa para saída pessoal:** rejeitada porque seu contrato recusa autorrevogação e não representa a intenção da própria pessoa.

## Consequências

- A migration organizacional precisa persistir o resumo do segredo, permissões escolhidas, autoria, tentativa de entrega, material temporário protegido, vencimento, estado terminal e retenção sem bloquear a exclusão do convite.
- As portas IAM-006 e de convites mantêm fronteiras explícitas; nenhuma resposta pública revela a existência de conta.
- A implementação requer testes de concorrência para aceite, troca, cancelamento, perda de autoridade e revogação.
- Recuperação após 24 horas sem confirmação não pode ser automática com garantia de não duplicidade. A administração inicia novo envio, conforme o contrato.
- O provedor concreto permanece encapsulado em `IEmailGatewayPort`; nenhuma dependência nova é necessária para esta decisão.

## Escopo que permanece para implementação

Este ADR define decisões técnicas da feature, mas não declara concluídas migration, endpoints, workers, integração IAM-006 ou ensaios E2E. Esses itens permanecem no `tasks.md`.
