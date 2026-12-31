# Plano técnico — Busca de membros

[Issue #7](https://github.com/MiqueiasGFernandes/reuniva-api/issues/7) · [Especificação](spec.md)

- Usar `QUERY /api/v1/organizations/{organizationId}/members/search` com corpo
  JSON `{ name, page?, pageSize? }`. O nome digitado fica no corpo e, portanto,
  fora da URL reproduzida em `instance` nas respostas de erro e fora de logs
  que registram apenas a URL. O método não altera os dados.
- Responder com `Cache-Control: no-store` para instruir navegadores e caches
  intermediários a não armazenar o resultado com dados de contato.
- Retornar `{ items, total }`. Cada item contém `id`, `name`, `email` e `phone`.
  A primeira página é a padrão. O tamanho padrão é 25 e pode ser ajustado
  para qualquer inteiro de 1 a 100. A ordenação usa nome e identificador.
- Aceitar números de página inteiros de 1 a 10.000 para limitar o deslocamento
  solicitado ao banco. Valores inválidos ou acima dos limites retornam HTTP 400
  e identificam `page` ou `pageSize`. Página válida além dos resultados retorna
  lista vazia com o total original. Os limites ficam em constantes de domínio.
- Buscar trecho literal do nome sem diferenciar maiúsculas de minúsculas.
  Aplicar o escopo da igreja antes da paginação e da contagem na mesma consulta.
- Reusar a autorização transacional do rol, exigindo manutenção para acesso
  aos dados das fichas. Preservar as respostas 401 e 404 do autorizador.
- Cobrir o contrato pelo endpoint com PostgreSQL e dados sintéticos. O aceite
  de toque, teclado e foco precisa ser demonstrado na interface web. Verificar
  também se o caminho navegador–proxy aceita `QUERY` antes de liberar a integração.
