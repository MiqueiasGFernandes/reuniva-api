# Especificação — Criar a conta de acesso de uma pessoa

**Branch** `feature/21-iam-006-create-account`  
**Criada em** 2026-12-14  
**Status** Escopo esclarecido com envio real pelo Resend  
**Issue** [IAM-006 (#21)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/21)

## Clarifications

### Session 2026-12-14

- Q: A entrega de convites por e-mail a pessoas reais deve fazer parte da implementação atual de IAM-006? → A: Sim. A entrega atual inclui o envio real. As regras de entrega e retenção devem ser definidas antes da implementação.

- Q: Por quanto tempo o Reuniva deve guardar o registro de um convite depois que ele for concluído, expirar ou for invalidado? → A: Excluir o registro do convite sete dias após a conclusão, expiração ou invalidação.

- Q: Qual serviço deve enviar os convites reais do Reuniva? → A: Resend.

- Q: Por quanto tempo o link de um convite para criar uma conta deve valer a partir da emissão? → A: 24 horas a partir da emissão.

- Q: Quando o Reuniva emite um novo convite para o mesmo e-mail, o que deve acontecer com o link anterior se o Resend falhar no envio? → A: Preservar a validade do link anterior até o Resend aceitar o novo envio, respeitando o prazo original.

- Q: Qual formato deve ser o padrão dos e-mails de convite neste piloto, inclusive no teste E2E live? → A: Texto simples com assunto e conteúdo de produção compartilhados entre produção e E2E; a mensagem live pode acrescentar um aviso de teste e usa link fictício.

## Cenários de usuário e testes

### US1 — Criar a conta e entrar (P1)

Uma pessoa sem conta precisa concluir o ingresso para poder iniciar uma sessão com a própria identidade. O ensaio usa dados sintéticos e o fluxo de autenticação de [IAM-001 (#1)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/1).

1. Dado um pedido válido, quando a pessoa conclui a criação e satisfaz a verificação definida, consegue entrar com a nova conta.
2. Se faltar um requisito de identificação ou verificação, a conta continua sem acesso e a pessoa recebe o próximo passo permitido. Se houver ativação, o ensaio demonstra a recusa antes dela e a entrada depois dela.

### US2 — Retomar um pedido ou usar conta existente (P1)

1. Repetir a conclusão de um pedido já concluído preserva uma única conta para aquele pedido, inclusive em reenvios concorrentes.
2. Um cadastro de membro preexistente, por si só, mantém a pessoa sem credenciais. Identificar uma conta preexistente preserva suas credenciais e a privacidade de seus vínculos.
3. Pessoas homônimas podem concluir pedidos distintos com identidades próprias.

### US3 — Acessar somente os recursos autorizados (P1)

1. Em um ensaio com duas igrejas, uma pessoa que conclui a criação da conta ou ingressa em A continua sem acesso aos cadastros, contagens e vínculos de B enquanto carecer das autorizações correspondentes.
2. Uma falha no ingresso pode ser diagnosticada pela etapa, com credenciais, tokens e dados sensíveis protegidos nas mensagens e nos registros operacionais.

### Casos de borda

- Verificação interrompida e posterior retomada antes do vencimento. A partir de 24 horas da emissão, um convite pendente recebe a orientação genérica para convite indisponível.
- Identificador já utilizado ao chegar pelo fluxo de outra igreja.
- Repetição do pedido depois de concluído.
- Se o Resend não aceitar o reenvio, a operação informa a falha e o link anterior ainda pendente pode ser usado até seu vencimento original. Se o Resend aceitar e a troca for efetivada no banco, o novo link substitui o anterior. Se o aceite remoto ocorrer e a efetivação local falhar sem possibilidade de retomada, o link anterior conserva o vencimento original e o operador deve emitir outro convite; o link novo recebido pode estar indisponível.

## Requisitos

- **FR-001** — Oferecer um fluxo de ingresso para estabelecer uma identidade que possa se autenticar por IAM-001 após cumprir as condições aprovadas. A operação controlada deve conseguir enviar o link ao endereço convidado. No reenvio para o mesmo e-mail, o novo link passa a valer e substitui o anterior ainda pendente após o Resend aceitar o envio e a troca ser efetivada no banco.
- **FR-002** — Orientar a pessoa sobre o próximo passo permitido quando a identificação ou verificação estiver incompleta, mantendo a autenticação indisponível até cumprir os requisitos.
- **FR-003** — Preservar a titularidade e as credenciais das contas existentes. O cadastro de membro segue independente da conta. O ingresso mantém privados os vínculos de uma conta existente.
- **FR-004** — Aplicar vínculo e permissão da igreja em cada operação protegida, mesmo com uma nova conta autenticada.
- **FR-005** — Tratar a repetição da conclusão como o mesmo pedido enquanto o registro do convite estiver retido. Depois da exclusão, recusar a tentativa com a orientação genérica para convite indisponível. Pessoas homônimas conservam identidades distintas.
- **FR-006** — Informar a etapa da falha por mensagens e registros operacionais, com exclusão de credenciais, tokens, dados pessoais sensíveis e filiação religiosa desses registros e mensagens.
- **FR-007** — Enviar convites deste piloto em texto simples, usando o mesmo assunto e conteúdo da produção no fluxo e no E2E live. A mensagem live pode acrescentar aviso que identifique o ensaio.

### Entidades

- **Conta de acesso** — Identidade usada para autenticar, independente do cadastro de membro e dos vínculos com igrejas.
- **Pedido de criação** — Unidade do ingresso cuja conclusão pode ser reconhecida em reenvios.

## Critérios de sucesso

| Critério da Issue | Resultado verificável |
| --- | --- |
| Primeiro acesso | **SC-001** — Uma identidade sintética válida autentica após concluir o ingresso e cumprir a verificação. Uma validação de entrega demonstra que o convite chega a uma caixa de e-mail real autorizada para o teste. Com envio simulado, verificar que a falha de reenvio mantém utilizável o link anterior dentro da validade original e que a aceitação seguida de efetivação invalida o link anterior. |
| Cadastro incompleto | **SC-002** — A tentativa incompleta indica o próximo passo permitido e mantém a autenticação indisponível. |
| Conta ou cadastro preexistente | **SC-003** — O cadastro isolado concede zero credenciais. A tentativa com conta existente preserva credenciais e revela zero vínculos. |
| Separação entre identidade e acesso | **SC-004** — O ensaio com duas igrejas recusa todas as operações sem vínculo e permissão aplicáveis, preservando a confidencialidade dos recursos. |
| Repetição da criação | **SC-005** — Repetições de um pedido produzem uma conta. Dois pedidos válidos de homônimos produzem duas identidades. |
| Privacidade | **SC-006** — O ensaio identifica a etapa de cada falha, sem exposição dos dados protegidos. |

## Decisões do piloto

- O ingresso começa com convite individual emitido por operação controlada, inclusive para a primeira pessoa administradora. A pessoa convidada conclui o cadastro. A emissão pública fica fora do piloto.
- A pessoa verifica o controle do e-mail com um link de uso único e define a senha antes de poder entrar por IAM-001. O link vence 24 horas após a emissão. Antes desse limite, a pessoa pode retomar a confirmação de um convite pendente. Após a expiração, a operação controlada pode emitir outro convite. Quem já tem conta pode usar o login habitual, com orientação genérica antes da autenticação.
- Os testes automatizados usam identidades sintéticas e banco descartável. A entrega inclui o envio do convite ao endereço informado para uma pessoa real pelo operador autorizado. O e-mail e a senha protegida servem à autenticação. Os dados mínimos do convite servem à emissão, verificação e identificação de reenvios. Excluir o registro do convite sete dias após a conclusão, expiração ou invalidação. A exclusão se aplica ao convite. A conta criada segue seu próprio ciclo de vida. O Resend envia os convites reais a partir de um remetente autorizado. Os demais testes automatizados simulam o envio. O E2E live usa o caso de uso de produção, mas aponta o link para `reuniva.example.invalid`, acrescenta um aviso de teste e confirma o token somente na API isolada.

## Premissas e dependências

- A autenticação vigente usa e-mail e senha gerenciados pelo Reuniva, conforme IAM-001. Uma conta ativa pode iniciar sessão sem vínculo.
- A designação inicial segue [ORG-002 (#22)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/22). O vínculo posterior segue [ORG-003 (#23)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/23). A recuperação de acesso segue [IAM-007 (#24)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/24).
- A Issue #21 está aberta e não tem bloqueios registrados no GitHub.
