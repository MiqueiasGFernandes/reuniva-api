# Validação — ORG-002

Após implementação, com Node.js 26.14.0 e Docker Compose, executar na raiz:

```sh
npm ci
npm run build
docker compose -f docker-compose.yml up -d --wait
npm run test:e2e
npm run test:integration
npm run test:unit
docker compose -f docker-compose.yml down
```

Usar dados sintéticos, relógio controlado e PostgreSQL isolado. Começar com E2E falhando pelo comportamento esperado. Validar o [contrato](contracts/designation.md) e o [modelo](data-model.md).

| Cenário | Resultado esperado |
|---|---|
| Titular confirma pedido válido | Uma designação, cadastro concluído, vínculo e auditoria. Antes da confirmação não há autoridade. |
| Repetição ou resposta perdida | Mesmo resultado e uma única designação, sem duplicar vínculo ou auditoria. |
| Contas distintas e acesso entre igrejas | Apenas titular pode confirmar. Contas indevidas recebem resposta indistinguível de pedido inexistente. |
| Concorrência, expiração e exclusão | Uma única designação válida ou nenhuma. Vencimento no limite e exclusão impedem conclusão tardia. Falha após gravação reverte os efeitos. |
| Revogação posterior | Histórico continua e nova primeira designação não é criada. |
| Auditoria e permissões | Identificar igreja, autorizador, destinatário, ação e instante. Conferir que poderes estão limitados à igreja e não incluem leitura ou edição de fichas. |
| Ensaio integrado | Com IAM, concessões e rol reais disponíveis, administrador concede acesso à secretaria, que cadastra ficha fictícia na própria conta. |

Os providers padrão de identidade e designação estão indisponíveis. Substitutos de fronteira permitem testes isolados, mas a jornada integrada só está validada quando os componentes reais estiverem disponíveis e forem exercitados.
