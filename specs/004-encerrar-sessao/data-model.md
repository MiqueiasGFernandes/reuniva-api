# Modelo de dados

## Sessão de identidade

A tabela existente `identity_sessions` associa uma conta a uma hash da credencial, ao instante de criação, à expiração e ao instante opcional `revoked_at`. A credencial em texto é apresentada pelo cliente e não é persistida.

- **Ativa:** não revogada, prazo ainda válido e conta ativa.
- **Revogada:** `revoked_at` preenchido. Não volta a ser ativa após novo login.
- **Expirada:** prazo esgotado. A verificação existente a recusa.

A revogação atualiza atomicamente apenas a sessão identificada pela hash. Reenvios preservam o instante de revogação. A confirmação ocorre depois do commit. Nenhuma migration é prevista enquanto o esquema existente atender a esses requisitos.
