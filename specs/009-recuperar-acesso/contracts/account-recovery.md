# Contrato — Recuperação de acesso

Prefixo da API `/api/v1/identity`.

## Solicitar link

`POST /recovery-requests`

```json
{ "email": "person@example.test" }
```

| Resultado | Status | Corpo |
|---|---:|---|
| Solicitação com e-mail válido, cadastrado ou não | `202` | Mesmo corpo para ambos os casos |
| DTO inválido | `400` | Problem Details genérico |
| Limite por origem excedido | `429` | Problem Details sem informação sobre conta |

Só uma conta ativa origina uma mensagem para o e-mail associado. O endpoint confirma a intenção durável antes de responder e não aguarda o provedor.

## Concluir redefinição

`POST /recovery-requests/completions`

```json
{ "token": "<recovery-token>", "newPassword": "<new-password>" }
```

| Resultado | Status | Corpo |
|---|---:|---|
| Redefinição confirmada | `204` | Vazio |
| DTO ou link inválido, expirado, consumido ou substituído | `400` | Problem Details genérico |
| Limite por origem excedido | `429` | Problem Details genérico |

Token válido por 30 minutos a partir da emissão, de uso único. A conclusão atualiza a senha, consome o token e revoga todas as sessões na mesma transação. A nova sessão é iniciada pelo endpoint habitual.

## Limites

- Até 5 solicitações por endereço de origem em cada janela fixa UTC de 15 minutos.
- Até 30 conclusões por endereço de origem em cada janela fixa UTC de um minuto.
- O 6º pedido ou a 31ª conclusão recebe `429`.
- Janelas e contadores são compartilhados entre instâncias.
- Entradas estruturalmente inválidas recebem `400` sem consumir a quota.

## Privacidade

Não incluir na resposta, cabeçalhos ou logs se o e-mail possui conta. Não registrar senha, URL ou token. A entrega pendente é processada fora da requisição e não guarda e-mail ou token em texto claro.
