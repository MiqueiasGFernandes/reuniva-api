# Conferir a prévia de uma importação do rol

[Issue #13](https://github.com/MiqueiasGFernandes/reuniva-api/issues/13)

## Resultado

A secretaria pode conferir as linhas e o total de uma planilha antes de alterar o rol.

## Cenários de aceite

1. Ao enviar uma planilha sintética com um cabeçalho e dez linhas de membros, a secretaria recebe uma prévia com dez linhas. Reabrir a prévia apresenta a mesma contagem.
2. Enviar e consultar a prévia preserva as fichas existentes, a composição do rol e o histórico de movimentações.
3. O acesso exige permissão de manutenção na igreja que iniciou a importação. Um identificador pertencente a outra igreja recebe a mesma resposta de um identificador inexistente.
4. Depois da expiração, a prévia fica indisponível e suas linhas são removidas.

## Escopo do ensaio

A proposta para dados sintéticos é usar Excel (.xlsx), com nome, e-mail e telefone. O arquivo original é descartado após a leitura, e a prévia expira após 24 horas. O modelo e os prazos aplicáveis a dados reais precisam ser confirmados com a igreja.

A Issue #14 tratará a validação de campos por linha. A Issue #18 tratará a confirmação que grava no rol.
