# Pesquisa — IAM-001

## Conta e credenciais

**Decisão.** Autenticar a conta existente com e-mail e senha gerenciados pelo Reuniva. A primeira conta é provisionada pela funcionalidade de cadastro. Aplicar hash de senha com salt individual, resposta uniforme a credenciais inválidas e limitação de tentativas. O contrato da credencial deve também servir ao futuro produtor dos hashes.

**Fundamento e alternativas.** O runtime declarado em `package.json` oferece primitivas assíncronas de derivação de senha. Avaliar Argon2id e scrypt no runtime do projeto, com formato que registre algoritmo, salt e custo para verificação futura. Calibrar memória e latência no ambiente de execução. O repositório não declara biblioteca de hash ou limitador de tentativas. A spec escolhe limitação temporária por endereço de origem nos endpoints de autenticação e recuperação. Janela, limite, resposta HTTP ao atingir o limite e armazenamento compartilhado entre instâncias ainda precisam de decisão operacional; T018 e T024 ficam bloqueadas até a política ser definida. Parâmetros do hash também requerem calibração no ambiente antes de produção. [Node.js Crypto](https://nodejs.org/api/crypto.html) · [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)

## Sessão e autorização

**Decisão.** Reutilizar o bearer token da ORG-001. O servidor deve reconhecer a conta por 24 horas a partir do login, encerrar somente a sessão apresentada no logout e invalidar todas as sessões da conta na redefinição da senha. Uma conta ativa pode entrar mesmo sem igreja. Em cada operação organizacional, consultar vínculo e permissão atuais no tenant solicitado.

**Fundamento e alternativas.** A persistência de sessões opacas em PostgreSQL permite aplicar revogação na próxima operação usando a infraestrutura transacional disponível. Uma credencial autocontida que só verifica assinatura e prazo continuaria válida após logout. Guardar apenas o resumo do token aleatório da sessão. Serializar emissão de sessão e troca de senha por conta, revalidando a credencial sob o bloqueio para impedir a emissão tardia com senha antiga.

## Recuperação

**Decisão.** Enviar ao e-mail associado à conta um link de uso único, válido por 30 minutos após a emissão. Para uma mesma conta, uma emissão substitui os links anteriores. A confirmação consome o segredo, troca o hash e invalida as sessões em uma única transação. A resposta à solicitação é uniforme.

**Fundamento e alternativas.** A spec fixa destinatário, expiração e substituição. Persistir o resumo do segredo e coordenar emissões e consumo pelo mesmo bloqueio da conta garante uso único inclusive em solicitações concorrentes. Entrega real depende de transporte de e-mail configurado. Um coletor de teste serve para verificar destinatário e conteúdo no ambiente isolado.

## Integrações da aplicação

| Fronteira | Evidência no repositório | Consequência para o desenho |
|---|---|---|
| Identidade da ORG-001 | `src/module/organizations/application/ports/registration-identity.port.ts` define autenticação e bloqueio da conta na transação do cadastro. O provider em `infrastructure/providers/registration-integration.providers.ts` retorna identidade ausente e conta inativa. | Substituir esse provider pela identidade real. Preservar a ordem de bloqueio, primeiro conta, depois cadastro. |
| Vínculo e permissão | A organização expõe apenas cadastro, consulta e correção de solicitação de registro. A porta de designação do primeiro administrador é uma operação de escrita e seu provider padrão recusa a designação. Não há recurso de igreja nem consulta de vínculo/permissão por operação. | T003 confirma que a integração real não está disponível neste repositório. T014 e E2E de autorização permanecem bloqueados até a implementação/contrato do módulo de vínculo e recursos protegidos. Não introduzir uma decisão permissiva ou um recurso artificial para simular a autorização de produção. |
| Entrega de e-mail | A aplicação e as dependências diretas não fornecem adapter de envio. | A porta deve atender FR-009. O responsável definiu a criação do gateway nesta etapa e adiou o adaptador concreto. |
