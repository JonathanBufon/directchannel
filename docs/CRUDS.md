# Os seis CRUDs — DirectChannel

Os seis módulos possuem criação, consulta, atualização e exclusão lógica, distribuídas entre usuário, responsável pelo grupo e administrador conforme suas permissões. Login e recuperação de senha são fluxos adicionais.

| Módulo | Criar | Consultar | Atualizar | Excluir logicamente |
|---|---|---|---|---|
| Usuários | Cadastro T02 | Busca, contato e perfil | Editar perfil T17 | Desativar a própria conta em T17, com senha atual |
| Conversas | Nova conversa T05 | Lista T04 e conversa T06 | Nome personalizado em T04, visível somente para o próprio usuário | Arquivar e encerrar a própria participação |
| Mensagens | Enviar em T06/T13 | Histórico e consulta individual | Editar o próprio texto, preservando a cifragem | Excluir a própria mensagem; histórico mostra um marcador |
| Grupos | Criar T12 | Lista e informações T11/T14 | Nome, membros e responsáveis em T15 | Encerrar o grupo em T15, por um responsável |
| Arquivos | Selecionar arquivos, galeria ou câmera pelo chat | Pré-visualizar imagens, abrir e baixar em T07/T07G | Renomear o próprio arquivo com metadados cifrados | Excluir o próprio anexo em T07/T07G |
| Denúncias | Denunciar em T10 | A04/A05, somente administração | Concluir análise e registrar decisão em A05 | Arquivar em A05 |

## Contratos REST implementados

| Módulo | Criar | Consultar | Atualizar | Excluir |
|---|---|---|---|---|
| Usuários | `POST /api/register` | `GET /api/me`, `/api/users`, `/api/users/{id}` | `PATCH /api/me` | `DELETE /api/me` |
| Conversas | `POST /api/conversations` | `GET /api/conversations`, `/api/conversations/{id}` | `PATCH /api/conversations/{id}` | `DELETE /api/conversations/{id}` |
| Mensagens | `POST /api/conversations/{id}/messages` | Histórico e `GET /api/messages/{id}` | `PATCH /api/messages/{id}` | `DELETE /api/messages/{id}` |
| Grupos | `POST /api/groups` | `GET /api/groups`, `/api/groups/{id}` | `PATCH /api/groups/{id}` e rotas de membros/responsáveis | `DELETE /api/groups/{id}` |
| Arquivos | `POST /api/conversations/{id}/uploads`, consumido no envio da mensagem | `GET /api/attachments/{id}` e `/download` | `PATCH /api/attachments/{id}` | `DELETE /api/attachments/{id}` |
| Denúncias | `POST /api/reports` | `GET /api/reports` e `/api/admin/reports` | `POST /api/admin/reports/{id}/conclude` | `DELETE /api/admin/reports/{id}` |

## Edição cifrada e conflitos

`PATCH /api/me` aceita `avatar_base64`: JPEG em base64, sem prefixo de data URI, até 256 KB e 2048 pixels por lado; `null` remove a foto. O app normaliza a seleção da galeria/câmera para JPEG. A API recorta e comprime a imagem para uma miniatura de até 256 × 256 pixels e 48 KB antes de armazenar em `users.avatar_base64`. O campo retorna somente no recurso privado do usuário (cadastro, login e próprio perfil), sem aparecer nas buscas, contatos ou remetentes. A desativação da conta remove a foto.

A prévia de anexos é uma ação explícita dentro do app. O arquivo continua cifrado na API e é decifrado em um diretório temporário no aparelho, removido ao fechar a prévia ou sair da tela. A renomeação usa o diálogo do app nas duas plataformas.

PATCH de mensagem e de anexo recebe `encrypted_body` em base64 e `expected_revision`, a revisão lida pelo cliente. O nome do arquivo e seu tipo continuam dentro do envelope cifrado; o servidor não recebe nomes em texto puro. Cada alteração incrementa `revision`. Uma revisão antiga recebe HTTP 409 sem sobrescrever a alteração mais recente.

DELETE de mensagem e de anexo também recebe `expected_revision`. Ambos retornam a mensagem atualizada. Uma mensagem excluída retorna `deleted_at`, conteúdo vazio e nenhum anexo; um anexo excluído deixa de aparecer na mensagem e não pode mais ser baixado. A exclusão é lógica: os bytes cifrados podem permanecer no armazenamento e nos backups até uma política de retenção removê-los. Cópias já baixadas por outros aparelhos não são apagadas.

O cliente cifra as edições para os destinatários do envelope original. Entrar depois em um grupo não dá acesso retroativo às mensagens editadas. A consulta periódica revisita o histórico carregado e invalida o cache por revisão, propagando edições e exclusões sem restaurar versões antigas por respostas concorrentes.

PATCH de conversa recebe `alias` (até 100 caracteres, ou `null` para restaurar o nome original). Essa preferência pertence à participação do usuário e não altera membros nem o nome exibido aos demais.

## Permissões

Somente o autor pode editar/excluir mensagens e anexos, e precisa continuar autorizado a visualizar a mensagem. Participantes comuns não podem alterar conteúdo alheio. Administradores não recebem acesso especial a conversas, mensagens ou anexos. Bloquear um contato também impede editar mensagens privadas como forma de contornar o bloqueio; excluir o próprio conteúdo continua permitido.

Desativar a própria conta exige senha atual. Responsáveis por grupos devem transferir a responsabilidade quando necessário. Encerrar grupos exige ser responsável. Consultar, concluir e arquivar denúncias na administração exige autorização administrativa.

## Indicador de digitação

`POST /api/conversations/{id}/typing` recebe somente `is_typing` booleano e retorna 204. `GET` na mesma rota retorna os participantes ativos que estão digitando, sem incluir o próprio usuário. O estado expira em sete segundos sem renovação, não cria mensagens e não recebe o texto do rascunho. Participantes que saíram e contatos bloqueados em conversas diretas não têm acesso ao indicador. O mobile renova durante a digitação, limpa após uma pausa, envio ou saída da tela e consulta a atividade dos demais enquanto a conversa está aberta.
