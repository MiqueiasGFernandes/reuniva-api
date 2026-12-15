# PRD do Reuniva · Rol de membros para a secretaria

**Proposta para revisão · 4 de dezembro de 2026**

## Objetivo do piloto

Permitir que a secretaria de uma igreja local brasileira responda ao próximo pedido de uma relação atualizada de membros usando o Reuniva. A secretaria deve conseguir trazer o rol que já mantém, conferir os cadastros, registrar uma mudança e disponibilizar a relação correta à liderança autorizada. O piloto terá valor se a igreja repetir essa rotina por conta própria e puder deixar de manter uma segunda lista.

**Hipótese de público.** A primeira igreja usa planilha como fonte principal, recebe alterações entre uma consulta e outra e tem autonomia para mudar de ferramenta. O objetivo de negócio é descobrir se a economia de trabalho justifica a adoção e a contratação. Frequência dos pedidos, tempo gasto e disposição para pagar ainda precisam ser medidos. [Pesquisa de priorização do Reuniva](pesquisa-primeiras-funcionalidades.md)

## O que a pesquisa sustenta

| Evidência | Consequência para o produto |
|---|---|
| Em um estudo da UFLA, um integrante de uma igreja mineira relata ter transcrito cadastros em papel para planilhas. A liderança também levantou necessidades de células e finanças. [UFLA, seção 3.1](https://sip.prg.ufla.br/arquivos/php/bibliotecas/repositorio/download_documento/baixar_por_anosemestre_matricula.php?arquivo=20261_201820366#page=26) | Começar com a lista existente reduz a redigitação inicial. Cronometrar separadamente a migração e o trabalho de manter o cadastro. |
| Em entrevista à UFPI em 2016, a secretaria de uma Assembleia de Deus no Piauí destacou o controle de membros e congregados e a emissão de relatórios. Naquela igreja, um dos documentos esperados era a carteira de membro. [UFPI, entrevista no apêndice A](https://ufpi.br/arquivos_download/arquivos/PICOS/Not%C3%ADcias/PICOS_2022/Biblioteca/2016/Sistemas_da_Informa%C3%A7%C3%A3o_2016/GEDILSON_PEREIRA_DOS_SANTOS.pdf#page=58) | Pedir um modelo em branco da última entrega. Uma lista consultável só resolve o problema se o destinatário puder usá-la no trabalho real. |
| A União Central Brasileira orienta o secretário local a atualizar semestralmente os dados dos membros no ACMS, com verificação distrital. [Orientação da secretaria da UCB](https://ucb.adventistas.org/manter-atualizado-o-cadastro-completo-dos-membros-e-da-igreja-no-acms/) | Verificar quem escolhe o sistema oficial. Onde o registro denominacional é obrigatório, adotar o Reuniva pode criar dupla digitação. |
| A inChurch documenta cadastro, busca por nome, exportação e importação por planilha com retorno sobre erros. [Gestão de membros](https://portal.inchurch.com.br/pt-br/cadastro-de-membros-manual) · [Importação](https://portal.inchurch.com.br/pt-br/importa%C3%A7%C3%A3o-de-usu%C3%A1rios-para-gest%C3%A3o-de-pessoas) | Essas funções já existem no mercado. O resultado a comparar é quanto trabalho a secretaria tem para chegar a uma relação confiável, inclusive corrigindo pendências. |
| Na Igreja de Deus no Brasil, o secretário-tesoureiro responde tanto pelo rol atualizado quanto pelo relatório financeiro mensal. [Diretrizes da Igreja de Deus, deveres do secretário-tesoureiro](https://igrejadeus.com.br/wp-content/uploads/2025/08/EDGID-Igreja-de-Deus.pdf#page=43) | Perguntar o que motivaria a contratação. Se for fechar o mês, avaliar tesouraria como primeiro piloto antes de ampliar a secretaria. |

Essas fontes descrevem casos locais, orientações de denominações e ofertas comerciais. Elas fundamentam a escolha do que testar. A demanda das igrejas do Reuniva e a vantagem sobre a planilha continuam em aberto.

## Usuários e entrega

- **Secretaria.** Mantém o rol e responde pela correção da relação. Precisa distinguir pessoas de mesmo nome e saber o que aconteceu com cada linha trazida da planilha.
- **Liderança autorizada.** Solicita a relação e verifica se ela atende à finalidade combinada. A proposta inicial é consulta restrita no Reuniva. Um modelo em branco da última entrega ajudará a decidir se a liderança precisa de uma via impressa ou de outro formato.
- **Administração da igreja.** Define quem pode manter e quem pode consultar o rol. O piloto deve identificar também quem tem autonomia e orçamento para contratar, pois essa pessoa pode ser diferente de quem usa o cadastro.

### Requisitos e critérios de aceite

| Entrega do piloto | Critério observável de aceite |
|---|---|
| Dar acesso à igreja correta | A pessoa autorizada da secretaria consegue manter o rol da sua igreja. Uma pessoa com permissão apenas de consulta consegue ler a relação e tem a edição recusada. Ao buscar, listar ou tentar abrir diretamente um registro de outra igreja, o usuário não recebe dados, contagens nem indicação de que o registro existe. As mesmas restrições valem para a migração e seus arquivos. |
| Trazer o rol existente com conferência assistida | Antes de gravar, a secretaria vê o total de linhas e quais exigem revisão por erro ou possível duplicidade na planilha ou no rol. Pode corrigir as pendências ou confirmar apenas as linhas aptas. Em um rol vazio, dez linhas fictícias, das quais sete aptas, devem resultar em sete inclusões e três pendências identificáveis. Repetir a mesma confirmação após uma interrupção preserva esses totais. |
| Incluir, localizar e corrigir um cadastro | Uma secretaria que começa com o rol vazio pode cadastrar o primeiro membro manualmente. Ao buscar um nome compartilhado por duas pessoas, consegue distingui-las pelos campos autorizados e corrigir somente o cadastro escolhido. Um nome coincidente nunca basta para mesclar registros. |
| Manter e apresentar a relação atual | Após a secretaria registrar uma entrada ou saída já decidida pela igreja, a próxima consulta reflete a composição correta do rol. Com dados fictícios, a liderança confere nomes e total com a relação esperada, sem precisar corrigir a saída em planilha. Um cadastro não concede acesso ao sistema nem decide a admissão eclesiástica. |

A jornada de busca, correção e consulta deve funcionar no celular e no computador, com navegação por teclado e mensagens de erro que identifiquem o campo ou a linha a corrigir.

### Dados e permissões

A filiação a organização religiosa é dado pessoal sensível. Antes de usar uma base real, o responsável pelo projeto e a igreja-piloto devem confirmar a finalidade, a hipótese legal aplicável, os campos indispensáveis, quem pode vê-los e os prazos de retenção do rol e da planilha de origem. A proposta inicial é registrar nome, situação no rol e apenas o dado adicional cuja necessidade a secretaria demonstre. A visualização da liderança deve se limitar aos campos necessários à entrega combinada. [LGPD, arts. 5º, II, 6º e 11](https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm)

O servidor deve verificar identidade, vínculo com a igreja e permissão a cada operação. A auditoria das ações administrativas precisa identificar responsável, ação e momento sem copiar o conteúdo pessoal dos cadastros para os logs. Usar dados sintéticos no ensaio e verificar acesso permitido, permissão revogada e tentativa de acesso entre duas igrejas. [Constituição do Reuniva, seções XII a XIV](../.specify/memory/constitution.md)

## Como saber se vale continuar

Proposta de piloto exploratório com **três igrejas**. Em cada uma, reconstruir o pedido mais recente, seu destinatário e a data provável do próximo. Antes da migração, medir o tempo da secretaria para corrigir um cadastro e produzir a relação pelo método atual. Repetir a tarefa no Reuniva com dados fictícios equivalentes, a mesma quantidade de correções e uma relação esperada para conferência.

| Indicador | Como medir | Critério proposto |
|---|---|---|
| **Adoção recorrente** | Das três igrejas participantes, quantas usam o Reuniva no próximo pedido real e entregam a relação aceita pela liderança sem reconstruí-la em planilha? | Pelo menos duas das três. Registrar a data de observação de cada igreja. Enquanto o próximo pedido não ocorrer, o resultado fica pendente. |
| Tempo e exatidão | Comparar os minutos da mesma tarefa nos dois métodos, da solicitação à relação pronta. Conferir nomes e total contra o resultado esperado. | Pelo menos duas das três concluem em menos tempo com a relação correta. Divergências precisam de diagnóstico antes de ampliar o piloto. |
| Custo de adoção e interesse comercial | Registrar separadamente o tempo de migração da secretaria e de quem a assistiu. Perguntar a quem decide que despesa o produto substituiria e se há orçamento para continuar. | Comparar o esforço inicial com a economia observada por ciclo. Registrar a decisão de cada igreja e o motivo. Preço e economia ainda são desconhecidos. |

Recomenda-se ampliar o piloto se pelo menos duas igrejas atenderem aos dois critérios de uso e economia de tempo. Se houver economia no ensaio e a secretaria voltar à planilha, investigar o motivo com quem recebeu a relação. Uma exposição indevida entre igrejas interrompe o piloto com dados reais. Três participantes não permitem estimar taxas de adoção para o mercado brasileiro.

## Decisões de escopo

| Decisão a confirmar | Recomendação e efeito |
|---|---|
| A liderança consegue usar a relação no formato proposto? | Testar primeiro a consulta restrita. Se a reunião exigir papel ou um documento específico, avaliar esse formato e o controle de acesso antes de especificar a entrega. |
| Quem pode figurar no rol e quais dados distinguem homônimos? | Validar com a secretaria a regra local de inclusão e saída, os campos mínimos e quem pode autorizar mudanças. A lista atual deve refletir as decisões da igreja. |
| Que rotina merece investimento depois? | Antecipar autocadastro com revisão se a redigitação de cadastros continuar sendo o maior custo. Avaliar células se os líderes precisarem consolidar presença semanal. Reabrir a prioridade de tesouraria se o fechamento mensal for condição para adoção. Eventos, comunicação em massa e aplicativo próprio ficam para uma avaliação posterior. |

O responsável pelo projeto decide o recorte após revisar a entrega com a igreja-piloto. A especificação funcional no Spec Kit deve registrar as decisões confirmadas e os cenários de aceite correspondentes.
