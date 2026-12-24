<!--
Sync Impact Report
Versão: 2.1.0 → 2.1.1 (PATCH, esclarecimento do escopo de governança na integração com o OMX).
Princípios esclarecidos: AI-First Development e Constitutional Governance.
Ratificação geral: pendente.

Sync Impact Report
Versão: 2.0.0 → 2.1.0 (MINOR, contratos de Use Cases, ports, exceções RFC 9457, datas e validação contínua de testes).
Princípios ajustados: Clean Architecture, Clean Code, Testing Strategy, API and Contract Design e Dependency Management.
Ratificação geral: pendente.

Sync Impact Report
Versão: 1.1.0 → 2.0.0 (MAJOR, mudança da estratégia obrigatória de testes).
Princípios ajustados: Testing Strategy, Continuous Integration and Quality Gates e Definition of Done.
Regra adicionada: formulário e sequência de esclarecimento no AI-First Development.
Ratificação geral: pendente.

Sync Impact Report
Versão: 1.0.0 → 1.1.0 (MINOR, inclusão de princípios de produto).
Princípios modificados ou renomeados: nenhum.
Princípios adicionados: Simplicity First, Automation First, Privacy by Design,
Tenant Independence, Accessibility, Value-Driven Development, Affordability e Mission-Oriented.
Seção introduzida: Product Overview, com Objective, Purpose, Target Users,
Core Business Capabilities, Product Principles e Product Identity.
Seções normativas removidas: nenhuma.
Pendência: TODO(RATIFICATION_DATE) — registrar a data após aprovação.
-->

# Reuniva — Engineering Constitution

## Product Overview

### Objective

O Reuniva é uma plataforma SaaS multi-tenant de gestão eclesiástica, desenvolvida para centralizar,
simplificar e automatizar processos administrativos, financeiros e organizacionais de igrejas,
congregações e organizações religiosas.

Seu principal objetivo é reduzir a burocracia, o retrabalho e a dependência de processos manuais,
permitindo que as lideranças dediquem mais tempo à missão da igreja.

### Purpose

- Digitalizar e automatizar processos administrativos.
- Centralizar informações e eliminar a fragmentação de dados.
- Reduzir custos operacionais e esforços manuais.
- Facilitar a comunicação entre lideranças e membros.
- Promover transparência e organização financeira.
- Apoiar a tomada de decisões por meio de dados e indicadores.
- Preservar a segurança, a privacidade e a integridade das informações.
- Proporcionar autonomia e eficiência aos diferentes perfis de usuários.

### Target Users

- **Administradores:** gestão organizacional, configurações, usuários e permissões.
- **Pastores e lideranças:** acompanhamento de membros, congregações, ministérios e indicadores.
- **Secretários:** gestão cadastral, registros, documentos e rotinas administrativas.
- **Tesoureiros:** gestão financeira, contribuições, despesas e prestação de contas.
- **Líderes de células e ministérios:** organização de grupos, participantes, atividades e responsabilidades.
- **Membros:** atualização cadastral, participação em atividades, inscrições em eventos e acesso às informações disponibilizadas pela igreja.

### Core Business Capabilities

| Domínio | Principais rotinas facilitadas |
|---|---|
| Gestão organizacional | Administração de igrejas, congregações, usuários e permissões. |
| Gestão de membros | Cadastro, autocadastro, aprovação, atualização cadastral e acompanhamento de membros. |
| Secretaria | Organização de registros, documentos e processos administrativos. |
| Células e ministérios | Gestão de grupos, lideranças, participantes e atividades. |
| Eventos | Planejamento, divulgação, inscrições e controle de participação. |
| Comunicação | Envio de comunicados, notificações e informações segmentadas. |
| Gestão financeira | Registro de receitas, despesas, dízimos, ofertas e contribuições. |
| Relatórios e indicadores | Acompanhamento de informações administrativas, financeiras e organizacionais. |

### Product Principles

- **Simplicity First:** a plataforma deve ser intuitiva e acessível a usuários com diferentes níveis de familiaridade tecnológica.
- **Automation First:** processos repetitivos devem ser automatizados sempre que houver benefício operacional.
- **Privacy by Design:** informações pessoais, religiosas e financeiras devem ser protegidas desde a concepção das funcionalidades.
- **Tenant Independence:** cada organização deve possuir autonomia administrativa e isolamento de suas informações.
- **Accessibility:** a experiência deve considerar diferentes dispositivos, capacidades e perfis de usuários.
- **Value-Driven Development:** funcionalidades devem resolver problemas reais e gerar valor mensurável para as organizações.
- **Affordability:** os custos operacionais devem permitir que a plataforma seja economicamente acessível a igrejas de diferentes portes.
- **Mission-Oriented:** a tecnologia deve servir à missão da igreja, e não adicionar complexidade às suas atividades.

### Product Identity

**Reuniva — A missão une. A Reuniva organiza.**

## 1. Purpose

Esta Constituição estabelece os princípios fundamentais, padrões de qualidade e restrições obrigatórias para o desenvolvimento, manutenção e evolução do Reuniva.

Todas as especificações, decisões arquiteturais, implementações, refatorações e contribuições humanas ou geradas por inteligência artificial devem respeitar este documento.

### Linguagem normativa

- **MUST:** requisito obrigatório.
- **MUST NOT:** comportamento expressamente proibido.
- **SHOULD:** recomendação que somente pode ser desconsiderada mediante justificativa técnica.
- **MAY:** comportamento opcional.

## 2. Core Principles

### I. Clean Architecture

- A aplicação MUST respeitar os princípios da Clean Architecture.
- As dependências MUST apontar das camadas externas para as internas.
- O domínio MUST permanecer independente de frameworks, bancos de dados, protocolos de comunicação e serviços externos.
- Regras de negócio MUST NOT ser implementadas em controllers, handlers, middlewares ou repositories.
- Casos de uso MUST representar operações da aplicação e coordenar a execução das regras de domínio.
- Cada implementação de Use Case MUST implementar uma interface correspondente localizada em `domain/use-cases/`; a implementação MUST permanecer em `application/use-cases/`.
- Casos de uso MUST acessar persistência e capacidades externas por ports, sem consultar diretamente pools, drivers ou clientes de infraestrutura.
- Integrações externas MUST ser encapsuladas por contratos e adapters.
- Implementações concretas de infraestrutura MUST NOT ser instanciadas diretamente pelo domínio ou pelos casos de uso.
- A injeção de dependências MUST ser utilizada para desacoplar componentes.
- Entidades de domínio MUST NOT ser acopladas a modelos de persistência.
- Cada camada MUST possuir responsabilidades claramente definidas.

### II. Domain-Driven Design (DDD)

- O software MUST representar explicitamente os conceitos e regras do domínio de negócio.
- A linguagem ubíqua MUST ser consistente entre código, documentação, especificações e comunicação.
- Bounded Contexts MUST possuir responsabilidades e fronteiras claramente definidas.
- Entidades MUST proteger suas invariantes.
- Value Objects SHOULD ser utilizados para representar conceitos definidos por seus valores.
- Value Objects MUST ser imutáveis.
- Aggregates MUST estabelecer limites de consistência transacional.
- Alterações internas de um Aggregate MUST respeitar sua Aggregate Root.
- Domain Services SHOULD ser utilizados quando uma regra de negócio não pertencer naturalmente a uma entidade ou Value Object.
- Domain Events SHOULD representar acontecimentos relevantes para o negócio.
- Contextos distintos MUST NOT compartilhar diretamente seus modelos internos.
- Regras de negócio MUST NOT ser duplicadas entre diferentes componentes.
- Modelagens excessivamente complexas MUST NOT ser introduzidas em domínios que não necessitem delas.

### III. SOLID

Todo código MUST respeitar os princípios SOLID de maneira pragmática.

- **Single Responsibility:** cada componente deve possuir uma responsabilidade coesa e um motivo principal para mudança.
- **Open/Closed:** extensões previsíveis devem minimizar alterações desnecessárias em comportamentos estáveis.
- **Liskov Substitution:** implementações de um contrato devem respeitar seu comportamento esperado.
- **Interface Segregation:** contratos devem ser pequenos, específicos e orientados às necessidades dos consumidores.
- **Dependency Inversion:** componentes de alto nível devem depender de abstrações quando necessário para preservar as fronteiras arquiteturais.

Abstrações sem benefício concreto MUST NOT ser introduzidas apenas para satisfazer formalmente um princípio.

### IV. Clean Code

- O código MUST ser legível, expressivo, previsível e consistente.
- Nomes de classes, métodos, funções e variáveis MUST comunicar suas intenções.
- Código, identificadores e contratos técnicos MUST ser escritos em inglês.
- Funções e métodos SHOULD ser pequenos e possuir responsabilidades coesas.
- Efeitos colaterais MUST ser explícitos ou claramente delimitados.
- Magic numbers e magic strings MUST NOT representar conceitos de negócio sem significado explícito.
- Boolean flags que alterem substancialmente a responsabilidade de uma função SHOULD ser evitadas.
- Condicionais excessivamente aninhadas SHOULD ser substituídas por estruturas mais legíveis.
- Comentários SHOULD explicar motivações e decisões, não repetir o comportamento evidente do código.
- Nomes de interfaces MUST começar com `I`. Interfaces de ports MUST terminar com `Port`. Nomes de arquivo MUST NOT receber o prefixo `I` por causa da interface que exportam.
- Código morto, imports não utilizados e implementações obsoletas MUST ser removidos.
- Exceções MUST NOT ser silenciosamente ignoradas.
- O código MUST priorizar legibilidade sobre soluções excessivamente engenhosas.

### V. Strong Typing

- Todo código de aplicação MUST possuir tipagem explícita ou estaticamente inferível.
- Tipos de parâmetros, retornos, atributos e contratos públicos MUST ser definidos de maneira inequívoca.
- Tipos desconhecidos, parcialmente desconhecidos ou implicitamente dinâmicos MUST NOT ser introduzidos.
- O uso de `Any` ou mecanismos equivalentes MUST NOT ser utilizado para contornar erros de tipagem.
- Conversões de tipos MUST ser explícitas e justificáveis.
- Dados externos MUST ser validados antes de ingressarem no domínio.
- Erros de análise estática MUST ser corrigidos antes da integração do código.
- Supressões de verificações de tipos somente MAY ser utilizadas em fronteiras externas inevitáveis, mediante justificativa documentada.

### VI. DRY — Don't Repeat Yourself

- Cada regra de negócio MUST possuir uma única fonte de verdade dentro do seu contexto.
- Validações, políticas, contratos e comportamentos compartilhados MUST ser reutilizados quando representarem o mesmo conhecimento.
- Antes de implementar uma nova funcionalidade, componentes existentes MUST ser avaliados quanto à possibilidade de reutilização.
- Duplicações semânticas MUST ser eliminadas.
- Abstrações prematuras MUST NOT ser criadas apenas para eliminar similaridades sintáticas.
- Bounded Contexts MUST NOT ser indevidamente acoplados em nome da reutilização.
- Componentes genéricos MUST possuir responsabilidade e propósito claramente definidos.

### VII. KISS and YAGNI

- A solução mais simples que satisfaça os requisitos e atributos de qualidade MUST ser priorizada.
- Funcionalidades sem requisitos ou necessidades comprovadas MUST NOT ser implementadas.
- Design Patterns MUST ser utilizados para resolver problemas reais.
- Novas dependências, serviços e abstrações MUST possuir justificativa técnica.
- Otimizações prematuras MUST NOT comprometer a legibilidade.
- A arquitetura SHOULD evoluir incrementalmente conforme as necessidades do produto.
- Microserviços e sistemas distribuídos MUST NOT ser introduzidos sem justificativa baseada em necessidades concretas.

## 3. Testing Constitution

### VIII. Test-Driven Development (TDD)

TDD MUST ser o fluxo padrão para implementação de novos comportamentos de negócio e correções de defeitos.

O ciclo obrigatório é:

1. **Red:** escrever um teste que represente o comportamento esperado e falhe pelo motivo correto.
2. **Green:** implementar o código necessário para satisfazer o teste.
3. **Refactor:** melhorar a implementação preservando o comportamento validado.

- Correções de bugs MUST incluir testes de regressão.
- Critérios de aceite MUST ser traduzidos em cenários verificáveis.
- Testes MUST NOT ser enfraquecidos ou removidos simplesmente para permitir que uma implementação incorreta seja aprovada.
- Alterações em testes existentes MUST ser justificadas por mudanças legítimas de comportamento.

### IX. Testing Strategy

A cobertura automatizada de regras de negócio MUST ser feita por testes end-to-end (E2E).
Testes unitários MAY cobrir comportamentos técnicos isolados quando úteis.

| Tipo | Responsabilidade |
|---|---|
| Unitário | Comportamentos técnicos isolados, quando aplicável |
| Integração | Persistência, adapters, mensageria e integrações reais |
| Contrato | Compatibilidade entre APIs, módulos e sistemas |
| End-to-End | Regras de negócio e jornadas críticas do usuário |
| Segurança | Autenticação, autorização e isolamento de tenants |
| Regressão | Prevenção da recorrência de defeitos |

- Testes unitários MUST NOT depender de infraestrutura externa.
- Testes de integração SHOULD utilizar dependências reais em ambientes isolados.
- Testes E2E MUST cobrir jornadas críticas de negócio.
- Mocks SHOULD ser utilizados principalmente nas fronteiras arquiteturais.
- Mocks MUST NOT substituir o comportamento que está sendo efetivamente testado.
- Testes MUST ser determinísticos, independentes e repetíveis.
- Testes MUST NOT depender de sua ordem de execução.
- Testes MUST NOT utilizar dados pessoais reais.
- Testes MUST NOT depender de serviços ou bancos de produção.
- Testes aplicáveis MUST ser executados após cada alteração de código. Falhas MUST ser corrigidas na causa e as suítes executadas novamente até passarem; problemas não resolvidos MUST impedir que a alteração seja declarada concluída.
- Testes MUST NOT ser pulados, desabilitados ou ter expectativas enfraquecidas para ocultar falhas. Mocks MUST respeitar os contratos reais para evitar falsos positivos.

### X. Test Quality and Coverage

- Testes MUST validar comportamentos observáveis, e não detalhes internos de implementação.
- Cada cenário SHOULD utilizar o padrão Arrange, Act, Assert.
- Nomes dos testes MUST descrever o comportamento esperado.
- Cenários positivos, negativos, casos de fronteira e condições excepcionais MUST ser considerados.
- Regras críticas de negócio MUST possuir testes explícitos.
- Testes instáveis MUST ser corrigidos e não simplesmente ignorados.
- Testes condicionais que resultem em `skip`, `only` ou equivalentes MUST NOT ser usados para contornar pré-requisitos; prepare o ambiente documentado ou reporte um bloqueio ambiental real.
- Cobertura global de linhas SHOULD ser igual ou superior a 80%.
- Cobertura de linhas das regras críticas de domínio SHOULD ser igual ou superior a 90%.
- Cobertura numérica MUST NOT ser considerada evidência suficiente de qualidade.
- Regras de autorização e isolamento entre tenants MUST possuir cenários positivos e negativos, independentemente da cobertura percentual.

## 4. Security Constitution

### XI. Security by Design

- Segurança MUST ser considerada desde a especificação de cada funcionalidade.
- O sistema MUST adotar os princípios de Zero Trust, Least Privilege e Defense in Depth.
- A autorização MUST operar sob o princípio de Deny by Default.
- Entradas provenientes de fontes externas MUST ser consideradas não confiáveis.
- Dados recebidos MUST ser validados no servidor.
- Consultas ao banco MUST utilizar parâmetros seguros.
- Informações sensíveis MUST ser protegidas durante transporte e armazenamento.
- Senhas MUST ser armazenadas utilizando algoritmos de hashing adequados para senhas.
- Credenciais, tokens e secrets MUST NOT ser armazenados no código-fonte.
- Tokens, senhas e informações pessoais sensíveis MUST NOT ser registrados em logs.
- Endpoints sensíveis MUST possuir mecanismos de proteção contra abuso.
- Dependências MUST ser verificadas periodicamente quanto a vulnerabilidades.
- Novas funcionalidades MUST considerar os riscos aplicáveis do OWASP Top 10.
- Vulnerabilidades críticas exploráveis MUST impedir a publicação de versões afetadas.

### XII. Authentication and Authorization

- Autenticação e autorização MUST ser responsabilidades distintas.
- Autenticação MUST NOT implicar autorização automática.
- Permissões MUST ser verificadas no servidor em todas as operações protegidas.
- O frontend MUST NOT ser considerado uma fronteira de segurança.
- O modelo RBAC MUST respeitar as permissões definidas para cada contexto organizacional.
- Sessões e tokens MUST possuir políticas explícitas de expiração e revogação.
- Refresh tokens, quando utilizados, MUST possuir proteção adequada contra reutilização indevida.
- Operações administrativas sensíveis MUST possuir rastreabilidade.
- O sistema MUST impedir elevação indevida de privilégios.
- Usuários MUST NOT poder atribuir permissões que não estejam autorizados a conceder.

### XIII. Multi-Tenancy and Tenant Isolation

O isolamento entre organizações é uma propriedade fundamental e inegociável do Reuniva.

- Todo recurso pertencente a uma organização MUST possuir identificação explícita de seu tenant.
- Operações sobre recursos organizacionais MUST considerar o contexto do tenant autenticado.
- O tenant informado pelo cliente MUST NOT ser considerado confiável sem validação.
- O acesso a recursos MUST validar simultaneamente identidade, organização e permissões.
- Consultas sobre dados organizacionais MUST respeitar o escopo do tenant.
- Chaves de cache e arquivos privados MUST respeitar as fronteiras organizacionais.
- Eventos e operações assíncronas MUST preservar o contexto organizacional.
- Um usuário MUST NOT acessar recursos de outro tenant sem autorização explícita.
- A existência de recursos de outros tenants MUST NOT ser revelada indevidamente.
- O isolamento MUST ser validado por testes automatizados.
- Funcionalidades administrativas globais MUST possuir mecanismos explícitos de autorização e auditoria.

Qualquer violação de isolamento entre tenants MUST ser tratada como incidente crítico de segurança.

### XIV. Privacy and LGPD

- O tratamento de dados pessoais MUST respeitar os requisitos aplicáveis da LGPD.
- A coleta de informações MUST possuir finalidade legítima e definida.
- Somente dados necessários para a finalidade estabelecida SHOULD ser coletados.
- Informações que revelem convicção religiosa ou filiação a organizações religiosas MUST receber proteção compatível com dados pessoais sensíveis.
- Dados financeiros e informações de menores MUST possuir controles de acesso compatíveis com seus riscos.
- Dados de produção MUST NOT ser copiados indiscriminadamente para ambientes inferiores.
- Políticas de retenção, exclusão e anonimização MUST ser estabelecidas.
- Direitos dos titulares MUST ser considerados no desenho das funcionalidades.
- Logs e trilhas de auditoria MUST respeitar os princípios de minimização de dados.
- Integrações com terceiros MUST ser avaliadas quanto aos riscos de privacidade.

## 5. Data and Integration

### XV. Data Integrity and Persistence

- Invariantes de negócio MUST ser protegidas pelo domínio e, quando aplicável, pelo banco de dados.
- Transações MUST possuir limites explícitos.
- Restrições de unicidade e integridade referencial MUST ser utilizadas quando aplicáveis.
- Repositories MUST abstrair mecanismos de persistência sem incorporar regras de negócio.
- Alterações estruturais no banco MUST utilizar migrations versionadas.
- Alterações destrutivas MUST possuir estratégia de recuperação.
- Valores monetários MUST NOT utilizar tipos de ponto flutuante binário.
- Instantes de tempo MUST ser armazenados de maneira inequívoca, preferencialmente em UTC.
- Luxon MUST ser a biblioteca padrão de datas e horários dentro do adapter de tempo. Domínio e aplicação MUST acessar o tempo por um port e MUST NOT importar Luxon nem manipular objetos `Date`; instantes internos MUST usar epoch em milissegundos. Conversões para `Date` ou ISO MUST ocorrer somente em adapters de entrada e saída.
- Operações críticas sujeitas à concorrência MUST possuir mecanismos de controle de consistência.
- Backups e procedimentos de restauração MUST ser periodicamente validados.

### XVI. API and Contract Design

- APIs MUST possuir contratos claros, documentados e consistentes.
- Entidades de domínio MUST NOT ser diretamente expostas como contratos públicos.
- DTOs MUST delimitar dados de entrada e saída.
- APIs HTTP MUST respeitar a semântica dos métodos e status codes.
- Respostas de erro MUST seguir um formato padronizado.
- Respostas de erros customizados MUST seguir Problem Details da RFC 9457 em `application/problem+json`. Exceções customizadas MUST fornecer `type`, `title`, `status` e `detail`; o filtro global MUST acrescentar o `instance` da requisição e usar o mesmo valor de `status` na resposta HTTP.
- Casos de uso MUST lançar exceções de domínio para falhas de negócio; controllers MUST NOT traduzir essas exceções em respostas HTTP. O filtro global MUST serializar os metadados fornecidos pela exceção.
- Stack traces e detalhes internos MUST NOT ser expostos aos consumidores.
- Alterações incompatíveis em contratos públicos MUST possuir estratégia de versionamento ou migração.
- Operações sobre grandes coleções MUST possuir mecanismos de paginação ou processamento limitado.
- Operações críticas sujeitas a reenvio MUST possuir mecanismos de idempotência quando aplicável.
- A documentação OpenAPI MUST permanecer consistente com a implementação.

### XVII. Resilience and Integration

- Chamadas externas MUST possuir timeouts explícitos.
- Retries MUST ser limitados e aplicados somente quando seguros.
- Retries SHOULD utilizar exponential backoff e jitter.
- Operações assíncronas MUST considerar duplicidade, falhas e reprocessamento.
- Consumidores de mensagens MUST ser idempotentes quando houver possibilidade de entrega duplicada.
- Falhas externas MUST NOT comprometer desnecessariamente funcionalidades independentes.
- Circuit Breakers SHOULD ser utilizados quando o perfil da integração justificar sua adoção.
- Operações que exijam consistência entre persistência e publicação de eventos MUST possuir mecanismos confiáveis, como Transactional Outbox, quando aplicável.

## 6. Operational Excellence

### XVIII. Observability

- A aplicação MUST fornecer logs estruturados.
- Requisições e operações distribuídas SHOULD possuir correlation IDs ou identificadores de tracing.
- Erros MUST possuir informações suficientes para diagnóstico sem exposição de dados sensíveis.
- Métricas MUST permitir acompanhar disponibilidade, latência, taxa de erros e saturação de recursos.
- Operações críticas SHOULD possuir métricas de negócio.
- Alertas MUST possuir critérios acionáveis.
- Logs MUST NOT substituir tratamento adequado de exceções.
- Health checks SHOULD representar adequadamente a disponibilidade dos componentes.

### XIX. Performance and Scalability

- Decisões de otimização MUST ser fundamentadas em evidências ou requisitos mensuráveis.
- Consultas ineficientes e problemas de N+1 MUST ser evitados.
- Recursos computacionais MUST possuir limites adequados.
- Processamentos de longa duração SHOULD ser executados de maneira assíncrona quando apropriado.
- Cache SHOULD ser utilizado quando houver benefícios comprovados.
- Estratégias de cache MUST considerar invalidação, consistência e isolamento organizacional.
- Componentes SHOULD permitir escalabilidade horizontal quando economicamente justificável.
- A arquitetura MUST considerar o custo operacional proporcionalmente ao estágio do produto.

### XX. Infrastructure Portability

- O domínio e os casos de uso MUST NOT depender diretamente de provedores de infraestrutura.
- Integrações específicas de provedores MUST ser encapsuladas.
- Configurações específicas de ambientes MUST permanecer externas ao código.
- A aplicação SHOULD possuir processos reproduzíveis de build e deployment.
- Dependências proprietárias MUST possuir justificativa técnica ou financeira.
- A infraestrutura SHOULD ser automatizada conforme a maturidade do produto.
- Decisões arquiteturais MUST considerar custos, manutenção e possibilidade de migração.

## 7. Development Governance

### XXI. Specification-Driven Development (SDD)

- Novas funcionalidades MUST possuir especificação proporcional à sua complexidade.
- Especificações MUST definir objetivos, requisitos, restrições e critérios de aceite verificáveis.
- Implementações MUST ser rastreáveis até requisitos ou decisões documentadas.
- O planejamento técnico MUST ser validado contra esta Constituição antes da implementação.
- Mudanças de comportamento MUST ser refletidas nas especificações correspondentes.
- Decisões arquiteturais relevantes MUST ser registradas em Architecture Decision Records (ADRs).
- Requisitos ambíguos que afetem segurança, integridade ou comportamento de negócio MUST ser esclarecidos antes da implementação.

### XXII. AI-First Development

Agentes de inteligência artificial estão sujeitos às mesmas restrições aplicáveis aos desenvolvedores humanos.

- Agentes MUST consultar as especificações, a Constituição e as instruções do repositório antes de implementar alterações.
- Agentes MUST analisar componentes existentes antes de criar novas implementações.
- Agentes MUST NOT inventar requisitos, APIs, bibliotecas ou comportamentos.
- Agentes MUST NOT alterar testes ou mecanismos de segurança para ocultar falhas.
- Agentes MUST NOT desabilitar ferramentas de análise estática para aprovar uma implementação.
- Agentes MUST NOT introduzir dependências sem justificativa.
- Agentes MUST preservar comportamentos não relacionados à tarefa.
- Alterações MUST possuir escopo compatível com o objetivo solicitado.
- Agentes MUST validar suas alterações por meio dos testes e ferramentas de qualidade disponíveis.
- Validações não executadas MUST ser explicitamente reportadas.
- Agentes MUST NOT declarar sucesso de verificações que não foram efetivamente realizadas.
- Alterações destrutivas ou que afetem segurança e dados MUST receber aprovação humana apropriada.

#### Perguntas e decisões

- Quando precisar esclarecer uma informação relevante ou obter uma decisão do responsável, o agente MUST usar o mecanismo de esclarecimento aplicável. Na especificação da API conduzida pelo Spec Kit, siga a skill `$speckit-clarify`. Nos fluxos supervisionados do OMX, siga o protocolo nativo de esclarecimento do fluxo ativo e registre as decisões nos artefatos pertinentes. As regras abaixo detalham o esclarecimento pelo Spec Kit.
- O agente MUST apresentar uma pergunta de cada vez, em formulário quando disponível. A pergunta MUST ser completa, compreensível por si só e acompanhada de uma frase sobre o impacto da decisão.
- Quando houver opções, o formulário MUST oferecer de duas a cinco alternativas mutuamente exclusivas, com a recomendação em primeiro lugar e a justificativa correspondente. Quando a decisão exigir texto livre, o agente MUST pedir uma resposta curta de até cinco palavras e sugerir uma resposta quando houver base para isso.
- Quando o formulário estiver indisponível, o agente MUST usar os rótulos e a tabela de alternativas do `$speckit-clarify` na conversa. Uma resposta explícita como “sim” ou “recomendada” aceita a recomendação apresentada.
- O agente MUST aguardar resposta explícita antes de executar trabalho que dependa dela. Resposta ambígua MUST ser esclarecida na mesma pergunta. Silêncio ou opção pré-selecionada MUST NOT ser tratados como aprovação.
- Após validar a resposta, o agente MUST registrar a decisão no artefato correspondente antes de fazer outra pergunta. Cada rodada de esclarecimento MUST terminar quando as ambiguidades relevantes forem resolvidas, quando o responsável pedir para parar ou ao atingir cinco perguntas. Pendências relevantes MUST ser registradas.

### XXIII. Continuous Integration and Quality Gates

Alterações que violem os quality gates obrigatórios MUST NOT ser integradas à branch principal.

O pipeline MUST contemplar, conforme aplicabilidade:

- Build da aplicação.
- Formatação de código.
- Linting.
- Verificação estática de tipos.
- Testes unitários de comportamentos técnicos, quando aplicáveis.
- Testes de integração.
- Testes E2E para regras de negócio e jornadas críticas.
- Verificação de secrets.
- Análise de vulnerabilidades.
- Validação de migrations.
- Validação dos contratos públicos.

Falhas em verificações obrigatórias MUST bloquear a integração.

### XXIV. Dependency Management

- Dependências externas MUST possuir propósito claramente definido.
- Use Cases de identidade MUST NOT importar bibliotecas de infraestrutura para gerar IDs ou tokens, ou calcular hashes de credenciais e tokens. Essas capacidades MUST ser expostas por ports e implementadas por adapters; hashes de tokens persistidos MUST permanecer na fronteira de persistência.
- A interface de geração de identificadores MUST permitir declarar o tipo genérico de retorno na chamada, restrito a identificadores string.
- Bibliotecas SHOULD possuir manutenção ativa e histórico adequado de segurança.
- Versões MUST ser gerenciadas de maneira reproduzível.
- Licenças MUST ser compatíveis com a utilização comercial do SaaS.
- Dependências desnecessárias MUST ser removidas.
- Dependências equivalentes MUST NOT ser introduzidas sem justificativa.
- Implementações próprias de mecanismos criptográficos MUST NOT substituir bibliotecas consolidadas.

## 8. Definition of Done

Uma funcionalidade somente poderá ser considerada concluída quando todos os critérios aplicáveis forem satisfeitos.

- [ ] Requisitos e critérios de aceite atendidos.
- [ ] Conformidade com a Constitution.
- [ ] Conformidade com os limites arquiteturais.
- [ ] Regras de domínio protegidas.
- [ ] Testes E2E cobrem as regras de negócio.
- [ ] Testes unitários de comportamentos técnicos implementados quando aplicáveis.
- [ ] Testes de integração implementados quando aplicáveis.
- [ ] Jornadas críticas validadas quando aplicáveis.
- [ ] Cenários negativos e de fronteira considerados.
- [ ] Autenticação e autorização validadas.
- [ ] Isolamento entre tenants validado.
- [ ] Requisitos de privacidade considerados.
- [ ] Ausência de duplicações semânticas injustificadas.
- [ ] Tipagem estática validada.
- [ ] Ausência de secrets no código.
- [ ] Logs e observabilidade adequados.
- [ ] Contratos e documentação atualizados.
- [ ] Migrations versionadas quando aplicáveis.
- [ ] Quality gates obrigatórios aprovados.
- [ ] Débitos técnicos e limitações documentados.

## 9. Constitutional Governance

### Hierarchy

A precedência desta Constituição rege os requisitos de produto, domínio, engenharia e qualidade. Os contratos do OMX regem a seleção de modos de execução, a orquestração, o uso de ferramentas, as fronteiras de autoridade e o estado do ambiente de execução.

No seu escopo, esta Constituição possui precedência sobre:

1. Instruções operacionais de desenvolvimento.
2. AGENTS.md.
3. Skills e prompts de agentes.
4. Especificações funcionais e técnicas.
5. Planos de implementação.
6. Convenções locais de código.
7. Implementações existentes.

Requisitos legais e obrigações de segurança aplicáveis possuem precedência sobre esta Constituição.

### Exceptions

Exceções a princípios constitucionais MUST possuir:

- Justificativa técnica.
- Identificação do princípio afetado.
- Avaliação de riscos.
- Alternativas consideradas.
- Aprovação explícita do responsável pelo projeto.
- Estratégia de mitigação.
- Prazo de revisão, quando aplicável.

Exceções MUST NOT autorizar violações legais ou acessos indevidos a dados.

### Amendments

Toda alteração constitucional MUST ser documentada e versionada.

O versionamento MUST seguir Semantic Versioning:

- **MAJOR:** remoção ou redefinição incompatível de princípios.
- **MINOR:** introdução de novos princípios ou obrigações.
- **PATCH:** esclarecimentos e correções sem alteração normativa relevante.

A conformidade MUST ser revisada no planejamento técnico (XXI) e na conclusão da funcionalidade
(Definition of Done), considerando as exceções aprovadas.

**Version:** 2.1.1

**Status:** Proposed

**Project:** Reuniva

**Ratification:** Pending approval

**Ratified:** TODO(RATIFICATION_DATE): registrar a data da aprovação.

**Last Amended:** 2026-12-18
