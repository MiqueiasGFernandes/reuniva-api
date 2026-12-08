# Feature Specification: Autenticar usuário para acessar sua igreja

**Feature Branch**: `003-user-auth`

**Created**: 2026-12-07

**Status**: Draft

**Input**: GitHub Issue #1 — [Autenticar usuário para acessar sua igreja](https://github.com/MiqueiasGFernandes/reuniva-api/issues/1)

## Clarifications

### Session 2026-12-07

- Q: Como a pessoa deve autenticar-se para acessar o Reuniva? → A: E-mail e senha gerenciados pelo Reuniva, com recuperação de conta.

### Session 2026-12-08

- Q: Como uma pessoa obtém sua primeira conta de acesso ao Reuniva? → A: O cadastro de conta é uma funcionalidade separada, fora deste escopo.
- Q: O que deve acontecer com as sessões existentes quando uma pessoa redefine sua senha? → A: Encerrar todas as sessões existentes; a pessoa entra novamente com a nova senha.
- Q: Por qual canal a pessoa deve receber as instruções para recuperar sua conta? → A: Pelo e-mail associado à conta.
- Q: Quando uma pessoa solicita recuperação novamente, o que deve acontecer com os links de recuperação anteriores ainda válidos? → A: Um novo link invalida os anteriores.
- Q: Por quanto tempo um link de recuperação deve permitir a redefinição da senha? → A: 30 minutos após a emissão.
- Q: Uma pessoa com conta válida, mas sem vínculo ativo com nenhuma igreja, pode iniciar uma sessão no Reuniva? → A: Pode iniciar sessão, mas não acessar recursos de uma igreja sem vínculo e permissão.
- Q: Uma sessão deve continuar válida por quanto tempo após a pessoa entrar na conta? → A: Expirar 24 horas após a entrada.
- Q: A pessoa deve poder encerrar sua sessão antes de ela expirar? → A: Sim, a sessão atual pode ser encerrada imediatamente.
- Q: Como limitar tentativas excessivas de autenticação e recuperação? → A: Aplicar limitação temporária por endereço de origem, sem revelar se o e-mail existe.

## User Scenarios & Testing

### User Story 1 - Acessar a igreja com vínculo ativo (Priority: P1)

Uma pessoa com identidade válida e vínculo ativo em uma igreja inicia uma sessão com e-mail e senha para usar o Reuniva no contexto daquela igreja e realiza consultas para as quais tem permissão.

**Why this priority**: Autenticação e vínculo válido são condições essenciais para que usuários autorizados acessem dados da igreja.

**Independent Test**: Com identidade válida e vínculo ativo em A, iniciar sessão e consultar um recurso autorizado em A.

**Acceptance Scenarios**:

1. **Given** uma pessoa com identidade válida e vínculo ativo em A, **When** inicia sessão e consulta um recurso permitido em A, **Then** a consulta é atendida dentro do escopo autorizado.
2. **Given** uma pessoa cuja única relação com A é possuir uma ficha no rol, **When** tenta acessar recursos de A, **Then** o acesso é recusado; uma conta válida ainda pode iniciar sessão.

### User Story 2 - Recusar identidade inválida e acesso sem vínculo (Priority: P1)

Uma pessoa sem identidade válida ou sem vínculo ativo na igreja solicitada não acessa o contexto nem recebe informações do rol.

**Why this priority**: A igreja precisa preservar a confidencialidade de seus dados e evitar acesso concedido apenas por conhecer uma pessoa cadastrada.

**Independent Test**: Tentar autenticar com credenciais inválidas e acessar B com identidade válida sem vínculo ativo em B. Ambos os casos são recusados sem revelar dados do rol.

**Acceptance Scenarios**:

1. **Given** credenciais inválidas, **When** a pessoa tenta iniciar sessão, **Then** o acesso é recusado sem revelar se uma conta ou credencial específica existe.
2. **Given** uma pessoa autenticada sem vínculo ativo em B, **When** tenta acessar B, **Then** o acesso é recusado e nenhuma informação do rol de B é retornada.

### User Story 3 - Recuperar conta e controlar sessão (Priority: P1)

Uma pessoa com conta existente recupera seu acesso por e-mail e pode encerrar sua sessão atual.

**Independent Test**: Solicitar recuperação, redefinir a senha com o link recebido e verificar que sessões anteriores são recusadas; encerrar uma nova sessão e verificar sua recusa.

**Acceptance Scenarios**:

1. **Given** um e-mail cadastrado ou não, **When** solicita recuperação, **Then** recebe a mesma resposta; para conta existente, as instruções são enviadas ao e-mail associado.
2. **Given** um link de recuperação válido, **When** outro link é emitido para a mesma conta, **Then** o link anterior é recusado.
3. **Given** um link de recuperação, **When** atinge 30 minutos após sua emissão, **Then** não pode mais redefinir a senha; antes disso, pode ser usado uma única vez.
4. **Given** sessões existentes, **When** a senha é redefinida, **Then** todas são invalidadas e a pessoa precisa entrar novamente.
5. **Given** uma sessão válida, **When** a pessoa a encerra ou ela completa 24 horas após a entrada, **Then** operações posteriores com ela são recusadas.
6. **Given** uma conta válida sem vínculo ativo, **When** a pessoa inicia sessão, **Then** a sessão é permitida e o acesso a recursos de igreja sem vínculo e permissão é recusado.

### Edge Cases

- Uma ficha de membro, por si só, não habilita sessão nem concede vínculo ou acesso a recursos da igreja. Uma conta válida pode iniciar sessão sem vínculo ativo.
- Uma pessoa com vínculo ativo em A e sem vínculo em B pode acessar apenas recursos autorizados em A.
- Uma pessoa cujo vínculo foi revogado não consegue continuar usando o contexto protegido de B em novas operações.
- Uma tentativa de consultar diretamente um recurso de outra igreja não revela sua existência, contagem ou conteúdo.

## Requirements

### Functional Requirements

- **FR-001**: O sistema MUST autenticar uma pessoa antes de permitir acesso a recursos protegidos. Uma conta válida pode iniciar sessão mesmo sem vínculo ativo com igreja.
- **FR-002**: O sistema MUST permitir acesso a uma igreja somente quando a pessoa autenticada possuir vínculo ativo com aquela igreja e permissão para a operação solicitada.
- **FR-003**: O sistema MUST autenticar com e-mail e senha gerenciados pelo Reuniva, recusar credenciais inválidas e oferecer recuperação de conta.
- **FR-004**: A existência de uma ficha de membro, sem identidade e vínculo ativo, MUST NOT conceder acesso ao sistema.
- **FR-005**: O sistema MUST aplicar autorização no servidor para cada operação protegida, limitando consultas ao escopo da igreja e às permissões da pessoa.
- **FR-006**: Respostas a tentativas sem vínculo MUST NOT revelar existência, contagem ou conteúdo de recursos da igreja solicitada.
- **FR-007**: Quando um vínculo ativo for revogado, operações protegidas subsequentes MUST recusar o acesso à igreja correspondente.

- **FR-008**: Ao redefinir a senha, o sistema MUST invalidar todas as sessões existentes da conta e exigir nova autenticação.

- **FR-009**: O sistema MUST enviar as instruções de recuperação ao e-mail associado à conta, sem confirmar a existência da conta na resposta à solicitação.

- **FR-010**: Ao emitir um novo link de recuperação, o sistema MUST invalidar os links de recuperação anteriores da mesma conta.

- **FR-011**: O link de recuperação MUST expirar 30 minutos após sua emissão e MUST ser recusado a partir desse instante.

- **FR-012**: A sessão MUST expirar 24 horas após a entrada e exigir nova autenticação após a expiração.

- **FR-013**: A pessoa autenticada MUST poder encerrar imediatamente sua sessão atual; operações posteriores com essa sessão MUST ser recusadas.
- **FR-014**: O sistema MUST limitar temporariamente tentativas nos endpoints de autenticação e recuperação por endereço de origem, mantendo respostas de recuperação uniformes para e-mails existentes e inexistentes.

### Key Entities

- **Pessoa usuária**: pessoa com identidade verificada que pode autenticar-se no sistema.
- **Identidade de acesso**: credenciais associadas à pessoa usuária e usadas para iniciar uma sessão.
- **Vínculo organizacional**: relação ativa ou revogada entre uma pessoa usuária e uma igreja, com permissões associadas.
- **Sessão autenticada**: estado que permite reconhecer a pessoa usuária durante operações protegidas; não concede por si só acesso a todas as igrejas.

## Success Criteria

### Measurable Outcomes

- **SC-001**: Em todos os cenários de teste com credenciais válidas e vínculo ativo, pessoas autorizadas iniciam sessão e concluem consultas permitidas na igreja vinculada.
- **SC-002**: Em todos os cenários com credenciais inválidas, vínculo ausente ou vínculo revogado, não ocorre acesso protegido nem retorno de dados do rol.
- **SC-003**: Em todos os cenários de acesso entre duas igrejas, uma pessoa vinculada somente a A recebe zero dados, contagens ou confirmação sobre recursos de B.
- **SC-004**: Em todos os cenários em que a pessoa possui apenas uma ficha no rol e não possui conta válida, a tentativa de iniciar sessão é recusada; a ficha, por si só, não concede acesso à igreja.

## Assumptions

- A criação da primeira conta pertence a uma funcionalidade separada, fora deste escopo. A pessoa usuária autentica-se com uma identidade de acesso previamente estabelecida. A recuperação de conta permite que a pessoa retome o acesso sem conceder vínculo organizacional ou permissões adicionais.
- A autenticação identifica a pessoa, enquanto a autorização depende também de vínculo ativo e permissão para cada ação na igreja.
- Esta funcionalidade não cria fichas de membro nem concede vínculo organizacional por meio de uma ficha.
- As consultas e permissões específicas do rol são fornecidas pelas funcionalidades correspondentes e devem respeitar o isolamento organizacional.
