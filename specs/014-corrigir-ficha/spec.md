# Corrigir os dados da ficha selecionada

[Issue #9 · MEM-004](https://github.com/MiqueiasGFernandes/reuniva-api/issues/9)

- A secretaria com permissão de manutenção pode corrigir nome, e-mail e telefone da ficha selecionada. A consulta posterior mostra o dado atualizado e preserva as outras fichas homônimas.
- Valores inválidos identificam o campo a corrigir. A tentativa preserva os dados existentes.
- O servidor recusa alterações de quem possui apenas permissão de consulta e alterações em fichas de outra igreja.
- A auditoria registra a ação, a ficha, a igreja, a conta responsável e o momento. Ela omite os dados de contato e o nome.
- A correção deve funcionar no celular e no computador, inclusive por teclado. O aceite depende da integração web.
