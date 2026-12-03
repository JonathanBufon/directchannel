# Identidade visual mobile

A interface segue o **tema claro** do protótipo `directchannel-mockup` fornecido pelo Jonathan: verde-petróleo, superfícies claras, menta, ícones de traço e avatares por iniciais com cantos arredondados. A primeira referência foi o PDF UX Pilot de quatro páginas; o mockup HTML posterior prevalece nas decisões visuais.

## Tokens

Os valores ficam em `mobile/src/theme/index.ts`. O arquivo `theme/colors.ts` mantém os nomes legados apontando para a mesma paleta.

| Uso | Valor |
| --- | --- |
| Ação principal | `#0C665D` |
| Fundo | `#F8FAF9` |
| Superfície | `#FFFFFF` |
| Avisos de privacidade | `#E2F3ED` |
| Mensagens enviadas | `#DCEFE7` |
| Texto principal | `#152925` |
| Texto secundário | `#61746D` |
| Divisores | `#E4EBE7` |
| Ação destrutiva / erro | `#B33D3D` |

O texto secundário foi ligeiramente escurecido em relação ao protótipo para melhorar a leitura. Títulos principais usam 28 px, texto 15 px e legendas 12 px. Superfícies usam raios de 12–16 px; avatares usam raio proporcional ao tamanho. Ações por ícone têm área de toque de 44 × 44 px, com rótulos para leitores de tela. A navegação inferior respeita a área segura do aparelho.

## Componentes

- `Icon`: vetores do mockup renderizados com `react-native-svg`, já presente no projeto. Sem fontes de ícones ou novas dependências de produção.
- `IconButton`, `Avatar` e `SectionLabel`: ações compactas, identificação e hierarquia.
- `ScreenHeader`, `SecurityNotice`, `SettingsRow`, `EmptyState`, `SearchInput` e `ConversationRow`: padrões compartilhados entre telas.
- `Button`, `Input`, `Label`, `ApiRow`, `FormField`, `GroupRow`, `MessageBubble` e templates: seguem os mesmos tokens.

Conversas usam lista agrupada, busca local na página carregada, filtros Todas/Diretas/Grupos e atualização ao puxar a lista. A ação de arquivar mantém sua confirmação e o comportamento existente da API. A prévia continua sendo “Mensagem protegida”: o servidor fornece apenas o horário da última mensagem, sem texto decifrado ou contagem de não lidas.

O chat usa cabeçalho com avatar, anexos com ícone genérico de arquivo, separadores de data, balões brancos/menta e composição horizontal. Os indicadores de envio/leitura usam o estado real das mensagens. A edição visual não altera os serviços de autenticação, criptografia ou transporte.

Perfil, contato, grupo, privacidade, busca, arquivos, verificação, autenticação e confirmações seguem a mesma identidade. Telas administrativas recebem o tema e cabeçalhos compartilhados, sem redesenhar suas operações.

Não foram acrescentados controles simulados: tema escuro, notificações por conversa, bloqueio local do aplicativo, descoberta configurável e contagem de não lidas do mockup dependem de implementação própria. `app.json` continua configurado para tema claro. Os fluxos reais existentes de privacidade, denúncia, bloqueio e abertura de arquivos foram preservados.

## Capturas

Estas imagens mostram componentes do app renderizados no navegador para revisão visual, com dados fictícios e adaptadores temporários para serviços nativos. A barra inferior da prévia reproduz o layout do navegador de abas. Não são capturas de um aparelho nem evidência de integração com a API.

| Conversas | Chat | Perfil | Login |
| --- | --- | --- | --- |
| ![Conversas](img/visual-refresh/conversas.png) | ![Chat](img/visual-refresh/chat.png) | ![Perfil](img/visual-refresh/perfil.png) | ![Login](img/visual-refresh/login.png) |

## Validação

- `npm run typecheck`: aprovado.
- `npm test`: 29 testes aprovados.
- Exportações Expo para Android e iOS: aprovadas, com os componentes novos presentes nos mapas de código gerados.
- Prévia no navegador: oito telas verificadas em larguras de 320, 390 e 430 px, sem transbordamento horizontal do documento ou exceções JavaScript não tratadas. Verificados filtros, busca vazia, limpeza da busca, navegação para conversa/contato, habilitação do envio, busca de usuários e alteração de preferências com serviços simulados.
- Validação no aparelho ainda necessária para teclado nativo, leitor de tela, escala de fonte e integração completa com a API. Não foram executados testes contra a API de produção.

## Isolamento e integração

Trabalho na branch `feat/uxpilot-visual-refresh`, em um worktree separado, a partir do commit `26b6875`. Nenhuma alteração deste trabalho foi aplicada ao checkout original.

O checkout original recebeu alterações funcionais concorrentes após a criação do worktree. Ao integrar, conciliar especialmente `ConversationChat.tsx`, `ConversationsScreen.tsx`, `FileViewerScreen.tsx` e `EditProfileScreen.tsx`, preservando as novas operações de CRUD. Esses arquivos não devem ser substituídos integralmente pela versão visual. Este worktree não inclui as alterações funcionais ainda não commitadas no checkout original.
