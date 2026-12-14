# Contrato de encerramento de sessão

`DELETE /identity/sessions/current`

- Entrada: `Authorization: Bearer <accessToken>`, no formato já emitido pelo login. Sem corpo.
- Sucesso: `204 No Content` após a operação persistida. O mesmo resultado se aplica a credenciais sintaticamente válidas já revogadas ou desconhecidas, permitindo repetição sem revelar a existência da sessão.
- Cabeçalho ausente ou malformado: `401 Unauthorized`, no formato de erro padronizado da aplicação.
- Falha de persistência: resposta de erro sem confirmação de saída, sem expor detalhes internos. O cliente informa a falha e permite repetir.
- Após o sucesso, a mesma credencial é recusada em operações protegidas, inclusive depois de novo login. A nova sessão é independente.

Após a confirmação, toda tentativa de autenticação com a credencial encerrada é recusada, inclusive para solicitações iniciadas anteriormente. Operações cuja autenticação foi concluída antes da confirmação podem terminar.
