# Especificação — Recuperar acesso à conta

**Feature Branch** `feature/24-iam-007-recuperar-acesso`  
**Criada em** 2026-12-15  
**Status** Aprovada pelo responsável
**Issue** [IAM-007 (#24)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/24)

## Origem e dependências

Esta especificação deriva dos critérios da Issue #24. IAM-001 (#1) fornece o início de sessão e IAM-006 (#21) estabelece a identidade e o envio de e-mail. Para o trabalho local, a branch IAM-007 usa o histórico de `feature/21-iam-006-create-account`, sem alterar `main` ou publicar alterações. IAM-006 ainda precisa entrar em `main` antes do PR ou da integração desta feature.

## Clarifications

### Session 2026-12-15

- Q: Por quanto tempo o sistema deve tentar reenviar as instruções de recuperação quando o provedor de e-mail estiver temporariamente indisponível? → A: Até 30 minutos, enquanto o link estiver válido.

- Q: Qual evidência deve ser exigida para validar o envio real antes da liberação? → A: Confirmar o recebimento em uma caixa de teste autorizada.

## US1 — Solicitar recuperação (P1)

Uma pessoa com conta ativa solicita por e-mail um link para redefinir sua senha. A resposta protege a existência da conta.

**Teste independente** — Enviar solicitações com endereços sintéticos existentes, inexistentes e associados a contas encerradas. Comparar status e corpo e observar o envio somente à conta ativa.

1. Para qualquer e-mail válido, a resposta é `202` com o mesmo corpo e não aguarda o provedor de e-mail. As instruções são enfileiradas de forma durável somente para uma conta ativa.
2. E-mail inválido ou corpo incompleto recebe `400` sem revelar se a conta existe.
3. A partir da sexta solicitação válida do mesmo endereço de origem em uma janela de 15 minutos, a resposta é `429`, independentemente da existência da conta.
4. Cada nova solicitação permitida para a mesma conta invalida imediatamente o link anterior.
5. Solicitações concorrentes para a mesma conta são serializadas e deixam no máximo um link válido, correspondente à última solicitação efetivada.

## US2 — Redefinir a senha (P1)

Uma pessoa com um link atual define uma nova senha e volta a entrar pelo fluxo habitual.

**Teste independente** — Solicitar recuperação para uma conta sintética, concluir pelo link válido e verificar o login com a nova senha e a recusa da senha antiga.

1. Antes de completar 30 minutos da emissão, o link pode redefinir a senha uma única vez.
2. No limite de 30 minutos ou depois dele, o link é recusado sem alterar a conta.
3. Link inválido, consumido ou substituído é recusado sem alterar a conta.
4. A conclusão válida retorna `204`, revoga todas as sessões existentes e permite iniciar uma nova sessão com a senha redefinida.
5. Uma conclusão válida mantém inalterados os vínculos e as permissões organizacionais.
6. A partir da 31ª conclusão válida sintaticamente do mesmo endereço de origem em uma janela de um minuto, a resposta é `429`.
7. Consumo do link, atualização da senha e revogação das sessões são concluídos juntos ou nenhum deles é aplicado.

## US3 — Preservar privacidade e consistência (P1)

As operações de recuperação protegem segredos, evitam diferenças observáveis sobre a existência da conta e permanecem corretas diante de concorrência.

**Teste independente** — Inspecionar respostas e logs com entradas sintéticas e disputar conclusão e início de sessão contra uma redefinição.

1. Requisições para e-mails cadastrados e desconhecidos apresentam o mesmo status e corpo. A resposta não depende da latência do provedor, e a entrega pendente permanece disponível após reinício da aplicação.
2. Nenhuma resposta ou registro operacional contém senha, token de recuperação ou dado que identifique se o e-mail está cadastrado.
3. Se início de sessão e redefinição disputarem a mesma conta, nenhuma sessão pode ser criada com a senha anterior depois da confirmação da redefinição.

## Requisitos

- **FR-001** — Permitir que uma pessoa solicite a recuperação usando seu e-mail. Para conta ativa, registrar duravelmente as instruções para envio ao endereço associado.
- **FR-002** — Responder `202` com status e corpo iguais para todo e-mail válido, cadastrado ou não, sem aguardar o provedor de e-mail. O tempo de resposta não depende da latência do provedor.
- **FR-003** — Emitir links de uso único válidos por 30 minutos. Uma nova emissão substitui imediatamente links anteriores da mesma conta.
- **FR-004** — Aceitar a conclusão somente com link vigente e senha válida conforme os requisitos usados na criação de contas.
- **FR-005** — Atualizar a senha, consumir o link e revogar as sessões da conta na mesma operação atômica.
- **FR-006** — Rejeitar link inválido, expirado, consumido ou substituído com `400`, sem alterar a conta.
- **FR-007** — Serializar emissões concorrentes para a mesma conta e manter válido somente o link mais recente.
- **FR-008** — Limitar por endereço de origem, com janelas fixas alinhadas ao UTC e limite compartilhado entre instâncias. Permitir até cinco solicitações de recuperação em 15 minutos e até 30 conclusões em um minuto. Requisições que excedam o limite recebem `429` sem revelar a existência de uma conta.
- **FR-009** — Rejeitar entradas inválidas com `400` antes de consumir o limite de solicitações válidas.
- **FR-010** — Persistir apenas o resumo criptográfico do token e incluir o token apenas no link enviado ao e-mail associado e omiti-lo de logs e respostas.
- **FR-011** — A recuperação não altera vínculos, permissões ou outros dados organizacionais.
- **FR-012** — Após falha temporária do provedor, repetir o envio enquanto o link estiver válido, por até 30 minutos desde sua emissão. Encerrar as tentativas quando ele expirar ou for substituído.

## Contrato externo

- `POST /api/v1/identity/recovery-requests` recebe `{ "email": "..." }`. E-mail válido recebe `202` com corpo uniforme, cadastrado ou não.
- `POST /api/v1/identity/recovery-requests/completions` recebe `{ "token": "...", "newPassword": "..." }`. Redefinição concluída recebe `204`; entrada inválida ou link indisponível recebe `400`.

## Entidades

- **Conta de acesso** — Identidade ativa ou encerrada que possui e-mail e senha protegida.
- **Link de recuperação** — Prova temporária de controle do e-mail, de uso único, associada a uma conta e com emissão, validade e estado terminal.
- **Sessão** — Credencial existente da conta, revogada quando a senha é redefinida.

## Casos de borda

- Uma tentativa concorrente de login com a senha antiga não cria sessão depois de a redefinição ser confirmada.
- Solicitações simultâneas de recuperação não deixam mais de um link utilizável.
- Falha do provedor ou reinício da aplicação não remove uma entrega ainda pendente.
- Contas encerradas, inexistentes ou com link indisponível recebem as respostas públicas definidas sem revelar seu estado.

## Premissas e limites

- A pessoa que solicita a recuperação ainda controla o e-mail associado à conta ativa.
- A senha nova segue os mesmos requisitos aplicados à criação de uma conta.
- Após redefinir a senha, a pessoa inicia uma sessão nova pelo fluxo habitual.
- A recuperação não cria nem reativa contas e não altera o e-mail, os vínculos ou as permissões existentes.
- A entrega de e-mail utiliza a integração aprovada em IAM-006. Entregas pendentes precisam sobreviver a reinícios e falhas temporárias do provedor.

## Critérios de sucesso

- **SC-001** — Solicitações para e-mails válidos cadastrados e desconhecidos retornam `202` com corpos idênticos antes de aguardar o provedor; instruções são enviadas somente para contas ativas e uma falha ou reinício não perde a entrega pendente.
- **SC-002** — O link permite uma única redefinição antes de 30 minutos e é recusado no limite, depois do uso ou após substituição.
- **SC-003** — Após redefinir a senha, 100% das sessões anteriores deixam de autenticar, a senha anterior falha e a nova senha inicia sessão.
- **SC-004** — Solicitação e conclusão excedentes recebem `429` nos limites escolhidos, compartilhados por origem entre instâncias.
- **SC-005** — Respostas e logs não revelam a existência da conta nem contêm senhas ou tokens.
- **SC-006** — A redefinição não cria nem altera vínculo ou permissão em nenhuma organização.

- **SC-007** — Antes da liberação, confirmar o recebimento da mensagem de recuperação em uma caixa de teste autorizada.

## Decisões registradas

- Limitação por origem: janela fixa UTC, compartilhada entre instâncias, com cinco solicitações por 15 minutos e 30 conclusões por minuto. Acima do limite, responder `429`; o comportamento independe da existência da conta. A escolha segue a recomendação aceita pelo responsável em 2026-12-15.
- Privacidade temporal: a solicitação responde antes da chamada ao provedor; para contas ativas, registrar a entrega numa fila durável antes de responder. A decisão foi aceita pelo responsável em 2026-12-15.
- Hash de senha: reutilizar o provider de senha e a política de criação de conta.
- O código do IAM-006, incluindo o adaptador de e-mail, foi incluído como base local desta branch. A integração em `main` continua necessária antes do PR ou da liberação desta Issue.

## Referências

- [Issue IAM-007 (#24)](https://github.com/MiqueiasGFernandes/reuniva-api/issues/24)
- [IAM-001 (#1), iniciar sessão](https://github.com/MiqueiasGFernandes/reuniva-api/issues/1)
- [IAM-006 (#21), criar conta de acesso](https://github.com/MiqueiasGFernandes/reuniva-api/issues/21)
