# Especificação — Buscar membros por nome e distinguir homônimos

**Branch** `feature/7-mem-002-buscar-membros`

**Status** Campos aprovados para o ensaio sintético

**Origem** [Issue #7 · MEM-002](https://github.com/MiqueiasGFernandes/reuniva-api/issues/7)

## Clarificações

### Sessão 2026-12-31

- Quais campos a secretaria pode ver nos resultados? → Nome, e-mail e telefone para a secretaria com permissão de manutenção ativa na igreja.

## Cenários de uso e aceite

### Selecionar uma ficha entre homônimos

A secretaria busca pelo nome antes de abrir ou alterar uma ficha.

1. Com duas fichas sintéticas de mesmo nome na igreja A, a secretaria autorizada busca esse nome e recebe dois resultados selecionáveis, com a identificação de cada ficha e os dados autorizados para diferenciá-las.
2. Quando os contatos permitem identificar a pessoa procurada, a secretaria consegue selecionar a ficha correspondente. Se os contatos também coincidirem, a busca mantém as duas fichas e suas referências distintas.

### Preservar o sigilo entre igrejas

1. Com duas fichas de mesmo nome em A e uma em B, a busca em A retorna somente as duas fichas de A. A adição ou exclusão da ficha em B não muda a contagem nem a mensagem da busca em A.
2. Se o único nome correspondente estiver em B, a pessoa autorizada em A vê o mesmo estado vazio de uma busca sem correspondência em nenhuma igreja.
3. O servidor exige vínculo ativo e permissão para a busca na igreja solicitada. O perfil que pode apenas consultar o rol não tem acesso à busca de fichas. A resposta a quem não tem acesso preserva o sigilo sobre os registros.

### Buscar e selecionar em diferentes dispositivos

1. Em um celular e em um computador, a secretaria pode informar o nome, acionar a busca e selecionar uma ficha.
2. Com teclado, a secretaria alcança o campo de busca e os resultados, identifica o foco e consegue selecionar a ficha desejada. A integração com a interface deve demonstrar esse critério.

## Requisitos

- **FR-001 (aceite 1)** — Buscar fichas pelo nome na igreja autorizada. Preservar cada ficha homônima como um resultado independente e selecionável.
- **FR-002 (aceite 1)** — Exibir nome, e-mail e telefone, com a referência necessária para selecionar a ficha, somente à secretaria com permissão de manutenção vigente na igreja.
- **FR-003 (aceite 2)** — Calcular resultados, contagens e estado vazio no escopo da igreja solicitada.
- **FR-004 (aceite 3)** — Permitir a busca e a seleção por toque e teclado no celular e no computador, com foco identificável nos controles.
- **FR-005** — Permitir escolher de 1 a 100 fichas por página, com 25 por padrão. Aceitar páginas de 1 a 10.000. Informar o campo a corrigir quando o valor for inválido e preservar o total quando a página válida já não contiver resultados.

### Entidades

- **Ficha de membro** — Registro da igreja com identificação própria, mesmo quando o nome coincide com o de outra pessoa.
- **Resultado de busca** — Referência selecionável à ficha com nome e dados autorizados para diferenciação.

## Resultados verificáveis

- Duas fichas sintéticas homônimas da mesma igreja aparecem como dois resultados distintos no ensaio de busca.
- Acrescentar uma terceira ficha homônima em outra igreja altera em zero a contagem e preserva a mensagem na igreja consultada.
- A secretaria conclui a busca e a seleção nos dois tamanhos de tela e usando somente teclado no cenário de aceitação da interface.

## Escopo e dependências

- Usa as fichas cadastradas pela [Issue #6](https://github.com/MiqueiasGFernandes/reuniva-api/issues/6), integrada pelo [PR #34](https://github.com/MiqueiasGFernandes/reuniva-api/pull/34).
- A seleção identifica a ficha. A consulta da ficha e sua edição pertencem às Issues [#8](https://github.com/MiqueiasGFernandes/reuniva-api/issues/8) e [#9](https://github.com/MiqueiasGFernandes/reuniva-api/issues/9).
- Antes de usar dados reais, verificar com a igreja-piloto se a secretaria precisa dos dois contatos na lista para distinguir as fichas, quem precisa desse acesso e qual hipótese legal se aplica ao tratamento do rol, conforme o [PRD](../../docs/prd-piloto-secretaria.md#dados-e-permissões).
