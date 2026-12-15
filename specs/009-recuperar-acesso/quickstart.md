# Validação — IAM-007

Use Node.js 26.14.0 e PostgreSQL descartável. Para a aplicação, configure `RESEND_API_KEY`, `IDENTITY_INVITATION_FROM`, `IDENTITY_RECOVERY_PUBLIC_URL` e `REGISTRATION_HMAC_KEY_V1` com uma chave hexadecimal de 32 bytes. O endereço público deve usar HTTPS ou `http://127.0.0.1` em desenvolvimento. Mantenha as versões antigas da chave enquanto existirem entregas pendentes que as referenciem. Testes comuns usam gateway simulado, sem envio real.

```sh
docker compose -f docker-compose.yml up -d --wait
npm run build
npm test -- --testTimeout=120000
```

O fixture aplica as migrations 001, 002, 003 e 008–012 em um schema descartável. Em ambiente persistente, aplique todas as migrations em ordem numérica.

## Cenários HTTP

Executar as suítes direcionadas:

```sh
npm run test:e2e -- --runTestsByPath tests/e2e/identity/account-recovery-request.e2e-spec.ts tests/e2e/identity/account-recovery-completion.e2e-spec.ts tests/e2e/identity/account-recovery-privacy.e2e-spec.ts --testTimeout=120000
npm run test:integration -- --runTestsByPath tests/integration/identity/account-recovery-storage.integration-spec.ts tests/integration/identity/account-recovery-completion.integration-spec.ts tests/integration/identity/account-recovery-session-race.integration-spec.ts --testTimeout=120000
npm run test:unit -- --runTestsByPath tests/unit/identity/recovery-token.adapter.spec.ts tests/unit/identity/create-session.use-case.spec.ts
```

- Solicitações para e-mails sintéticos existentes, desconhecidos e de contas encerradas recebem `202` e corpo idêntico. Só conta ativa gera mensagem. Segurar o gateway simulado confirma que a resposta é devolvida sem esperar o envio.
- Expirar uma lease de entrega pendente e confirmar que o worker pode reivindicá-la novamente sem trocar token nem chave de idempotência. A T021 cobre também o reinício da aplicação com a mesma fila e a entrega observada pelo gateway simulado.
- Solicitar novamente invalida o link anterior imediatamente. Duas solicitações concorrentes deixam um único link válido.
- Confirmar antes de 30 minutos retorna `204`; exatamente no limite e depois retorna `400`. O token não pode ser usado duas vezes.
- Redefinir a senha revoga todas as sessões existentes. A senha antiga falha e a nova inicia sessão.
- Coordenar login e redefinição em ambas as ordens. Nenhuma sessão com senha antiga sobrevive ao commit da redefinição.
- Verificar que vínculos e permissões organizacionais não mudam.
- Alternar solicitações entre duas instâncias PostgreSQL compartilhadas. A 6ª solicitação em 15 minutos e a 31ª conclusão em um minuto recebem `429`. Entrada inválida recebe `400` sem consumir quota.
- Inspecionar respostas e logs para ausência de e-mail, senha, token e indicação da existência da conta.

## Persistência e concorrência

Executar `tests/integration/identity/account-recovery.integration-spec.ts` contra o PostgreSQL descartável.

- Comprovar consumo do token, troca de senha e revogação de sessões atômicos.
- Simular falhas de transação, falha de gateway e retomada da lease após reinício.
- Executar duas instâncias de worker e comprovar claim exclusivo, recuperação de lease vencida e cancelamento de intenção substituída.
- Confirmar que o banco guarda somente o hash do token e que o payload da intenção não contém e-mail nem bearer token.

## Envio real opcional

Com IAM-006 em `main`, configurar remetente e caixa autorizados, `RESEND_API_KEY` e chave HMAC num ambiente de validação. Para executar o envio real de recuperação junto com o convite, configurar `RESEND_E2E_FROM`, `RESEND_E2E_TO` e `RESEND_E2E_ALLOWED_TO` no `.env`, com os dois destinatários iguais, e usar `npm run test:resend:e2e`. O fluxo envia um link para a caixa autorizada, confirma pela API local e inicia sessão com a senha nova. Registrar somente o resultado operacional, sem e-mail, senha, token ou conteúdo do link.

## Resultado local — 2026-12-15

- `npm run build` passou.
- `npm test -- --testTimeout=120000` passou: 225 testes em 41 suítes. Dois testes existentes ficaram ignorados pela configuração.
- Os dois E2Es live do Resend permaneceram desativados pela configuração padrão; nenhum e-mail externo foi enviado.

## Validação local das retentativas e do reinício

- O build passou. A suíte completa passou com 227 testes em 41 suítes e dois testes de envio real desativados.
- A regressão reproduziu o encerramento indevido na quinta falha com link válido. Após a migration 012, esse caso permanece pendente e o caso com link expirado é encerrado.
- O E2E de reinício confirmou o envio pelo gateway simulado após iniciar outra instância com o mesmo PostgreSQL.

## Confirmação de recebimento do e-mail de recuperação

O E2E real passou com o mesmo remetente e destinatário de teste. O Resend aceitou o envio, a API local concluiu a redefinição e o login com a nova senha funcionou. O responsável confirmou o recebimento na caixa autorizada, atendendo ao SC-007 e à T020.

## Validação das tarefas de convergência

O build e a suíte completa passaram, com 229 testes aprovados em 41 suítes. Os dois E2Es com envio real ficaram desativados nesta rodada. A validação cobriu a emissão de um novo link após expiração, o encerramento por rejeição definitiva e o reenvio do mesmo link e da mesma chave de idempotência após reiniciar a aplicação.
