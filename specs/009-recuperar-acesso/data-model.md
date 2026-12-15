# Modelo de dados — IAM-007

## Conta de acesso

Reutilizar `identity_accounts`. A conta ativa possui o e-mail normalizado e o hash de senha vigente. A recuperação não cria nem reativa a conta.

## Link de recuperação

Reutilizar `identity_recovery_tokens` da migration `002_create_identity.sql`.

| Campo | Uso |
|---|---|
| `id` | Identificador aleatório também associado à intenção de entrega |
| `account_id` | Conta ativa destinatária |
| `token_hash` | SHA-256 do bearer token. O valor original não é persistido |
| `created_at` | Emissão do link pelo worker |
| `expires_at` | 30 minutos após a emissão |
| `consumed_at` | Consumo atômico durante redefinição |
| `invalidated_at` | Substituição por solicitação mais recente |

Somente um token pode estar ativo por conta. Consumo e invalidação são mutuamente exclusivos, e os instantes terminais não podem preceder a emissão.

O bearer token é derivado em memória usando o ID da intenção e a versão de uma chave HMAC mantida fora do banco. A intenção retém a versão até ser entregue ou encerrada, permitindo repetir a mesma mensagem após reinício. A confirmação consulta somente o hash persistido.

## Intenção de entrega

Nova tabela aditiva `identity_recovery_delivery_jobs`, criada após a migration 010 do IAM-006.

| Campo | Uso |
|---|---|
| `id` | UUID aleatório, identificador estável e chave de idempotência |
| `account_id` | Conta ativa destinatária ou `NULL` para e-mail válido sem conta ativa |
| `key_version` | Versão HMAC necessária para recompor o mesmo link enquanto a intenção estiver pendente. Nulo em intenção sem conta |
| `state` | `pending`, `processing`, `delivered`, `cancelled` ou `failed` |
| `attempts` | Contagem de tentativas de entrega e identificador da tentativa que possui a lease |
| `available_at` | Próximo instante elegível após espera crescente |
| `lease_until` | Expiração da posse temporária por uma instância |
| `created_at` | Criação da solicitação |
| `updated_at` | Última transição |

As intenções não guardam e-mail, senha, bearer token ou URL. `account_id = NULL` representa um pedido processado sem envio. A fila é compartilhada entre instâncias e usa uma lease para retomar trabalho após falha de processo.

## Transações

- **Solicitar** — limitar a origem, bloquear a conta quando existir, invalidar tokens ativos e intenções anteriores, criar a intenção nova e confirmar a transação antes do `202`.
- **Entregar** — adquirir lease, revalidar que a intenção ainda é a mais recente e que a conta permanece ativa, derivar token, guardar seu resumo e chamar o gateway fora da transação. Repetir com a mesma intenção mantém token, conteúdo e chave de idempotência. Concluir ou agendar nova tentativa conforme o resultado do gateway.
- **Redefinir** — resolver conta pelo hash, bloquear a conta e depois o token, revalidar estado e prazo, atualizar o hash de senha, consumir o token e revogar todas as sessões em uma transação.
- **Iniciar sessão** — após verificar a senha, bloquear a conta e comparar seu hash atual com o hash verificado antes de inserir a sessão.
