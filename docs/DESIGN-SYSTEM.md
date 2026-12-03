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
- `DialogProvider`: alertas, confirmações e entrada de texto próprios do app, com fila, estado de envio, proteção contra toques repetidos, suporte ao teclado e rolagem em telas pequenas. Pedidos de permissão e seletores continuam sendo controles do sistema operacional.
- `ScreenHeader`, `SecurityNotice`, `SettingsRow`, `EmptyState`, `SearchInput` e `ConversationRow`: padrões compartilhados entre telas.
- `Button`, `Input`, `Label`, `ApiRow`, `FormField`, `GroupRow`, `MessageBubble` e templates: seguem os mesmos tokens.

Conversas usam lista agrupada, busca local na página carregada, filtros Todas/Diretas/Grupos e atualização ao puxar a lista. A ação de arquivar mantém sua confirmação e o comportamento existente da API. A prévia continua sendo “Mensagem protegida”: o servidor fornece apenas o horário da última mensagem, sem texto decifrado ou contagem de não lidas.

O chat usa cabeçalho com avatar, anexos com ícone genérico de arquivo, separadores de data, balões brancos/menta e composição horizontal. Editar e excluir aparecem ao pressionar e segurar uma mensagem própria; excluir exige uma segunda confirmação. O estado vazio encaminha os estilos e a medição da lista para manter o texto na orientação correta em listas invertidas. Os indicadores usam os estados retornados pela API. A integração com os CRUDs preserva os destinatários originais das mensagens cifradas, as revisões de concorrência e a invalidação do histórico após edição ou exclusão.

Perfil, contato, grupo, privacidade, busca, arquivos, verificação, autenticação e confirmações seguem a mesma identidade. Telas administrativas recebem o tema e cabeçalhos compartilhados, sem redesenhar suas operações.

Não foram acrescentados controles simulados: tema escuro, notificações por conversa, bloqueio local do aplicativo, descoberta configurável e contagem de não lidas do mockup dependem de implementação própria. `app.json` continua configurado para tema claro. Os fluxos reais existentes de privacidade, denúncia, bloqueio e abertura de arquivos foram preservados.

## Capturas

Estas imagens mostram componentes do app renderizados no navegador para revisão visual, com dados fictícios e adaptadores temporários para serviços nativos. A barra inferior da prévia reproduz o layout do navegador de abas. Não são capturas de um aparelho nem evidência de integração com a API.

| Conversas | Chat | Perfil | Login |
| --- | --- | --- | --- |
| ![Conversas](img/visual-refresh/conversas.png) | ![Chat](img/visual-refresh/chat.png) | ![Perfil](img/visual-refresh/perfil.png) | ![Login](img/visual-refresh/login.png) |

## Validação

- `npm run typecheck`: aprovado.
- `npm test`: 40 testes aprovados, incluindo confirmação assíncrona sem duplicidade, cancelamento de requisições, ausência de chave e upload cifrado no serializador do Expo instalado.
- Backend: 324 testes aprovados, com 1643 asserções.
- Integração do cliente mobile com Laravel e PostgreSQL locais: 10 testes aprovados, incluindo mensagens e anexos cifrados, revisões, permissões e exclusão lógica.
- Exportações Expo para Android e iOS: aprovadas, com os componentes novos presentes nos mapas de código gerados.
- Prévia no navegador: dez telas verificadas em larguras de 320, 390 e 430 px, sem transbordamento horizontal do documento ou exceções JavaScript não tratadas. Com serviços simulados, foram verificados filtros, busca, navegação, composição, preferências, renomeação de conversas, edição de mensagens, renomeação de anexos e disponibilidade dos controles de exclusão de anexo e desativação de conta.
- Validação no aparelho ainda necessária para teclado nativo, leitor de tela, escala de fonte e integração completa com a API. Não foram executados testes contra a API de produção.

## Integração dos CRUDs

O novo visual foi conciliado com as operações de CRUD em `ConversationChat.tsx`, `ConversationsScreen.tsx`, `FileViewerScreen.tsx` e `EditProfileScreen.tsx`. A lista mantém o nome privado da conversa e concentra as ações no menu de cada linha. A renomeação usa o diálogo do app, sem inserir formulários entre os itens. Os recuos da rolagem são explícitos dentro da área segura, e a primeira carga não ativa o gesto de atualizar. O chat permite editar e excluir mensagens próprias, o visualizador consulta os metadados atuais e permite renomear ou excluir anexos próprios, e o perfil mantém a desativação mediante senha e confirmação.

Os formulários nas listas mantêm os toques acessíveis com o teclado aberto. Os serviços e testes dos CRUDs fazem parte da mesma entrega; o provisionamento e os deploys continuam manuais.

A tela de arquivo agrupa as ações com espaçamento e oferece “Pré-visualizar imagem” para anexos compatíveis. A prévia usa um modal em tela cheia com o mesmo cabeçalho, cores, carregamento e mensagem de erro no Android e no iOS, respeitando as áreas seguras. Renomear usa o diálogo do app. Apenas a seleção de arquivos, galeria, câmera, permissões e compartilhamento externo usam a interface do sistema. No perfil, a foto é comprimida e salva na conta ao confirmar as alterações, com opção de remoção.

Essa entrega foi verificada com 55 testes mobile, 349 testes Laravel (1794 asserções), TypeScript e prévia no navegador em 320, 390 e 430 px, incluindo abertura e fechamento da imagem. Essas verificações não substituem o teste dos seletores e decodificadores em aparelhos Android/iOS.
