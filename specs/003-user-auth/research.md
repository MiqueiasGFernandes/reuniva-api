# Pesquisa — IAM-001

## Identidade e sessão

O provider atual de identidade aceita um bearer token aleatório e resolve a conta ativa pela tabela de sessões. O token tem 32 bytes aleatórios em Base64URL. O banco guarda seu resumo SHA-256, nunca o token em texto puro. A validade é de 24 horas desde a emissão.

O login procura e-mail normalizado, verifica o hash da senha e responde uniformemente para conta ausente, inativa e senha incorreta. O token identifica a conta; ele não substitui consultas de vínculo e permissão feitas pelos módulos organizacionais.

## Hash de senha

O projeto não usa dependência de hash dedicada. O adaptador usa `node:crypto` scrypt assíncrono, com salt aleatório e parâmetros serializados junto ao hash para permitir verificação. O perfil configurado segue os parâmetros pesquisados na [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html). A latência e memória ainda precisam de calibração no ambiente de produção antes da liberação.

## Fronteiras do projeto

IAM-001 cobre o endpoint de sessão com contas preexistentes e fixtures sintéticas. Criação de identidade, recuperação, logout, vínculo, autorização e consulta do rol têm issues independentes listadas em [spec.md](spec.md). Os testes de IAM-001 não substituem nem aguardam a implementação dessas funcionalidades.
