# Especificação — Cadastro manual de ficha de membro

**Branch** `feature/6-mem-001-cadastrar-ficha`
**Status** Especificado para ensaio sintético
**Origem** [Issue #6 · MEM-001](https://github.com/MiqueiasGFernandes/reuniva-api/issues/6)

## Cenários de uso e aceite

### Cadastrar a primeira ficha

A secretaria precisa começar o cadastro mesmo quando a igreja ainda tem o rol vazio.

1. Com o rol vazio e permissão de manutenção na igreja A, a secretaria envia os campos necessários com dados sintéticos válidos. O sistema grava uma ficha em A e a confirmação permite identificar o registro cadastrado.
2. Quando um campo obrigatório está ausente ou inválido, o sistema identifica o campo a corrigir. A secretaria pode corrigir e enviar novamente. O envio inválido deixa zero fichas gravadas.

### Cadastrar duas pessoas homônimas

1. Ao cadastrar duas pessoas distintas com o mesmo nome na igreja A, a secretaria recebe duas confirmações que identificam fichas diferentes. Ambas as fichas permanecem registradas.

### Restringir cadastro à igreja e à permissão vigentes

1. Uma pessoa com acesso apenas de consulta em A, com acesso revogado em A ou com permissão de manutenção apenas em B tem a criação recusada em A. A tentativa deixa zero fichas adicionais.
2. O cadastro bem-sucedido deixa inalteradas as contas, as permissões e a composição atual do rol.

## Requisitos

- **FR-001 (aceite 1)** — Permitir cadastro manual por secretaria com permissão de manutenção vigente e identificar a ficha criada na confirmação.
- **FR-002 (aceite 1)** — Identificar cada campo inválido e permitir corrigir o envio sem persistir ficha incompleta.
- **FR-003 (aceite 2)** — Manter uma identidade própria por ficha e preservar ambas as fichas quando os nomes coincidirem.
- **FR-004 (aceite 3)** — Verificar a permissão de manutenção na igreja da ficha a cada criação.
- **FR-005 (aceite 3)** — Manter a ficha independente da conta de acesso e da decisão eclesiástica de ingresso.
- **FR-006** — Registrar organização, responsável, ação e momento na auditoria, omitindo o conteúdo pessoal da ficha, conforme o PRD.

### Entidades

- **Ficha de membro** — Registro individual identificado dentro de uma igreja. Pessoas homônimas podem ter fichas distintas.
- **Igreja** — Limite de acesso e de persistência das fichas.

## Resultados verificáveis

- Uma solicitação sintética válida em uma igreja vazia produz uma ficha identificável na confirmação. Uma solicitação inválida identifica o campo e produz zero fichas.
- Dois cadastros sintéticos válidos com o mesmo nome produzem duas fichas distintas.
- As três tentativas sem permissão do cenário de acesso produzem zero fichas. Um cadastro autorizado deixa inalteradas as contas, as permissões e a relação atual.

## Escopo e dependências

- Reutiliza o vínculo ativo e a permissão de manutenção da [Issue #3](https://github.com/MiqueiasGFernandes/reuniva-api/issues/3), com a revogação da [Issue #5](https://github.com/MiqueiasGFernandes/reuniva-api/issues/5).
- A confirmação identifica a ficha criada. A busca por nome e a consulta da ficha selecionada pertencem às Issues [#7](https://github.com/MiqueiasGFernandes/reuniva-api/issues/7) e [#8](https://github.com/MiqueiasGFernandes/reuniva-api/issues/8). A entrada no rol pertence à [Issue #10](https://github.com/MiqueiasGFernandes/reuniva-api/issues/10).
- Decisão confirmada pelo responsável para o ensaio sintético. Nome, e-mail e telefone são obrigatórios.
- Antes de utilizar dados reais, confirmar com a secretaria e a igreja-piloto os campos indispensáveis e as condições de tratamento previstas no [PRD](../../docs/prd-piloto-secretaria.md#dados-e-permissões).

## Validação da ficha

Nome deve conter texto após retirar espaços nas extremidades. E-mail deve ter formato
válido. Telefone aceita de 7 a 15 dígitos, com código internacional opcional e separadores
usuais. Os limites de entrada são 200 caracteres para nome, 254 para e-mail e 40 para
telefone. A ficha tem identidade própria, inclusive quando os dados de contato coincidem.
