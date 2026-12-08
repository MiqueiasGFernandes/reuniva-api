# Validação — IAM-001

Execute na raiz do repositório com a versão Node declarada em `.nvmrc` e Docker Compose:

```sh
docker compose -f compose.test.yml up -d --wait
npm run build
npm run test:unit
npm run test:e2e
docker compose -f compose.test.yml down
```

A suíte IAM-001 em `tests/e2e/identity/session.e2e-spec.ts` usa uma conta sintética sem vínculo organizacional e percorre o login por HTTP. Ela cobre token e persistência da sessão, validade de 24 horas, corpo inválido, credenciais ausentes/incorretas e conta encerrada. A recusa de credenciais é comparada sem consultar vínculo ou rol.

Não use o resultado desta suíte como evidência de autorização por igreja. A consulta de recurso com vínculo e permissão faz parte das issues de organização, permissão e rol listadas em [spec.md](spec.md), e será validada em um ensaio integrado após a implementação delas. Esse ensaio não bloqueia o aceite isolado do endpoint de login.
