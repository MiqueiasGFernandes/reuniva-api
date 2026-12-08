# Validação — IAM-001

## Executar após a implementação

Na raiz do repositório, use o Node.js de `.nvmrc`, npm e Docker Compose. O Compose publica o PostgreSQL descartável em uma porta atribuída pelo Docker.

```sh
npm ci
docker compose -f docker-compose.yml up -d --wait
npm run build
npm run test:unit
npm run test:integration
npm run test:e2e
```

Ao terminar, inclusive em caso de falha, execute `docker compose -f docker-compose.yml down`.

## Preparar as jornadas E2E

Carregue as migrations de organizações e identidade no banco descartável. Use contas sintéticas previamente criadas, igrejas A e B, fichas do rol e permissões conhecidas. O setup atual de ORG-001 substitui a porta de identidade. Para IAM-001, carregue o módulo real e percorra por HTTP uma consulta protegida de igreja com os adaptadores reais de vínculo e permissão. A ausência dessa rota ou dos adaptadores bloqueia a validação de isolamento.

Controle o relógio para testar os limites sem espera real. No teste da jornada HTTP, intercepte a chamada a `EmailGateway.send` para conferir o destinatário e usar o link da mensagem. A entrega em caixa postal será validada com o futuro adaptador. Os caminhos abaixo usam o prefixo e os códigos definidos no [contrato HTTP](contracts/openapi.yaml).

| Cenário | Ação e resultado esperado |
|---|---|
| Sessão e acesso permitido (FR-001, FR-002, FR-003, FR-005, SC-001) | Inicie sessão com e-mail e senha válidos. Use o token para consultar A com permissão e confira os dados retornados. Repita sem token e com vínculo ativo sem permissão. Ambas as consultas devem ser recusadas. |
| Credenciais e ficha do rol (FR-003, FR-004, SC-002, SC-004) | Compare login com senha incorreta e e-mail desconhecido. Ambos retornam o mesmo 401. Uma pessoa com apenas ficha no rol também recebe 401. Uma conta válida sem vínculo inicia sessão e tem a consulta à igreja recusada, inclusive se possuir ficha. |
| Isolamento e revogação (FR-005, FR-006, FR-007, SC-002, SC-003) | Com o token válido de uma conta vinculada apenas a A, consulte a listagem de B e tente acessar diretamente recursos existentes e inexistentes de B. As respostas devem ocultar existência, contagem e conteúdo. Revogue o vínculo em A e repita imediatamente a consulta antes permitida. Ela deve ser recusada. |
| Recuperação por e-mail (FR-009) | Solicite recuperação para um endereço cadastrado e outro desconhecido. Compare status 202 e corpo. Apenas a solicitação para a conta existente aciona o gateway, com o e-mail associado como destinatário. |
| Substituição e uso único (FR-010, FR-011) | Solicite dois links da mesma conta. O primeiro é recusado após a emissão do segundo. Envie duas conclusões concorrentes com o segundo link válido. Apenas uma redefine a senha. |
| Prazo do link (FR-011) | Em casos independentes, use um link ainda não consumido aos 30 minutos menos 1 ms e exatamente aos 30 minutos após a emissão. Espere 204 no primeiro caso e 400 no segundo. |
| Redefinição com sessões ativas (FR-008) | Abra duas sessões e redefina a senha. Ambas devem falhar na consulta seguinte. A senha antiga é recusada e a nova permite entrar. Confira que vínculos e permissões mantêm seu estado anterior. |
| Prazo da sessão (FR-012) | Consulte A com a mesma sessão às 24 horas menos 1 ms após a entrada e novamente ao completar 24 horas. A primeira consulta tem sucesso e a segunda exige nova autenticação. |
| Logout (FR-013) | Com duas sessões da mesma conta, envie `DELETE /identity/sessions/current` com o primeiro token. Espere 204. A próxima operação protegida com ele é recusada e a segunda sessão continua válida. |
| Integração com ORG-001 | Inicie e retome o cadastro organizacional com a identidade real. Após encerrar a conta, confirme a recusa de acesso ao cadastro. |

Confira os resultados individuais das jornadas IAM-001 na saída do Jest. A suíte E2E existente cobre o cadastro organizacional e, sozinha, não demonstra o atendimento aos critérios da IAM-001.
