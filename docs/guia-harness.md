# Guia do harness E2E da Reuniva API

O objetivo é conseguir reproduzir uma jornada de negócio por HTTP em um checkout limpo, verificar seus efeitos e diagnosticar falhas com o mesmo procedimento localmente e no CI. O escopo é a API, seus processos em segundo plano e suas integrações.

Para conduzir uma Issue pelo SDD, revisar o PR e acompanhar o deploy, use a [skill feature-harness](../.agents/skills/feature-harness/SKILL.md).

**Ordem recomendada** — conclua P0 antes de ampliar as jornadas em P1. Use P2 para manter a suíte confiável conforme ela cresce. Marque uma pendência quando o resultado descrito puder ser reproduzido e registre a evidência na Issue correspondente.

## Base verificada no repositório

- [x] O [setup compartilhado](../tests/setup/organization-e2e.ts) inicia o AppModule com configureHttp em porta dinâmica, oferece relógio controlado e permite reiniciar o worker de recuperação.
- [x] O [Compose](../docker-compose.yml) fornece PostgreSQL descartável com healthcheck. O setup cria um schema por contexto e o remove no encerramento.
- [x] Há [suítes E2E](../tests/e2e/) para organização, primeiro administrador, acesso ao rol, sessões, convites, recuperação e revogação de vínculo.
- [x] O [merge-gate](../.github/workflows/merge-gate.yml) executa build e testes em pushes de feature e encerra o banco mesmo após falha.

## P0 — Tornar a execução segura e reproduzível

- [ ] **Separar testes locais e envios reais.** Hoje os [scripts](../package.json) carregam o .env e dois testes usam it.skip conforme RUN_RESEND_E2E. Separar a seleção das suítes no Jest. Garantir que npm test e npm run test:e2e nunca enviem e-mail mesmo com a variável ativa. O comando exclusivo de envio deve falhar antes da primeira chamada se faltar credencial, remetente ou destinatário de teste autorizado.
- [ ] **Aplicar o schema completo.** Hoje o setup e as fixtures de [rol](../tests/setup/roster-access.fixture.ts) e [primeiro administrador](../tests/setup/first-administrator.fixture.ts) selecionam migrations em ordens diferentes. Aplicar todas as [migrations](../database/migrations/) em ordem numérica no caminho padrão, sem duplicar aplicações. Reservar schemas parciais para testes explícitos de atualização ou falha. Validar banco vazio e atualização de uma versão anterior com dados sintéticos preservados.
- [ ] **Oferecer um comando único local e no CI.** Após npm ci, subir o banco, aguardar saúde, executar a suíte e liberar os recursos em sucesso, falha e interrupção. Preservar o código de saída. Testar duas execuções simultâneas com projetos Compose distintos e confirmar que encerrar uma mantém a outra ativa.
- [ ] **Isolar o CI por branch.** O workflow recebe push e agrupa execuções por github.event.pull_request.number, ausente nesse evento. Usar workflow e github.ref na chave. Validar que dois pushes em branches distintas terminam e que um novo push na mesma branch substitui apenas a execução anterior.
- [ ] **Provar repetibilidade.** Rodar a suíte duas vezes em banco limpo e em ordem aleatória com semente registrada. Reexecutar um caso isolado. Exigir resultados consistentes, sem dependência de ordem, variáveis de ambiente alteradas, conexões abertas ou workers residuais.

## P1 — Validar jornadas completas

- [ ] **Criar um caminho padrão com os módulos reais.** O setup atual substitui identidade e designação por padrão e desativa o worker de recuperação. Nas jornadas completas, ativar as implementações reais e capturar apenas a saída externa de e-mail. Usar dados sintéticos. Preparar por fixture somente pré-condições fora da jornada e executar por HTTP as ações avaliadas.
- [ ] **Mapear critérios das specs para testes.** Para cada regra crítica, registrar a spec, o arquivo e o nome do teste, o efeito esperado e o caso de recusa. Reaproveitar os cenários existentes e preencher as lacunas da matriz abaixo.
- [ ] **Controlar o processamento assíncrono.** Aguardar efeitos observáveis com prazo máximo e diagnóstico do último estado. Verificar vencimento antes, no limite e depois, sem depender de pausas fixas. Repetir falhas e reinícios sem duplicar efeitos.
- [ ] **Validar entrega externa separadamente.** Executar convite e recuperação em caixa de teste autorizada. Registrar separadamente aceite do provedor, recebimento na caixa e uso do link no ambiente isolado. Capturar a mensagem no gateway comprova o conteúdo enviado, mas o recebimento exige evidência da caixa. Omitir endereço, link e token do relatório.

| Jornada | Resultado esperado | Recusa ou falha a verificar |
| --- | --- | --- |
| Convite → confirmação → login | A sessão identifica a conta convidada | Convite vencido ou reutilizado não cria sessão |
| Cadastro da organização → primeiro administrador | O administrador acessa a organização criada | Repetir a requisição não duplica organização ou administrador |
| Acesso ao rol → revogação do vínculo | A sessão existente perde acesso à organização afetada | Outra organização permanece isolada e a tentativa negada não altera dados |
| Recuperação → nova senha → login | A nova senha funciona e as sessões anteriores perdem validade | Duas confirmações concorrentes produzem um único sucesso. Conta inexistente recebe resposta pública equivalente |
| Fila de recuperação → falha → reinício | A retentativa preserva mensagem e chave de idempotência | Rejeição definitiva invalida o link e expiração encerra as tentativas |

Para cada operação protegida, cobrir acesso permitido, permissão insuficiente e acesso cruzado entre organizações. Validar resposta HTTP, contrato de erro, persistência e auditoria quando aplicável, conforme a [Constituição](../.specify/memory/constitution.md).

## P2 — Facilitar diagnóstico e manutenção

- [ ] Publicar no CI um relatório por suíte com revisão Git, cenário, duração, semente e comando de reprodução. Provocar uma falha controlada e confirmar que o relatório permite reproduzi-la sem expor dados pessoais, credenciais, cookies ou mensagens de e-mail.
- [ ] Medir duração e falhas intermitentes por cenário. Corrigir causas antes de paralelizar. Uma nova tentativa bem-sucedida deve preservar o registro da falha original.
- [ ] Incluir na revisão de cada feature a atualização da matriz e um teste de regressão para cada defeito corrigido. Conferir que a seleção de E2E no Jest isolado e no agregado inclui os mesmos casos locais.

## Como executar hoje

Use a versão de Node indicada em [.nvmrc](../.nvmrc) e Docker Compose. Execute na raiz do repositório, em um projeto Compose exclusivo. O exemplo em shell POSIX desativa os dois envios reais e encerra o banco ao sair.

```sh
(
  set -e
  export RUN_RESEND_E2E=0
  export COMPOSE_PROJECT_NAME="reuniva-e2e-$$"
  npm ci
  trap 'docker compose -f docker-compose.yml down' EXIT
  docker compose -f docker-compose.yml up -d --wait
  npm run test:e2e
)
```

Para reproduzir apenas a entrega de recuperação, substitua a última linha de teste por `npm run test:e2e -- --runTestsByPath tests/e2e/identity/account-recovery-delivery.e2e-spec.ts`. Para validar como no merge-gate, execute `npm run build` e `npm test` com o banco ativo. Os dois testes externos ficam ignorados na execução local atual.

**Critério de conclusão** — em um checkout limpo, uma pessoa consegue executar as jornadas críticas, reproduzir uma falha do CI e encerrar o ambiente sem resíduos. A validação externa tem evidência própria e nenhuma execução comum precisa de credenciais do provedor.
