# Ambiente de desenvolvimento na VPS

API em `https://api-directchannel.jonathanbufon.tech/api`, PostgreSQL 17 dedicado,
storage persistente, scheduler para `uploads:prune` e Mailpit para testar recuperação
de senha. Apache serve somente `backend/public`; a imagem inclui o código e as
dependências PHP sem pacotes de desenvolvimento. Debug fica desativado.

O DNS deve apontar para a VPS. O Traefik existente fornece HTTPS com o resolver
`letsencrypt`, pela rede Docker `proxy`. Nenhuma porta do banco é publicada.

## Deploy manual

Requisitos no notebook: Docker, SSH já configurado e o checkout `../infra-vps`.
Na VPS: Docker Compose, Python 3, Traefik e a rede `proxy` existentes.

```bash
bash infra/vps/deploy.sh deploy-infra-vps
# Ou informe o usuário/host diretamente:
bash infra/vps/deploy.sh deploy@HOST_DA_VPS
# Se o SSH usar outra porta:
bash infra/vps/deploy.sh deploy@HOST_DA_VPS 2222
```

O script builda uma imagem com tag de data/commit, transfere com `docker save/load`,
copia apenas a configuração deste app e executa o deploy específico. Não faz
push, não usa Actions e não altera os serviços dos outros projetos. O compose fica
em `apps/manual/` para não entrar no loop `apps/*.yml` do workflow da infra.

O arquivo `env/directchannel.env` é gerado na primeira execução com senha de banco
e `APP_KEY` aleatórias. Atualizações preservam essas chaves, os dados e os arquivos.
Não rode o seeder padrão: ele cria contas com credenciais de fixtures de teste.
Crie sua conta pela tela de cadastro do app.

## Mobile

Em `mobile/.env`:

```dotenv
EXPO_PUBLIC_API_URL=https://api-directchannel.jonathanbufon.tech/api
```

Execute `make mobile`. O comando verifica e corrige o endpoint no `.env` para a
API da VPS e abre somente o túnel do Expo. O backend local e seu banco não precisam
estar rodando. Para trabalhar com a API local, configure uma URL HTTP local no
`.env`, rode `make dev` e use `make mobile-lan`. O comando padrão `make mobile`
sempre restaura a URL da VPS.

## Testar e-mails

As mensagens são capturadas pelo Mailpit e não são enviadas a destinatários reais.
A interface da caixa de testes escuta apenas no loopback da VPS:

```bash
ssh -L 8026:127.0.0.1:8026 deploy@HOST_DA_VPS
# Com o alias já configurado no notebook:
ssh -N -L 8026:127.0.0.1:8026 deploy-infra-vps
```

Abra `http://localhost:8026` no notebook para consultar o código de recuperação.

## Contrato da imagem

- Build: `docker build -f infra/vps/Dockerfile -t directchannel-api:TAG .`
- Porta: 80; healthcheck: `GET /up`.
- Secrets: `APP_KEY`, `DB_PASSWORD`, fornecidos pelo ambiente na VPS.
- Persistência: `/var/www/html/storage`; PostgreSQL em volume separado.
- Deploy: `php artisan migrate --force`, depois verificação das migrations.
- Fila: síncrona; e-mails SMTP vão ao Mailpit. Não precisa de Redis nem worker.
- Scheduler: `php artisan schedule:work` no mesmo código da API.
- Reverb: `php artisan reverb:start`, porta 8080 somente nas redes Docker e via
  Traefik em `/app/` no domínio da API; nenhuma porta extra é publicada no host.

## Validação e rollback

Na VPS, a partir de `/opt/apps/infra-vps`:

```bash
docker compose --env-file env/directchannel.env -f apps/manual/directchannel.yml config --quiet
docker compose --env-file env/directchannel.env -f apps/manual/directchannel.yml ps
curl -fsS https://api-directchannel.jonathanbufon.tech/up
curl -i -H 'Accept: application/json' https://api-directchannel.jonathanbufon.tech/api/me
# /up deve responder 200 e /api/me, sem autenticação, 401 com JSON.
```

Risco médio: adiciona cinco containers e volumes isolados, e executa migrations
no banco exclusivo do DirectChannel. Nenhum banco existente deve ser reiniciado.
O script gera um dump pré-migration em `backups/directchannel/` quando o banco já
está rodando. Antes de atualizações com dados, guarde também cópia do storage.

Para retornar a uma imagem anterior compatível com o schema e as regras de exclusão atuais:

```bash
bash scripts/deploy-directchannel.sh TAG_ANTERIOR
```

Para desativar somente a API e o scheduler mantendo banco, e-mails e volumes:

```bash
docker compose --env-file env/directchannel.env -f apps/manual/directchannel.yml stop directchannel directchannel-scheduler
```

Rollback de imagem não desfaz migrations. Nunca use `down -v`, `migrate:fresh` ou
troque `APP_KEY`/senha do banco para atualizar este ambiente.

Imagens anteriores aos CRUDs completos ignoram os marcadores de exclusão de
mensagens/anexos e não são opções de rollback após usar essas operações. Nesse
caso, desative apenas a API/scheduler com o comando acima e publique uma correção
para frente. Desfazer a nova migração também elimina nomes personalizados,
revisões e marcadores de exclusão.

## Mensagens em tempo real

O serviço `directchannel-reverb` usa a mesma imagem da API. O deploy manual gera
`REVERB_APP_ID`, `REVERB_APP_KEY` e `REVERB_APP_SECRET` apenas quando ausentes e
preserva os valores existentes. A API publica pelo endereço interno
`http://directchannel-reverb:8080`; o app recebe somente a URL pública de
WebSocket e o nome de seu canal após autenticação. O endpoint HTTP `/apps/...`
de publicação do Reverb não é exposto pelo router público.

`GET /api/conversations/{id}/realtime` fornece a configuração;
`POST /api/broadcasting/auth` autentica a inscrição com o mesmo Bearer usado no
restante da API. Cada canal pertence a uma conversa, participação e token. Após
o commit de uma mensagem ou mutação, a audiência é recalculada com participações,
tokens e concessões de acesso ativos. O evento contém apenas IDs e revisão,
sem texto ou envelope cifrado. Edições e exclusões de anexos também invalidam o
histórico pelo evento de mensagem.

O chat mantém consulta periódica como fallback e reconcilia o histórico ao
reconectar. Falhas no Reverb não desfazem mensagens já confirmadas na API. Para
desativar o recurso, o operador pode definir `BROADCAST_CONNECTION=null` no
ambiente da API, recriá-la e parar somente `directchannel-reverb`; não é
necessário alterar banco ou volumes. Continuam valendo as restrições de rollback
das imagens anteriores aos CRUDs completos.

## Foto de perfil

A imagem da API inclui GD com suporte a JPEG. A migration aditiva
`2026_12_03_112334_add_avatar_base64_to_users_table` cria uma coluna de texto
nullable em `users`. O deploy exige reconstruir a imagem e executar a migration;
o script manual já faz backup antes dessa etapa. A API salva somente a miniatura
JPEG comprimida (até 256 × 256 pixels e 48 KB), sem arquivos públicos de avatar.
As fotos de anexos continuam cifradas no storage, sem conversão no servidor.

Risco baixo: a coluna é opcional e não altera registros existentes. Verifique
`php artisan migrate:status`, a extensão GD e o healthcheck após o deploy.
Para rollback, uma imagem anterior compatível com os CRUDs/Reverb pode ignorar
a coluna, mantendo os dados; não reverta a migration, pois isso apagaria fotos.
