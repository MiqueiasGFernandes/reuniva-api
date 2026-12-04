# Plano de implementação — Cadastrar a organização

**Funcionalidade** ORG-001 · **Diretório Spec Kit** `001-register-organization` · **Data** 2026-12-04

**Especificação** [spec.md](spec.md)

## Summary

A pessoa representante autenticada envia os dados da igreja e declara que está autorizada a representá-la. O módulo `organizations` atribui uma identificação e mantém a solicitação pendente por até 30 dias. A designação autorizada pela ORG-002 conclui o cadastro. O reenvio é isolado por conta, e o vencimento deixa apenas o marcador necessário para reconhecer repetições.

## Technical Context

| Área | Decisão |
|---|---|
| Linguagem e runtime | TypeScript e Node.js 26.14.0, LTS Lithium verificada em 2026-12-04. |
| Framework | NestJS 12.6.3 e injeção de dependência na composição do módulo. |
| Persistência | PostgreSQL 19.0 no ambiente de validação, adapter `pg` e migrations SQL versionadas. |
| API | REST com versionamento por URI em `/api/v1` e contrato OpenAPI 3.1. |
| Testes | E2E com `@nestjs/testing`, Jest e Faker com semente fixa, contra PostgreSQL isolado em Docker Compose. |
| Escopo | Entrada e retomada da igreja, vencimento, sigilo e integração com a primeira designação. Identidade, vínculo, designação e operações do rol seguem seus próprios contratos. |
| Operação | Medir latência, erros e atraso de descarte sem registrar informações cadastrais. A especificação do piloto não fixa uma meta numérica de latência ou de volume. |

## Constitution Check

| Princípio | Aplicação no plano | Revisão pós-design |
|---|---|---|
| Clean Architecture e DDD | Invariantes e estados no domínio, orquestração nos casos de uso e contratos implementados nos adapters. | Atendido pelo [modelo de domínio](data-model.md). |
| TDD e estratégia de testes | Começar com um cenário E2E vermelho pela suíte Nest, implementar a regra, rodar novamente e refatorar. | Atendido pela Constituição 2.0.0 e pela [matriz de aceite](quickstart.md). |
| Segurança, privacidade e isolamento | Resolver a identidade no servidor, restringir solicitação à conta titular e organização a vínculo e permissão. Descartar os dados vencidos e remover marcadores com a conta. | Atendido no desenho, incluindo correção exclusiva pelo titular e descarte no encerramento da conta. A validação integrada depende dos contratos transacionais de IAM e da ORG-002. |
| Integridade e API | Restrições de estado e unicidade por conta, transições serializadas e contrato REST versionado. | Atendido no [modelo de persistência](persistence-model.md) e no [OpenAPI](contracts/openapi.yaml). |

## Project Structure

~~~text
specs/001-register-organization/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── persistence-model.md
├── database-model.sql
├── contracts/
│   └── openapi.yaml
└── quickstart.md

src/
└── module/
    └── organizations/
        ├── organizations.module.ts
        ├── application/
        ├── presentation/
        ├── domain/
        └── infrastructure/

database/migrations/
test/
compose.test.yml
~~~

`@organizations/*` aponta para `src/module/organizations/*`. Adotar o mesmo padrão de alias `@<module>/*` para cada módulo criado. O Nest CLI resolve o alias no build e o Jest usa `moduleNameMapper` com o mesmo mapeamento. Validar build, inicialização compilada e execução E2E com o alias. A pasta `infrastructure` usa a grafia inglesa.

## Design

A correção pelo titular usa `PUT /api/v1/organization-registrations/{organizationId}` enquanto o pedido estiver pendente e no prazo. O reenvio do POST compara o conteúdo original, devolve o estado atual e preserva a correção. O encerramento da conta, coordenado por IAM, remove seus pedidos pendentes e marcadores vencidos, preservando cadastros concluídos.

- **Domínio.** O agregado controla os estados do cadastro, o prazo e a transição por designação. O caso de uso determina o escopo a partir da identidade autenticada. O módulo Nest faz a composição dos adapters de HTTP, relógio e persistência.
- **API.** `POST /api/v1/organization-registrations` recebe a declaração e devolve a referência pendente. `GET /api/v1/organization-registrations/{organizationId}` permite consultar e retomar o cadastro em sua etapa. A ORG-002 coordena a conclusão por uma interface interna após verificar a autorização de designação.
- **Persistência.** O PostgreSQL arbitra reenvios concorrentes por conta e chave. Correção, conclusão, vencimento e exclusão serializam alterações na mesma linha. Envio, correção e conclusão verificam a conta ativa sob bloqueio antes de bloquear o pedido. O relógio é consultado após obter os bloqueios aplicáveis. O script de modelagem é executável em uma base vazia. As migrations da implementação serão extraídas do modelo aprovado.
- **Validação.** O Jest executa o Nest com HTTP real por porta efêmera e banco isolado. Faker cria dados sintéticos. Uma substituição na fronteira de IAM e ORG-002 permite observar a ORG-001 em isolamento, e a jornada integrada usa os adapters reais quando as dependências existirem.
