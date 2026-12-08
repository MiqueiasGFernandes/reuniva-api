# Reuniva API

O Reuniva é um SaaS multi-tenant de gestão eclesiástica. Seu objetivo é reduzir o trabalho administrativo das igrejas, com isolamento de dados entre organizações. O piloto de produto está voltado à rotina da secretaria e ao rol de membros; veja o [PRD](docs/prd-piloto-secretaria.md).

A API atualmente implementa a solicitação de cadastro da organização, sua consulta, correção, expiração e conclusão mediante designação autorizada. A integração real de identidade e a designação do primeiro administrador ainda não estão disponíveis: os provedores padrão recusam essas operações. O rol de membros descrito no piloto ainda não está integrado a essa jornada.

## Arquitetura

O módulo de organizações segue a separação entre apresentação HTTP, casos de uso, domínio e infraestrutura. As integrações externas são representadas por portas.

```mermaid
classDiagram
    class Cliente
    class Controller {
        API HTTP v1
    }
    class CasosDeUso {
        Solicitar, consultar, corrigir e concluir cadastro
    }
    class Dominio {
        Regras e ciclo de vida do cadastro
    }
    class Portas {
        Persistência, identidade e designação
    }
    class Infraestrutura {
        Adaptador PostgreSQL
    }
    class PostgreSQL

    Cliente --> Controller
    Controller --> CasosDeUso
    CasosDeUso --> Dominio
    CasosDeUso --> Portas
    Infraestrutura ..|> Portas
    Infraestrutura --> PostgreSQL
```

## Execução local

Requisitos: Node.js **26.14.0** (veja [.nvmrc](.nvmrc)), npm e PostgreSQL para persistência. Docker com Compose é necessário para os testes que usam banco de dados.

```sh
npm ci
npm run build
node dist/main.js
```

Por padrão, a API escuta na porta `3000`; `PORT` altera a porta. As rotas usam o prefixo `/api/v1`. Para configurar persistência, informe `DATABASE_URL` para um PostgreSQL preparado com a [migration](database/migrations/001_create_organization_registrations.sql). Configure também pelo menos uma variável `REGISTRATION_HMAC_KEY_V1` com uma chave secreta de 32 bytes codificada em 64 caracteres hexadecimais. A chave deve permanecer estável entre reinicializações; não a adicione ao repositório. Para rotação, a maior versão configurada assina novos pedidos e as versões antigas precisam permanecer disponíveis enquanto forem referenciadas.

Para preparar uma base local vazia, com `DATABASE_URL` já configurada e `psql` instalado:

```sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/migrations/001_create_organization_registrations.sql
```

Sem `DATABASE_URL`, a aplicação inicia sem persistência. Mesmo com o banco configurado, o fluxo autenticado exige implementações reais das portas de identidade e designação; os testes usam substitutos controlados.

`LOG_LEVEL` aceita `fatal`, `error`, `warn`, `log`, `debug` ou `verbose` e usa `log` por padrão. Cada resposta recebe `X-Request-Id` para correlação.

## Container de produção

```sh
docker build -t reuniva-api:prod .
docker run --rm -p 127.0.0.1:3000:3000 --env-file /caminho/para/env-de-producao reuniva-api:prod
```

Forneça `DATABASE_URL` e as chaves HMAC no ambiente do container. Aplique a
migration indicada acima no PostgreSQL antes de iniciar a API. Se usar um
`PORT` diferente de `3000`, ajuste também a porta interna no mapeamento.

## Testes

```sh
npm run test:unit
docker compose -f docker-compose.yml up -d --wait
npm run test:integration
npm run test:e2e
docker compose -f docker-compose.yml down
```

O Compose fornece um PostgreSQL descartável para os testes. Consulte o [guia de desenvolvimento](docs/desenvolvimento.md) e a [validação da funcionalidade](specs/001-register-organization/quickstart.md) para mais detalhes.

## Licença

Código proprietário. Consulte [LICENSE](LICENSE).
