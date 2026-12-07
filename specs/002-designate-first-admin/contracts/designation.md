# Contrato de confirmação da primeira administração

`POST /api/v1/organization-registrations/{organizationId}/complete` exige Bearer token e corpo JSON `{ "confirm": true }`. A operação expressa a confirmação da própria conta autenticada. Antes da confirmação, a aplicação consumidora apresenta a igreja consultada pelo GET de cadastro e informa que a autoridade permite administrar vínculos e conceder permissões do rol.

- `200` retorna `organizationId` e `status: "completed"` após sucesso ou repetição pelo mesmo titular, sem criar outra designação.
- `400` indica corpo inválido ou confirmação ausente.
- `401` indica autenticação inválida.
- `404` usa a mesma resposta para identificador inexistente ou pedido de outra conta, sem revelar igreja, identidade ou histórico.
- `409` indica pedido vencido do titular ou cadastro concluído sem designação compatível. Não cria poderes.
- Falha de dependência retorna erro padronizado e não conclui parcialmente a operação.

A identidade destinatária é obtida no servidor. O registro da designação, a autoridade e a conclusão compartilham a transação. O acesso à auditoria exige autorização própria e expõe organização, autorizador, destinatário, ação e instante. O contrato público de consulta à auditoria depende da funcionalidade de auditoria, sem endpoint adicional definido aqui.
