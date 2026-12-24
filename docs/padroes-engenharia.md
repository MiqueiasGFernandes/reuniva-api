# Padrões de engenharia

- Para um novo comportamento ou uma correção, comece com um teste que falhe pelo motivo
  esperado. Implemente o necessário para fazê-lo passar e depois refatore.
  Em correções, mantenha o teste como regressão.
- Implemente invariantes no domínio, coordene a operação no caso de uso e mantenha
  HTTP, persistência e integrações nos adapters. Verifique se a regra já existe
  no mesmo contexto antes de implementá-la.
- Casos de uso dependem de ports para persistência e capacidades externas; não consultam
  pools nem drivers diretamente. Controllers extraem dados HTTP, como headers, e os passam
  explicitamente aos casos de uso.
- Cada caso de uso em `application/use-cases/` implementa seu contrato em
  `domain/use-cases/`. Interfaces começam com `I`; nomes de interfaces port terminam em
  `Port`. Mantenha nomes de arquivo sem o prefixo `I`.
- Em organizações, interfaces de repositório ficam em `domain/repositories/`, com
  sufixo `Repository` na interface e `.repository.ts` no arquivo, sem sufixo `Port`.
- Compare valores de string usando membros de enums em código TypeScript. Use constantes nomeadas em comparações numéricas e represente ausência com `null` nos contratos próprios.
- No código, nomeie entidades e condições em inglês com os termos do domínio. Use nomes que
  explicitem o sujeito e o momento da decisão. Nomeie o resultado de uma chamada assíncrona
  antes de usá-lo como condição de saída e coloque um item por linha em imports multilinha.
- Centralize na entidade as decisões de ciclo de vida que dependem do estado e do prazo.
  Os casos de uso fornecem o instante e coordenam os efeitos específicos da operação.
- Ao traduzir resultados tipados do domínio, declare o sucesso explicitamente e use
  uma verificação com `never` para exigir tratamento de todos os resultados.
- Casos de uso sinalizam falhas ao chamador com exceções próprias do contexto. Lance a
  exceção após confirmar a transação quando a falha exigir persistir uma mudança de estado.
  Exceções customizadas de domínio fornecem `type`, `title`, `status` e `detail` no contrato
  Problem Details da [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html). O
  `GlobalExceptionFilter` usa esses metadados, acrescenta o `instance` da requisição e os
  traduz para a resposta `application/problem+json`; o status HTTP deve corresponder a
  `status`. Dados adicionais usam membros de extensão definidos pelo problema. Não exponha
  stack traces, dados sensíveis ou detalhes internos.
- Casos de uso criam e lançam exceções de domínio para falhas de negócio. Controllers não
  constroem respostas HTTP para essas exceções; somente o `GlobalExceptionFilter` traduz os
  metadados fornecidos pela exceção. O `instance` é preenchido pelo filtro por identificar a
  ocorrência HTTP.
- Coloque as entidades em `domain/entities/` e use o sufixo `Entity` na classe e
  `Entity.ts` no arquivo.
- Na revisão da camada de aplicação, confira se os casos de uso ficam em
  `application/use-cases/` e cada classe expõe um único método, `execute`.
  As interfaces dos casos de uso ficam obrigatoriamente em `domain/use-cases/`.
  Em `application/dtos/`, limite os DTOs a campos e validações declarativas com
  `class-validator`. Valide os DTOs ou commands de entrada com o `ValidationPipe` do Nest no
  `@Body` do controller, antes do caso de uso. Para exigir valor não vazio, use `@IsNotEmpty()`
  em vez de `@MinLength(1)`.
  As entidades de domínio decidem quais dados expor por estado e protegem suas invariantes.
- Use `@Injectable()` nas classes que o NestJS constrói como providers e
  `@Inject(token)` para portas tipadas por interfaces. Nos casos de uso, a exceção
  de dependência do NestJS cobre os decoradores de injeção.
- Em Use Cases de identidade, não importe bibliotecas como `node:crypto` para gerar IDs,
  tokens ou hashes. Declare um port e mantenha a biblioteca concreta no adapter. Gere IDs
  pelo `identifierPort.generate<T>()`, declarando o tipo do identificador na chamada.
- Use Luxon dentro do adapter atrás do port de relógio. Domínio e aplicação usam instantes
  em epoch de milissegundos e não importam Luxon nem manipulam objetos `Date`. Converta para
  `Date` ou ISO somente nas fronteiras de persistência e apresentação.
- O envio de e-mail é exposto por `IEmailGatewayPort`; não adicione adapter de provedor
  concreto até que o provedor seja escolhido e a implementação seja solicitada.
- Registre eventos estruturados relevantes de negócio nos casos de uso por uma porta,
  após a confirmação da transação. Não registre dados pessoais, credenciais ou identificadores
  sem necessidade; evite duplicar falhas já registradas na borda. Logs não são trilha de auditoria.
- Use o Logger padrão do NestJS com mensagens em português, nível adequado, contexto e
  `requestId` quando houver requisição. Registre latência de chamadas externas sem incluir
  conteúdo, parâmetros ou credenciais; use `debug` para informações detalhadas de execução.
  Na porta, escolha explicitamente `log`, `debug`, `verbose`, `warn`, `error` ou `fatal`
  conforme a gravidade do evento, preservando o filtro de `LOG_LEVEL` do NestJS.

## Dados e permissões

- Em operações organizacionais, valide no servidor a identidade, o vínculo com o tenant
  e a permissão para a ação. Aplique o escopo também a consultas, arquivos, cache e jobs.
- Cubra o acesso permitido e a tentativa de acesso indevido entre organizações.
  Verifique que a resposta à tentativa indevida preserva o sigilo sobre a existência do recurso.
- Use dados sintéticos nos testes. Mantenha credenciais, tokens e dados pessoais sensíveis
  fora dos logs e dos exemplos.

## Antes de entregar

Confira os critérios de aceite e a Definition of Done da Constituição. Execute os testes
e as verificações aplicáveis com os comandos documentados em `docs/desenvolvimento.md` no checkout da API. Informe o que passou,
o que falhou e o que ficou sem verificação, com o motivo.

- Quando um teste falhar, corrija a causa e execute novamente a suíte. Repita até que todos
  os testes aplicáveis passem. Não use `skip`, não desative testes nem reduza expectativas
  para ocultar falhas. Mantenha mocks alinhados aos contratos reais para evitar falsos positivos.
  Execute as suítes aplicáveis em toda alteração de código e não conclua enquanto houver
  falhas reproduzíveis sem correção ou bloqueio ambiental documentado.
