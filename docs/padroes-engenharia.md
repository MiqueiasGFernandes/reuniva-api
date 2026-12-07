# Padrões de engenharia

- Para um novo comportamento ou uma correção, comece com um teste que falhe pelo motivo
  esperado. Implemente o necessário para fazê-lo passar e depois refatore.
  Em correções, mantenha o teste como regressão.
- Implemente invariantes no domínio, coordene a operação no caso de uso e mantenha
  HTTP, persistência e integrações nos adapters. Verifique se a regra já existe
  no mesmo contexto antes de implementá-la.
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
- Coloque as entidades em `domain/entities/` e use o sufixo `Entity` na classe e
  `Entity.ts` no arquivo.
- Na revisão da camada de aplicação, confira se os casos de uso ficam em
  `application/use-cases/` e cada classe expõe um único método, `execute`.
  Em `application/dtos/`, limite os DTOs a campos e validações declarativas com
  `class-validator`. Valide os DTOs ou commands de entrada com o `ValidationPipe` do Nest no `@Body` do controller, antes do caso de uso.
  As entidades de domínio decidem quais dados expor por estado e protegem suas invariantes.
- Use `@Injectable()` nas classes que o NestJS constrói como providers e
  `@Inject(token)` para portas tipadas por interfaces. Nos casos de uso, a exceção
  de dependência do NestJS cobre os decoradores de injeção.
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
e as verificações aplicáveis com os comandos do [guia de execução](desenvolvimento.md). Informe o que passou,
o que falhou e o que ficou sem verificação, com o motivo.
