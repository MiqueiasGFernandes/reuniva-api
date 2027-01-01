# Registrar a saída de um membro do rol

[Issue #11](https://github.com/MiqueiasGFernandes/reuniva-api/issues/11)

A igreja decide a saída fora do Reuniva. A saída vale imediatamente após a secretaria autorizada registrá-la.

- Encerrar a movimentação ativa da ficha selecionada reduz em um o total de registros ativos e preserva fichas homônimas.
- Verificar a permissão de manutenção na igreja a cada operação e preservar o sigilo de outras igrejas.
- Conservar os dados da entrada e registrar autor e momento da saída no mesmo histórico.
- Repetir a operação para ficha já fora do rol mantém o histórico. Uma entrada posterior inicia nova movimentação.
- A consulta HTTP da relação atual pertence à Issue #12.
