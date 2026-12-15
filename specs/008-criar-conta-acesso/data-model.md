# Modelo de dados — IAM-006

## Convite de conta

Identificador, e-mail normalizado, resumo único do segredo, instante de emissão, validade, prazo da reserva de envio, instante de efetivação após aceite, instante de consumo ou invalidação e referência à conta criada quando aplicável. Expiração é calculada pelo relógio do servidor. Consumo e invalidação são mutuamente exclusivos. A confirmação mantém o resultado reconhecível enquanto o convite concluído estiver retido. Excluir o registro sete dias após consumo, expiração ou invalidação, preservando a conta criada.

- **Reservado** — Candidato recém-emitido, com validade de 24 horas desde a emissão. Seu segredo só passa a ser aceito após a efetivação.
- **Efetivado** — Em transação curta, sob a mesma exclusão por e-mail usada na confirmação, validar a identidade e a vigência da reserva, o prazo do candidato e a ausência de conta para o e-mail. Efetivar o candidato e invalidar o convite anterior ainda utilizável na mesma transação. Repetir a efetivação do mesmo candidato preserva o resultado e não substitui um convite posterior.
- **Falha ou abandono** — Rejeição definitiva invalida o candidato. Após uma falha inconclusiva sem recuperação, o fim da reserva permite invalidar o candidato e emitir outro. O convite anterior preserva seu vencimento original. Se o candidato já expirou, o prazo de retenção começa na expiração.
- **Consumo** — A confirmação de um convite efetivado ainda válido cria a conta e consome o convite atomicamente. Se a confirmação anterior concluir durante o reenvio, invalidar o candidato ao processar o aceite e preservar a conta criada. A unicidade da conta permanece a última garantia de integridade.

## Conta

Reutilizar `identity_accounts` com e-mail normalizado, hash da senha e estado ativo após conclusão. O convite não cria registros de vínculo, de permissão ou de cadastro.
