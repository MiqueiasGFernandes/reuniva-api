# Contrato proposto — convite organizacional

Issue de origem: [#23 — ORG-003](https://github.com/MiqueiasGFernandes/reuniva-api/issues/23).

As rotas abaixo usam o prefixo /api/v1 e os erros seguem RFC 9457. UUIDs identificam igrejas e convites. Respostas com credenciais ou dados do convite usam Cache-Control: no-store.

- Emissão exige sessão e autoridade atual na igreja. Recebe endereço e permissões independentes. A resposta não revela se existe conta. Vínculo já ativo na mesma igreja é informado à administração autorizada, sem alterar permissões.
- O convite vale sete dias e identifica igreja, destinatário, autoria e permissões. A substituição exige aceite do provedor e efetivação local. Se o envio falhar, informar a administração. Se a efetivação falhar após o aceite do provedor, retomar a mesma troca. Enquanto ela não for efetivada, o convite anterior conserva o prazo original e o novo fica indisponível. Se a troca for irrecuperável, orientar a administração a reenviar.
- O convite dá início ao IAM-006 para quem precisa criar e verificar a conta. O aceite exige sessão de conta ativa com o e-mail correspondente e o link recebido nesse endereço. No vencimento, com convite substituído ou após perda de autoridade, recusar sem criar vínculo ou concessão. A conta diferente não consome o convite.
- O início do IAM-006 recebe o e-mail obtido do convite vigente no servidor. A resposta permanece uniforme para conta existente ou inexistente; para conta existente, preservar conta e credenciais. O convite organizacional continua sendo necessário para aceitar o vínculo.
- Aceite válido confirma vínculo, permissões selecionadas e auditoria atomicamente. Repetição não duplica efeitos nem restaura acesso após revogação.
- Saída voluntária encerra somente o vínculo da igreja indicada e suas permissões, preserva histórico e impede término do último administrador, inclusive em concorrência.
- Administração autorizada na própria igreja pode cancelar convite pendente. Após confirmação, o link fica inutilizável mesmo em disputa com o aceite (FR-016).
- Excluir os dados do convite sete dias após aceite, cancelamento, substituição ou vencimento e preservar a auditoria separadamente. Após a exclusão, recusar o aceite (FR-007 e FR-017).

| Método e rota | Entrada e autorização | Sucesso |
|---|---|---|
| POST /organizations/{organizationId}/membership-invitations | Sessão administrativa e autoridade na igreja. JSON com email e permissions, lista sem duplicatas com read e/ou maintenance | 201 com invitationId e expiresAt após efetivação. 202 com invitationId enquanto a troca estiver em recuperação |
| GET /organizations/{organizationId}/membership-invitations/{invitationId} | Mesma autorização administrativa | 200 com status e expiresAt quando aplicável. Expor falha definitiva com orientação de reenvio |
| POST /membership-invitations/account-requests | JSON com token do convite vigente. O servidor obtém o e-mail do próprio convite | 202 com resposta uniforme para solicitação válida, exista ou não conta |
| GET /membership-invitations/acceptances | Link do e-mail com segredo no fragmento | 200 com página para entrar e aceitar ou solicitar criação de conta |
| POST /membership-invitations/acceptances | Sessão ativa e JSON com token. O e-mail da sessão deve corresponder ao destino | 204 no aceite efetivado ou repetição pelo destinatário durante a retenção, sem restaurar acesso |
| DELETE /organizations/{organizationId}/membership-invitations/{invitationId} | Sessão administrativa e autoridade na igreja. Sem corpo | 204 após cancelar convite pendente |
| DELETE /organizations/{organizationId}/memberships/current | Sessão da própria pessoa. Sem corpo | 204 após confirmar a saída e encerrar as permissões |

Validar entradas com 400 e exigir sessão nas rotas protegidas com 401. Usar 404 uniforme para recursos indisponíveis ou fora da igreja autorizada. Recusar aceite inválido, vencido, cancelado ou de outra conta com problema uniforme 404, sem consumir o convite. Usar 409 para vínculo já ativo, último administrador ou cancelamento incompatível com o estado atual, após autorização. Falha definitiva de envio na própria requisição retorna 503 e preserva o prazo anterior. O status da emissão não expõe se o destinatário já possui conta. O link recebido leva o segredo em fragmento e a interface o envia somente no corpo das operações que o exigem.

Registrar a rota estática de saída antes da rota administrativa parametrizada de IAM-005. Preservar o contrato da revogação administrativa existente. Os estados observáveis da emissão são pending, active, failed, accepted, cancelled, superseded e expired. Após o prazo de retenção, o recurso retorna 404.

## Limites da integração e retomada

IAM-006 atualmente emite um convite próprio para criação de conta, com token e validade de 24 horas. Sua implementação não recebe um token organizacional, não concede vínculo e não verifica o convite de igreja. Portanto, a integração deve ser feita por uma porta interna restrita que derive o endereço do convite organizacional vigente e invoque o fluxo existente de criação/verificação de conta; não deve reutilizar nem substituir o token organizacional pelo token IAM-006.

O adapter Resend existente encaminha a chave recebida em `IEmailGatewayPort` pelo cabeçalho `Idempotency-Key`. A documentação do provedor informa retenção de chaves por 24 horas e exige a mesma chave e o mesmo payload para uma repetição idempotente ([Resend — Idempotency Keys](https://resend.com/changelog/idempotency-keys)). Dentro dessa janela, retomadas devem preservar exatamente a mensagem e a chave. Sem confirmação depois de 24 horas, não há garantia de deduplicação do provedor; a tentativa deve ser encerrada como irrecuperável e a administração deve reenviar.
