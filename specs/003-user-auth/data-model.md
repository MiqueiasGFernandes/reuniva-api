# Modelo de dados — IAM-001

## Conta de acesso

Representa a identidade autenticável da pessoa. Campos conceituais: identificador estável, e-mail normalizado, hash de senha, estado ativo ou encerrado, e datas de criação e atualização. O e-mail identifica a conta e possui unicidade sem distinção de maiúsculas/minúsculas. Credenciais em texto puro nunca são persistidas.

## Sessão autenticada

Cada sessão referencia uma conta e registra um identificador derivado do segredo, a emissão, a expiração e a revogação opcional. A sessão é válida enquanto a conta estiver ativa, a sessão estiver aberta e o instante atual for anterior à emissão mais 24 horas. Logout revoga imediatamente apenas a sessão apresentada. Não contém concessão global a uma organização. O contrato de token existente na ORG-001 deve ser mantido se compatível.

## Vínculo organizacional

Relação entre conta e organização, com estado ativo ou revogado e permissões para ações. É administrado pelos módulos de organização e permissões. Uma ficha do rol não é vínculo de acesso. Cada operação valida o estado atual do vínculo e a permissão no escopo da organização solicitada.

## Recuperação de conta

Solicitação temporária associada à conta e destinada a permitir redefinição de senha. Seu segredo deve ser de uso único, expirar e não aparecer em logs. Persistir a referência da conta, o resumo do segredo e os instantes de emissão, expiração e consumo ou invalidação. Cada emissão invalida os links anteriores da mesma conta e destina o novo link ao e-mail dessa conta. Recusar uso a partir de 30 minutos da emissão.

## Relações e ciclo de vida

Uma conta pode possuir vínculos com várias organizações. Encerrar a conta invalida autenticação e coordena a limpeza de dados pendentes como previsto pela ORG-001. Revogar um vínculo bloqueia operações protegidas subsequentes nessa organização sem invalidar necessariamente a identidade em outras organizações. Serializar por conta a emissão de links, a conclusão da recuperação e a emissão de sessões. Revalidar a credencial sob o mesmo controle de concorrência para impedir que um login iniciado com a senha antiga emita sessão depois da troca. Em uma transação, consumir o link válido, atualizar o hash e revogar todas as sessões da conta. A recuperação restaura a capacidade de autenticar-se e não cria ou reativa vínculo.
