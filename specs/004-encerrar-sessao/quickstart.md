# Validação

Na raiz do repositório, use a versão de Node em `.nvmrc`, dependências instaladas por `npm ci` e Docker Compose. Após implementar a funcionalidade, execute:

```sh
docker compose -f docker-compose.yml up -d --wait
npm run build
npm run test:unit
npm run test:integration
npm run test:e2e
docker compose -f docker-compose.yml down
```

Com dados sintéticos, a suíte E2E deve autenticar, acessar uma operação protegida existente, encerrar a sessão e verificar que a mesma credencial é recusada imediatamente e após novo login. Verificar também uma segunda sessão independente, repetição do encerramento, cabeçalhos inválidos e falha de persistência sem confirmação de sucesso. A integração com PostgreSQL deve verificar persistência e concorrência da revogação.

A validação real de ficha, relação, abas compartilhadas e mensagem de erro depende dos clientes e recursos correspondentes. Consulte [contrato](contracts/session-logout.md) e [modelo](data-model.md).
