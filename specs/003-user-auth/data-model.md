# Modelo de dados — IAM-001

## Conta de acesso

Representa a identidade autenticável. Mantém identificador estável, e-mail normalizado, hash de senha, estado ativo ou encerrado e datas de criação e atualização. O e-mail tem unicidade sem distinção entre maiúsculas e minúsculas. Credenciais em texto puro nunca são persistidas.

## Sessão autenticada

Cada sessão referencia uma conta e guarda somente o resumo criptográfico do token, os instantes de emissão e expiração e a revogação opcional. A sessão expira 24 horas após a entrada. O token reconhece a conta e não representa vínculo nem permissão organizacional.

## Fora do escopo

Vínculos e permissões são administrados por ORG-003 (#23), IAM-003 (#3), IAM-004 (#4) e IAM-005 (#5). Recuperação de conta pertence a IAM-007 (#24), e logout a IAM-002 (#2). Este modelo não redefine esses dados.
