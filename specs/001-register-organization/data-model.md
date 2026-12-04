# Modelo de domínio — ORG-001

## Limites e linguagem

| Conceito | Responsabilidade |
|---|---|
| Solicitação de cadastro (`OrganizationRegistration`) | Agregado que identifica a organização após a aceitação, preserva a autoria do pedido e controla conclusão e vencimento. |
| Identificação da organização (`OrganizationId`) | Identificador estável, independente de nome ou contatos. Cadastros concluídos podem ser referenciados por operações autorizadas. |
| Dados cadastrais (`OrganizationDetails`) | Nome, município e UF identificam a igreja. E-mail e telefone possibilitam contato. |
| Resultado da primeira designação | ORG-002 informa qual organização teve a primeira designação autorizada. As regras dessa autoridade pertencem à ORG-002. |
| Conta da pessoa solicitante | IAM fornece a identidade autenticada. A autoria do pedido autoriza sua retomada dentro do prazo. O vínculo e a permissão de operar na organização têm autorização própria. |
| Rol | O contexto do rol começa sem fichas para a organização. A ORG-001 fornece sua identificação e mantém intocado o rol das demais organizações. |

## Estados e transições

~~~mermaid
stateDiagram-v2
    [*] --> Pending: Dados aceitos e organização identificada
    Pending --> Completed: Primeira designação autorizada antes do prazo
    Pending --> Pending: Correção pela conta titular no prazo
    Pending --> Expired: 30 dias completos
    Pending --> [*]: Conta solicitante excluída
~~~

| Estado | Regra |
|---|---|
| `pending` | A conta titular consulta os dados enviados e retoma a solicitação até o prazo. A identificação tem uso no fluxo de cadastro e de designação. |
| `completed` | A designação foi efetivada antes do prazo. A organização usa a mesma identificação e tem rol inicialmente vazio. |
| `expired` | A associação à organização e os dados enviados são descartados. A conta e a chave persistem como marcador para recusar o mesmo pedido enquanto a conta existir. |

## Invariantes e fronteiras

- Somente a conta solicitante ativa e autenticada pode substituir os dados cadastrais de um pedido pendente dentro do prazo. A correção passa pela mesma validação e preserva identificação, prazo e identidade do envio original.
- A exclusão da conta elimina seus pedidos pendentes e seus marcadores vencidos. A designação tardia não conclui um pedido removido. A exclusão preserva as organizações já concluídas.

- Uma pessoa autenticada pode iniciar um pedido quando declara que pode representar a igreja e informa os cinco campos. Uma entrada incompleta fica fora do fluxo de retomada. Campos vazios após remoção de espaços de borda são tratados como ausentes.
- O primeiro administrador só é confirmado pela ORG-002. A designação e o registro de conclusão precisam compartilhar uma fronteira de consistência. Retomar ou repetir o pedido não concede autoridade administrativa.
- Um pedido tem uma chave no escopo da conta autenticada. Reenvio igual preserva a identificação. Pedidos independentes podem ter todos os dados cadastrais iguais.
- Uma solicitação pendente pode ser concluída até o instante imediatamente anterior ao vencimento. A designação processada a partir desse instante não conclui o pedido.
- Uma congregação recebe cadastro próprio quando administra seu rol e decide quem pode acessá-lo. A avaliação da unidade organizacional integra a declaração do representante.
