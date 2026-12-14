# Plano de implementação — Base de vínculos para T005

Especificação [aprovada](spec.md). Recorte confirmado pelo responsável para desbloquear a T005. Desenho técnico aprovado pelo responsável em 2026-12-11 para a migration de vínculos e seus testes.

## Summary

Entregar uma migration versionada com a tabela real de vínculos organizacionais e testes de integração de suas restrições. A T005 poderá referenciar o identificador desse vínculo ao persistir permissões e auditoria.

## Technical Context

Reutilizar PostgreSQL, migrations SQL e Jest com pg existentes. A próxima migration disponível é 003_create_organization_memberships.sql, sujeita à conferência da sequência antes da implementação. Validar no banco descartável do Compose.

## Constitution Check

- Integridade referencial entre vínculo, conta e organização.
- No máximo um vínculo ativo por organização e conta.
- Histórico distinguível quando a mesma conta retorna à igreja.
- Testes de integração escritos antes da migration, com falha esperada e posterior aprovação.
- Nenhuma alteração de permissões ou concessão automática de autoridade por migração de dados existentes.
- Revisão do desenho aprovada quanto ao recorte. A jornada integrada permanece dependente dos demais marcos.

## Project Structure

- database/migrations/003_create_organization_memberships.sql contém o esquema.
- tests/integration/organization-memberships.integration-spec.ts valida restrições com dados sintéticos e migrations reais.
- specs/006-gestao-vinculos/ contém modelo, contrato de persistência e roteiro de validação.

## Execução

1. Conferir o harness PostgreSQL existente e escrever testes das restrições.
2. Criar a migration e executar os testes novamente.
3. Executar build e as suítes existentes aplicáveis.
4. Registrar o resultado e atualizar a dependência de T005 na especificação 005. A T005 continua pendente até a entrega de sua própria migration de permissões e auditoria.

## Critério de entrega

A migration aplica sobre as migrations publicadas, preserva registros anteriores, permite novo episódio após encerramento e impede vínculo ativo duplicado e referências inválidas. O contrato fica disponível para a T005.
