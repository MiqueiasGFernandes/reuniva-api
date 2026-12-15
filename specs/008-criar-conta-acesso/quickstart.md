# Validação planejada — IAM-006

Usar a versão Node de `.nvmrc` e preparar as dependências com `npm ci`. Iniciar o PostgreSQL descartável conforme [Desenvolvimento e validação](../../docs/desenvolvimento.md).

Após implementar a revisão, executar os comandos abaixo na raiz do projeto.

```sh
docker compose -f docker-compose.yml up -d --wait
npm run build
npm test
```

A suíte deve emitir convites com e-mail sintético pela operação controlada, recuperar o link pelo adaptador de teste e confirmar pela interface definida no [contrato](contracts/account-invitation.md).

Verificar a exclusão do convite aos sete dias após cada estado terminal sem excluir a conta criada. Verificar login antes e depois da confirmação, retomada após erro, expiração e reemissão, mesmo convite confirmado em paralelo, conta preexistente, homônimos, recusa entre igrejas e privacidade das respostas e logs. Com relógio e envio controlados, verificar que o convite pendente funciona antes de 24 horas e é recusado no limite de 24 horas. Simular rejeição do reenvio e confirmar que o link anterior continua utilizável e o candidato é recusado. Após aceite e efetivação, verificar o inverso. Simular timeout seguido de retentativa com a mesma chave, falha temporária de efetivação, abandono da reserva, emissões concorrentes e confirmação do link anterior durante o envio. Verificar a unicidade da conta e do convite efetivado utilizável. Conferir os resultados pelos critérios da [especificação](spec.md#critérios-de-sucesso).

Antes do aceite, configurar o remetente autorizado e a credencial do Resend no ambiente de validação. Com autorização para o envio de teste, emitir para uma caixa real autorizada, conferir o recebimento, concluir pelo link e confirmar o primeiro login.

## Operação de envio

Aplique as migrações `008_create_account_invitations.sql`, `009_stage_account_invitation_delivery.sql` e `010_account_confirmation_rate_limits.sql`, nessa ordem, após as migrações de identidade no PostgreSQL de validação. A aplicação e o Jest leem `.env` local opcionalmente; use [.env.example](../../.env.example) como referência. Configure `DATABASE_URL`, `RESEND_API_KEY`, `IDENTITY_INVITATION_FROM` (remetente autorizado), `IDENTITY_INVITATION_TO` (destinatário autorizado) e `IDENTITY_INVITATION_PUBLIC_URL` (origem HTTPS da API).

```sh
npm run build
node dist/module/identity/issue-account-invitation.cli.js
```

O E2E live é opt-in. Ele usa o caso de uso de convite, PostgreSQL e API isolados, envia a mensagem pelo Resend, extrai o token apenas em memória e confirma o convite e o login pela API local. O e-mail recebido contém um domínio fictício em `reuniva.example.invalid`, indicado como tal; não aponta para uma conta ou serviço real. Configure `RESEND_E2E_FROM=Reuniva <onboarding@resend.dev>` e `RESEND_E2E_TO=delivered@resend.dev` para o teste de domínio do Resend, ou use uma caixa autorizada e remetente verificado. Execute `RUN_RESEND_E2E=1 npm run test:e2e -- --runTestsByPath tests/e2e/identity/resend-delivery.e2e-spec.ts`. O corpo inclui um identificador único para localizar a mensagem. O teste comprova aceite do provedor e o fluxo local de confirmação/login; a chegada à caixa deve ser conferida nela.

A saída de sucesso confirma a aceitação pelo provedor e a efetivação local. Verifique o recebimento na caixa de teste e abra o convite. Em caso de falha, confira a etapa indicada. Uma tentativa inconclusiva mantém a reserva por até 60 segundos desde a emissão. Aguarde o fim da reserva antes de emitir novamente. O link anterior continua utilizável dentro de seu prazo original até que a troca seja efetivada.

O agendador verifica a retenção na inicialização e a cada minuto enquanto a API está em execução.

A confirmação pública limita a 30 entradas válidas por IP em cada janela fixa de minuto, compartilhada pelo PostgreSQL entre as instâncias. O banco guarda somente um HMAC do IP e remove janelas expiradas pelo agendador. A 31ª entrada válida recebe `429`; janelas são alinhadas ao minuto UTC.

**Verificação T020:** `npm run build` passou. O E2E direcionado alternou 30 tentativas válidas entre duas instâncias Nest ligadas ao mesmo PostgreSQL; as 30 receberam `410` e a 31ª recebeu `429`. Uma entrada inválida recebeu `400` sem consumir limite. A suíte E2E completa de convites ainda reporta duas falhas em cenários não relacionados a T020: expectativa `form-action 'none'` ausente no HTML e fixture que viola `identity_account_invitations_check` ao retroceder `created_at`.

## Validação anterior à revisão de reenvio

- Build concluído. Os oito testes direcionados passaram em três suítes, usando PostgreSQL descartável e envio simulado.
- Suíte completa com limite de 30 segundos por teste: 183 testes passaram em 34 suítes.
- O teste de recebimento real depende de ambiente de validação configurado para o Resend e de uma caixa autorizada para o envio.

## Validação da revisão de reenvio

- Build concluído com Node.js 26.14.0. PostgreSQL descartável e envio simulado.
- Suítes direcionadas de convite e Resend: 16 testes passaram em 3 suítes.
- Suíte completa com `npm test -- --testTimeout=120000`: 191 testes passaram em 34 suítes. Foi usado um limite maior após timeout na preparação do ambiente de testes.
- Recebimento em caixa real e cenários que dependem do cadastro de membro continuam pendentes conforme [tasks.md](tasks.md#verificações-pendentes).

## Retomada da implementação em 2026-12-14

- `npm run build` passou com Node.js 26.14.0.
- A suíte E2E de convites passou: 10 testes em 1 suíte. Corrigimos a asserção de CSP para verificar o header HTTP e o fixture de reserva para manter a validade de exatamente 24 horas.
- `npm test -- --testTimeout=120000` passou: 194 testes em 34 suítes; 1 suíte e 1 teste foram ignorados pela configuração existente.
- T011 e T013 permanecem parciais porque não há operações de cadastro/rol disponíveis nesta branch para verificar cadastro isolado, homônimos no contexto de pessoa, consulta e contagem entre igrejas.

## E2E live do convite

- `RUN_RESEND_E2E=1 npm run test:e2e -- --runTestsByPath tests/e2e/identity/resend-delivery.e2e-spec.ts` passou: envio real aceito pelo Resend, convite persistido no PostgreSQL isolado, token confirmado pela API local e login sintético validado.
- O e-mail usou o assunto e corpo do caso de uso, com aviso de teste e link `reuniva.example.invalid`. Uma execução anterior à correção da expectativa de `reserved_until` também teve envio aceito; a repetição passou. As mensagens continham somente link fictício.
- `RUN_RESEND_E2E=0 npm test -- --testTimeout=120000` passou: 194 testes em 34 suítes; 1 suíte e 1 teste foram ignorados. O envio live não é executado pela suíte comum.
- O responsável confirmou o recebimento do e-mail enviado pelo E2E live. Com o aceite do Resend e a confirmação e login locais já validados, T018 está concluída. O envio usou link fictício e não expôs dados pessoais ou segredos neste registro.

## Cobertura E2E adicional de T011

- `npm run test:e2e -- --runTestsByPath tests/e2e/identity/account-invitations.e2e-spec.ts` passou: 12 testes em 1 suíte.
- O fluxo HTTP valida a recusa de um convite quando a conta já existia antes da emissão e quando ela surge entre a emissão e a confirmação. Em ambos os casos, a senha original continua válida, a senha do convite não autentica e a confirmação não consome o convite; a resposta de login contém somente o token de acesso.
- T011 continua parcial até MEM-001 disponibilizar o cadastro de membro para validar que um cadastro isolado não cria credenciais.
