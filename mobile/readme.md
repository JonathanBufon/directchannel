# DirectChannel — Mobile

App React Native + Expo, com TypeScript e componentes organizados em Atomic Design. As telas consomem a API Laravel em `backend/`.

## Executar

Use Node.js 22.13 ou superior compatível com o Expo SDK 58, Docker Compose e Expo Go no celular ou emulador.

Para usar a API da VPS, configure `mobile/.env`:

```dotenv
EXPO_PUBLIC_API_URL=https://api-directchannel.jonathanbufon.tech/api
```

Na raiz do repositório, execute `make mobile`. Antes de iniciar o Expo, o comando confere `EXPO_PUBLIC_API_URL` em `mobile/.env` e corrige a variável para `https://api-directchannel.jonathanbufon.tech/api` se estiver ausente ou diferente. As demais variáveis são preservadas. Essa URL também prevalece sobre valores antigos exportados no terminal ou em `.env.local`. O comando inicia somente o túnel do Expo e não exige backend ou banco local. O deploy manual do ambiente remoto está documentado em [`infra/vps/README.md`](../infra/vps/README.md).

Para trabalhar com o backend local, configure uma URL HTTP local no `.env` e execute:

```sh
make dev
make mobile-lan
```

`make mobile-lan` usa o `.env` como configurado e abre o Expo na rede local. Se precisar de túneis também para o backend local, execute `cd mobile && DIRECTCHANNEL_API_PORT=8020 bash scripts/start.sh`, ajustando a porta da API. É necessário estar conectado à conta Expo (`cd mobile && npx expo login`). O script usa Node.js 22 instalado pelo nvm se o Node do terminal for antigo. Mantenha o terminal aberto e escaneie o QR gerado nessa execução. Ctrl+C encerra os túneis. A URL temporária da API local é passada ao Expo nessa execução, sem gravar túneis antigos no `.env`.

Para usar a rede local ou um emulador, execute `make mobile-lan` e configure `mobile/.env` com a URL acessível pelo aparelho:

```dotenv
EXPO_PUBLIC_API_URL=http://SEU_IP_LOCAL:8010/api
```

Use a porta `API_PORT` de `infra/.env` (por exemplo, `8020`). No aparelho físico, use o IP do computador na mesma rede Wi-Fi; no emulador Android, normalmente `10.0.2.2`. Reinicie o Expo após alterar o `.env`. A variável é incorporada ao bundle, portanto não deve conter segredos. O adaptador do túnel da API usa componentes internos do CLI do Expo SDK 58 e deve ser revisado ao atualizar esse SDK.

## Integração

- Cadastro, login e restauração de sessão usam tokens Sanctum reais, guardados no SecureStore. O app valida a sessão por `/me`; respostas 401 limpam a sessão e retornam ao login. Sair revoga o token no servidor antes de limpar a sessão local; falhas de rede permitem tentar novamente.
- O servidor determina o acesso administrativo por `is_admin`. Não existe acesso por e-mail contendo “admin” nem atalho de demonstração.
- Perfil, privacidade, pesquisa, conversas, grupos, bloqueios, denúncias e administração usam os endpoints existentes. Pesquisa, histórico e listas paginadas respeitam seus cursores/páginas. A foto de perfil é comprimida no aparelho e enviada pelo `PATCH /api/me`; a API gera uma miniatura JPEG de até 256 × 256 pixels e 48 KB, armazenada no banco. Login e consulta do próprio perfil recuperam a foto, inclusive após reinstalação. A foto não é incluída nos perfis públicos.
- A conversa aberta recebe invalidações pelo Laravel Reverb/WebSocket e mantém consultas a cada quatro segundos como fallback. Suspende as consultas em segundo plano e recupera o histórico ao voltar ou reconectar. O indicador de digitação consulta somente a atividade dos participantes, sem enviar o rascunho. Notificações push de mensagens ainda não estão implementadas.
- Em Conversas, “Renomear para mim” salva um nome personalizado sem alterar o contato ou a preferência dos demais participantes. Em Editar perfil, a conta pode ser desativada mediante senha atual.
- Arquivar uma conversa direta encerra a participação do usuário, conforme o contrato atual do backend. Para receber novamente, reabra a conversa pela pesquisa. A opção não é oferecida para grupos, que possuem seu próprio fluxo de saída.
- Bloqueio administrativo impede novos logins; o contrato atual do Laravel mantém sessões já emitidas. Configurações administrativas são somente leitura. Mensagens e anexos próprios podem ser editados/excluídos pelo chat e pela tela de arquivo. O nome do arquivo continua cifrado, as mutações exigem a revisão atual e a exclusão é lógica.
- Recuperação de senha usa o código de seis dígitos enviado pelo Laravel. Com `MAIL_MAILER=log`, o código fica no log local do backend; envio de e-mail exige configurar o transporte de correio.

## Mensagens e arquivos cifrados

O menu de anexos oferece **Arquivos**, **Galeria** e **Câmera**. A câmera pede permissão ao ser escolhida e captura fotos sem o recorte quadrado do avatar. Cancelar a captura não envia mensagem nem apaga o rascunho. A prévia tem área segura própria dentro do modal e um botão **Fechar prévia** abaixo da imagem, além da seta no cabeçalho e do botão Voltar do Android.

`services/envelope.ts` usa as primitivas `box`, `secretbox` e assinaturas Ed25519 do TweetNaCl. `services/crypto.ts` fornece aleatoriedade nativa via Expo Crypto, mantém a chave privada no SecureStore por conta/API e publica somente a chave pública. Uma chave aleatória por mensagem cifra o conteúdo, e cada participante ativo recebe sua própria cópia cifrada dessa chave. O remetente assina o conteúdo cifrado e as chaves destinadas a cada participante. O servidor recebe apenas o envelope assinado em base64. A assinatura impede que outro participante reutilize a chave compartilhada para se passar pelo remetente.

Anexos são cifrados antes do upload, com nome de transporte `encrypted.bin`. Nome original, tipo e chave do arquivo ficam dentro do envelope da mensagem. O download exige autenticação. A tela do arquivo oferece uma prévia de imagem dentro do app ou abertura em outro aplicativo. A prévia usa o mesmo componente no Android e no iOS, com área segura, carregamento e erro; HEIC/HEIF são convertidos localmente para um JPEG temporário, sem alterar o original cifrado. As cópias temporárias são removidas ao fechar a prévia, sair da tela ou concluir o compartilhamento; aplicativos externos podem conservar suas próprias cópias.

A primeira chave de um contato é fixada localmente (TOFU). Mudanças bloqueiam novos envios até conferir o código em “Verificar contato”. Os dois aparelhos exibem o mesmo hash SHA-256 do par de chaves. A confirmação verifica novamente se a chave ainda é a que foi mostrada. Chaves públicas anteriores aceitas são conservadas para validar mensagens antigas.

Este protocolo inicial não implementa Double Ratchet, sigilo futuro nem sincronização/backup das chaves entre aparelhos. Reinstalar ou perder as chaves pode tornar o histórico indecifrável. Novos membros não recebem chaves de mensagens antigas. Ambos os usuários devem entrar nesta versão do app para publicar chaves compatíveis. A revisão usa envelopes e chaves públicas na versão 2; mensagens experimentais da versão 1 sem assinatura são recusadas, e contatos com chaves antigas precisam atualizar o app e conferir novamente o código de segurança. Use HTTPS ao disponibilizar a API fora do ambiente local.

Referências das primitivas e APIs: [TweetNaCl](https://github.com/dchest/tweetnacl-js), [Expo Crypto](https://docs.expo.dev/versions/latest/sdk/crypto/), [FileSystem](https://docs.expo.dev/versions/latest/sdk/filesystem-legacy/) e [Sharing](https://docs.expo.dev/versions/latest/sdk/sharing/).

## Verificação

```sh
cd mobile
npm ci
npm run typecheck
npm test
npx expo export --platform android --output-dir /tmp/directchannel-mobile-export
```

Os testes unitários cobrem Bearer, erros 401/422, timeout, multipart, respostas binárias, envelopes para múltiplos participantes, autenticação de conteúdo e isolamento entre conversas.

O teste de integração usa os mesmos métodos de `services/endpoints.ts` consumidos pelo app e uma API real. Use somente o banco dedicado `directchannel_testing`. A partir da raiz, execute primeiro a suíte Laravel, que prepara esse banco, e depois o seeder:

```sh
make test
docker compose -f infra/compose.yaml run --rm --no-deps \
  -e DB_DATABASE=directchannel_testing api php artisan db:seed --force
```

O seeder deve ser executado uma vez após `make test`, pois não é idempotente. Suba uma API separada em um terminal:

```sh
docker compose -f infra/compose.yaml run --rm --no-deps \
  --name directchannel-mobile-check -p 127.0.0.1:8021:8000 \
  -e DB_DATABASE=directchannel_testing api \
  php artisan serve --no-reload --host=0.0.0.0 --port=8000
```

`--no-reload` é obrigatório: sem ele, `artisan serve` pode remover a variável `DB_DATABASE` do processo filho e usar o banco definido em `backend/.env`.

Em outro terminal (limpe somente o cache da API de teste antes de repetir, para não acumular o limite de tentativas de login):

```sh
docker exec directchannel-mobile-check php artisan cache:clear
cd mobile
DIRECTCHANNEL_TEST_API_URL=http://127.0.0.1:8021/api npm run test:integration
```

O teste cria contas temporárias, valida mensagens/anexos cifrados e assinados entre clientes distintos, paginação, grupos (incluindo a saída do último membro), bloqueios, denúncias, administração e revogação por logout. A conta administrativa vem do seeder local. Não execute `make test` enquanto esse teste estiver rodando, pois ambos usam o banco dedicado. Finalize com Ctrl+C no terminal da API de teste.

## Organização

- `src/types/api.ts`: contratos de dados do Laravel.
- `src/services/http.ts`: transporte HTTP com timeout e tratamento de erros.
- `src/services/endpoints.ts`: contratos de endpoints independentes do runtime nativo.
- `src/services/api.ts`: configuração Expo e expiração de sessão.
- `src/services/auth.ts`, `storage.ts`, `session.ts`: autenticação e persistência serializada, com proteção contra respostas de sessões antigas.
- `src/services/crypto.ts`, `envelope.ts`, `files.ts`: chaves, mensagens e arquivos.
- `src/services/activity.ts`, `history.ts`, `groups.ts`: cancelamento por tela, recuperação de páginas e regras de saída de grupos.
- `src/hooks/useRemote.ts`: recarga ao ganhar foco e descarte de respostas antigas.
- `src/components/`, `src/screens/`, `src/theme/`: componentes, fluxos de tela e identidade visual.
