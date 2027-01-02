# Plano

Criar e consultar a prévia em /api/v1/organizations/{organizationId}/member-imports. POST recebe um arquivo multipart, retorna 201 com Location e a prévia. GET retorna a prévia até a expiração. Ambas as operações exigem manutenção do rol na igreja.

Aceitar uma aba Excel com cabeçalhos Nome, E-mail e Telefone nessa ordem. Preencher Telefone como texto para preservar zeros à esquerda. Limitar tamanho do arquivo e conteúdo descompactado, colunas e quantidade de linhas. Preservar números das linhas, ignorando linhas totalmente vazias. Campos vazios de uma linha preenchida ficam disponíveis para a validação da Issue #14.

A migration 018 guarda somente as linhas selecionadas, com chave por igreja e ID. A leitura exclui prévias vencidas e um processo periódico elimina os dados vencidos. Os logs registram o evento sem conteúdo da planilha. O ensaio usa dados sintéticos.
