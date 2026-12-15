# Pesquisa — IAM-007 Recuperar acesso à conta

## Fila durável sem persistir o token

**Decisão** Registrar uma intenção de entrega durável e gerar o link no worker. A intenção guarda o identificador de conta, o identificador aleatório do trabalho, a versão da chave, o estado, a lease e dados mínimos de retentativa. Para e-mails válidos sem conta ativa, gravar uma intenção sem conta, processada sem envio. O token é derivado de forma reproduzível por HMAC com chave versionada e domínio `identity-recovery`; o banco guarda somente o resumo SHA-256 do token em `identity_recovery_tokens`.

**Justificativa** A Issue exige resposta sem revelar a existência da conta, entrega após a resposta, retomada após reinício e persistência somente do resumo do token. Uma fila contendo token ou link em claro viola a última condição. Uma fila cifrada ainda mantém o token recuperável e exige chave e política de retenção. A chave HMAC permite que o worker recomponha a mesma mensagem e reaproveite a chave de idempotência sem persistir o segredo.

**Alternativas avaliadas**

- Enviar antes da resposta. Não atende à decisão aprovada de proteger a latência contra atraso do provedor.
- Guardar token ou link em texto claro no outbox. Viola a exigência de persistir somente o resumo.
- Guardar token cifrado. Mantém segredo recuperável no banco e introduz criptografia de payload e rotação adicional.
- Retomar com novo token após cada reinício. Pode invalidar um link já entregue e enviar links duplicados sem preservar o mesmo conteúdo e a idempotência.

## Solicitação e janela de privacidade

**Decisão** Inserir a intenção antes de devolver `202`, sem esperar pelo Resend. Inserir também intenções sem conta para endereços válidos desconhecidos, sem persistir o endereço. O worker só envia se houver referência a uma conta ativa.

**Justificativa** Mantém o mesmo status, corpo e operação de gravação pública para e-mails conhecidos e desconhecidos. A chamada externa, que tem latência variável, fica fora da resposta. A OWASP orienta respostas consistentes em conteúdo e tempo para reduzir enumeração de contas, além de limitar repetição de solicitações por conta. [Forgot Password Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)

**Limite conhecido** Consultas internas e bloqueios do banco ainda podem variar alguns milissegundos. A garantia verificável é que ambos os casos validam o mesmo DTO, aplicam o mesmo rate limit, gravam intenção e respondem antes de chamada ao provedor. Não há promessa de tempo de resposta criptograficamente constante.

## Token e chaves

**Decisão** Derivar o bearer token no adapter por HMAC versionado sobre o identificador aleatório da intenção, com separação de domínio. Guardar no registro o resumo do token e a janela de validade de 30 minutos. A versão da chave fica na intenção pendente e as chaves necessárias permanecem configuradas até a entrega ou falha terminal.

**Justificativa** Um ID aleatório isolado não é credencial. A assinatura depende de segredo configurado fora do banco. O hash persistido valida o token recebido sem exigir a chave durante a confirmação.

**Alternativas avaliadas** Token puramente aleatório precisaria ser armazenado de forma recuperável para que um worker reiniciado pudesse montar a mesma mensagem. JWT introduziria formato, validação e ciclo de chave sem benefício para o piloto.

## Limitação por origem

**Decisão** Usar janelas UTC fixas no PostgreSQL, compartilhadas pelas instâncias, e HMAC do IP. Solicitação permite cinco entradas por 15 minutos; conclusão permite 30 por minuto; excesso recebe `429`. A escolha foi confirmada pelo responsável em 2026-12-15.

**Justificativa** A decisão reutiliza o padrão de janela fixa e digest HMAC da entrega IAM-006, ajustando o limite de solicitação ao custo de e-mail. Um limitador compartilhado evita que cada instância aplique uma quota independente.

## Persistência de token existente

**Decisão** Reutilizar `identity_recovery_tokens` da migration `002_create_identity.sql`. A tabela já contém hash único, validade de 30 minutos, consumo, invalidação e índice de um token ativo por conta. Acrescentar apenas a tabela de intenções de entrega em migration aditiva depois da sequência IAM-006.

## Concorrência entre login e redefinição

**Decisão** Usar a conta como primeiro bloqueio em emissão, conclusão e gravação de sessão. O login verifica o hash fora da transação e a persistência da sessão revalida sob bloqueio que a conta continua ativa e o hash não mudou. A redefinição atualiza hash, consome token e revoga sessões sob o mesmo bloqueio e transação.

**Justificativa** O login atual verifica um hash lido anteriormente e insere sessão sem bloqueio. Sem revalidação, uma sessão autenticada pela senha antiga pode ser persistida depois do reset.

## Dependência de integração

IAM-006 (#21) está fechada no GitHub, mas seu branch `feature/21-iam-006-create-account` contém migrations 008–010, gateway Resend e limiter da confirmação e não há PR associado. Para continuar localmente sem alterar `main`, a branch IAM-007 foi rebaseada sobre esse histórico. IAM-006 ainda precisa entrar em `main` antes do PR ou da liberação desta feature.
