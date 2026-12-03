import { useDialog } from './DialogProvider';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useCallback, useRef, useState } from 'react';
import {
    ActivityIndicator,
    AppState,
    FlatList,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    StyleSheet,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createActivityGate } from '../../services/activity';
import {
    catchUpMessages,
    mergeMessageHistory,
    sameMessageContent,
} from '../../services/history';
import { messageRecipientIds } from '../../services/envelope';
import { ApiScope, sessionScope } from '../../services/api';
import {
    decryptMessage,
    encryptMessage,
    initializeIdentity,
    KeyChangedError,
} from '../../services/crypto';
import { createEndpoints } from '../../services/endpoints';
import { formatBytes, uploadEncryptedFile } from '../../services/files';
import { errorMessage } from '../../services/http';
import {
    captureChatPhoto,
    pickDocument,
    pickChatPhoto,
} from '../../services/natives';
import { useConversationRealtime } from '../../hooks/useConversationRealtime';
import { useTypingPresence } from '../../hooks/useTypingPresence';
import { colors, spacing } from '../../theme';
import type { Conversation, FileMetadata, Message } from '../../types/api';
import { RootNavigationProp } from '../../types/navigation';
import { Avatar } from '../atoms/Avatar';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { IconButton } from '../atoms/IconButton';
import { Input } from '../atoms/Input';
import { Label } from '../atoms/Label';
import { EmptyState } from '../molecules/EmptyState';
import { ErrorMessage } from '../molecules/ErrorMessage';
import { ChatMessage, MessageBubble } from '../molecules/MessageBubble';
import { SecurityNotice } from '../molecules/SecurityNotice';
import { ScreenTemplate } from '../templates/ScreenTemplate';

type DisplayMessage = ChatMessage & {
    source: Message;
    file?: FileMetadata;
    decryptError?: boolean;
    changedUserId?: number;
};
export function ConversationChat({
    title,
    resolve,
    onInfo,
}: {
    title: string;
    resolve: (api: ReturnType<typeof createEndpoints>) => Promise<Conversation>;
    onInfo: () => void;
}) {
    const dialog = useDialog();
    const navigation = useNavigation<RootNavigationProp>();
    const insets = useSafeAreaInsets();
    const [conversation, setConversation] = useState<Conversation>(),
        [messages, setMessages] = useState<DisplayMessage[]>([]);
    const typing = useTypingPresence(conversation?.id);
    const realtimeRefresh = useRef<(() => Promise<void>) | undefined>(
        undefined,
    );
    useConversationRealtime(
        conversation?.id,
        useCallback(() => {
            void realtimeRefresh.current?.();
        }, []),
    );
    const [text, setText] = useState(''),
        [loading, setLoading] = useState(true),
        [sending, setSending] = useState(false),
        [older, setOlder] = useState(false);
    const [hasMore, setHasMore] = useState(false),
        [error, setError] = useState<string | null>(null);
    const gate = useRef(createActivityGate());
    type Ticket = ReturnType<ReturnType<typeof createActivityGate>['begin']>;
    const lifetime = useRef<
        | {
              ticket: Ticket;
              scope: Promise<ApiScope>;
              read: Set<number>;
              delivered: Set<number>;
          }
        | undefined
    >(undefined);
    const displayCache = useRef(new Map<number, DisplayMessage>());
    const sendLock = useRef<symbol | undefined>(undefined);
    const loadLock = useRef<symbol | undefined>(undefined);
    const oldestId = useRef<number | undefined>(undefined);
    const newestPollId = useRef<number | undefined>(undefined);
    const [pollError, setPollError] = useState<string | null>(null);
    const [editing, setEditing] = useState<DisplayMessage>();
    const [editText, setEditText] = useState('');
    const [mutating, setMutating] = useState(false);

    const display = useCallback(
        async (source: Message, scope: ApiScope): Promise<DisplayMessage> => {
            const cached = displayCache.current.get(source.id);
            if (cached && sameMessageContent(cached.source, source))
                return { ...cached, source };
            const base = {
                id: String(source.id),
                isMine: source.sender.id === scope.userId,
                time: new Date(source.accepted_at).toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                }),
                authorName: source.sender.name,
                source,
            };
            if (source.deleted_at)
                return { ...base, text: 'Mensagem excluída.' };
            try {
                const content = await decryptMessage(source, scope),
                    file = source.attachments.length ? content.file : undefined;
                const result = {
                    ...base,
                    text:
                        content.text ||
                        (!file && content.file ? 'Anexo removido.' : undefined),
                    file,
                    attachment: file
                        ? {
                              name: file.name,
                              size: formatBytes(file.size),
                              type: file.mimeType,
                          }
                        : undefined,
                };
                if (
                    !cached ||
                    (cached.source.revision ?? 1) <= (source.revision ?? 1)
                )
                    displayCache.current.set(source.id, result);
                return result;
            } catch (err) {
                return {
                    ...base,
                    text: errorMessage(err),
                    decryptError: true,
                    changedUserId:
                        err instanceof KeyChangedError ? err.userId : undefined,
                };
            }
        },
        [],
    );
    const accept = useCallback(
        async (items: Message[], scope: ApiScope, ticket: Ticket) => {
            const mapped = await Promise.all(
                items.map((item) => display(item, scope)),
            );
            if (!ticket.isCurrent()) return undefined;
            await scope.assertCurrent();
            if (!ticket.isCurrent()) return undefined;
            setMessages((previous) => mergeMessageHistory(previous, mapped));
            return mapped;
        },
        [display],
    );

    const acknowledge = async (
        mapped: DisplayMessage[],
        scope: ApiScope,
        ticket: Ticket,
    ) => {
        const activity = lifetime.current;
        if (!activity || !ticket.isCurrent()) return;
        const privacy = await scope.api.privacy();
        for (const m of mapped) {
            if (!ticket.isCurrent() || AppState.currentState !== 'active')
                return;
            if (m.isMine || m.decryptError || m.source.deleted_at) continue;
            const shouldRead = privacy.read_receipts_enabled;
            const acknowledged = shouldRead
                ? activity.read
                : activity.delivered;
            if (!acknowledged.has(m.source.id)) {
                await scope.api.receipt(m.source.id, shouldRead);
                acknowledged.add(m.source.id);
            }
        }
    };
    useFocusEffect(
        useCallback(() => {
            const ticket = gate.current.begin();
            const scoped = sessionScope(ticket.signal);
            // The refresh below observes errors; avoid a detached rejection if the app is inactive.
            void scoped.catch(() => undefined);
            lifetime.current = {
                ticket,
                scope: scoped,
                read: new Set(),
                delivered: new Set(),
            };
            sendLock.current = undefined;
            loadLock.current = undefined;
            setSending(false);
            setOlder(false);
            let polling = false;
            let refreshAgain = false;

            const refresh = async () => {
                if (
                    !ticket.isCurrent() ||
                    AppState.currentState === 'background' ||
                    AppState.currentState === 'inactive'
                )
                    return;
                if (polling) {
                    refreshAgain = true;
                    return;
                }
                polling = true;
                try {
                    const scope = await scoped;
                    await initializeIdentity(scope);
                    const c = await resolve(scope.api);
                    if (!ticket.isCurrent()) return;
                    setConversation(c);
                    const window = await catchUpMessages(
                        (before) => scope.api.messages(c.id, before),
                        newestPollId.current,
                        oldestId.current,
                    );
                    const mapped = await accept(window.messages, scope, ticket);
                    if (!mapped || !ticket.isCurrent()) return;
                    await acknowledge(mapped, scope, ticket);
                    if (!ticket.isCurrent()) return;
                    if (window.latestId) newestPollId.current = window.latestId;
                    if (
                        window.oldestId &&
                        (!oldestId.current ||
                            window.oldestId < oldestId.current)
                    ) {
                        oldestId.current = window.oldestId;
                        setHasMore(window.hasMore);
                    }
                    setPollError(null);
                } catch (err) {
                    if (ticket.isCurrent()) setPollError(errorMessage(err));
                } finally {
                    polling = false;
                    if (ticket.isCurrent()) setLoading(false);
                    if (refreshAgain && ticket.isCurrent()) {
                        refreshAgain = false;
                        void refresh();
                    }
                }
            };
            realtimeRefresh.current = refresh;
            void refresh();
            const timer = setInterval(refresh, 4000);
            const subscription = AppState.addEventListener(
                'change',
                (state) => {
                    if (state === 'active') void refresh();
                },
            );
            return () => {
                if (realtimeRefresh.current === refresh)
                    realtimeRefresh.current = undefined;
                ticket.cancel();
                clearInterval(timer);
                subscription.remove();
            };
        }, [resolve, accept]),
    );

    const loadOlder = async () => {
        const activity = lifetime.current;
        if (
            !conversation ||
            loadLock.current ||
            !hasMore ||
            !activity?.ticket.isCurrent()
        )
            return;
        const { ticket } = activity,
            operation = Symbol();
        loadLock.current = operation;
        setOlder(true);
        try {
            const scope = await activity.scope;
            const page = await scope.api.messages(
                conversation.id,
                oldestId.current,
            );
            const mapped = await accept(page.data, scope, ticket);
            if (!mapped || !ticket.isCurrent()) return;
            await acknowledge(mapped, scope, ticket);
            if (!ticket.isCurrent()) return;
            const last = page.meta?.next_before_id;
            if (last && (!oldestId.current || last < oldestId.current))
                oldestId.current = last;
            setHasMore(page.data.length === 30);
        } catch (err) {
            if (ticket.isCurrent()) setPollError(errorMessage(err));
        } finally {
            if (loadLock.current === operation) {
                loadLock.current = undefined;
                if (ticket.isCurrent()) setOlder(false);
            }
        }
    };
    const send = async (source?: 'gallery' | 'files' | 'camera') => {
        const activity = lifetime.current;
        if (
            !conversation ||
            sendLock.current ||
            (!source && !text.trim()) ||
            !activity?.ticket.isCurrent()
        )
            return;
        const { ticket } = activity,
            operation = Symbol(),
            draft = text.trim();
        sendLock.current = operation;
        typing.stop();
        setSending(true);
        setError(null);
        let file: FileMetadata | undefined,
            submitting = false;
        let scope: ApiScope | undefined;
        try {
            scope = await activity.scope;
            const selected =
                source === 'gallery'
                    ? await pickChatPhoto()
                    : source === 'camera'
                      ? await captureChatPhoto()
                      : source === 'files'
                        ? await pickDocument()
                        : null;
            if ((source && !selected) || !ticket.isCurrent()) return;
            await scope.assertCurrent();
            const current = await scope.api.conversation(conversation.id);
            if (!current.group && current.participants.length === 0)
                throw new Error(
                    'O contato precisa reabrir a conversa para receber novas mensagens.',
                );
            if (selected)
                file = await uploadEncryptedFile(current.id, selected, scope);
            const encrypted = await encryptMessage(
                { text: draft || undefined, file },
                current.id,
                current.participants.map((p) => p.user_id),
                scope,
            );
            if (!ticket.isCurrent()) return;
            submitting = true;
            const message = await scope.api.sendMessage(
                current.id,
                encrypted,
                file ? [file.uploadId] : [],
            );
            if (ticket.isCurrent()) {
                setText((value) => (value.trim() === draft ? '' : value));
                await accept([message], scope, ticket);
            }
        } catch (err) {
            if (file && !submitting && scope)
                await scope.api
                    .deleteUpload(file.uploadId)
                    .catch(() => undefined);
            if (!ticket.isCurrent()) return;
            if (err instanceof KeyChangedError) {
                const peer = conversation.participants.find(
                    (p) => p.user_id === err.userId,
                )?.user;
                navigation.navigate('CodeChanged', {
                    userId: String(err.userId),
                    name: peer?.name ?? `Usuário #${err.userId}`,
                    username: peer?.username ?? '',
                });
            }
            setError(errorMessage(err));
        } finally {
            if (sendLock.current === operation) {
                sendLock.current = undefined;
                if (ticket.isCurrent()) setSending(false);
            }
        }
    };
    const attach = async () => {
        const ticket = lifetime.current?.ticket;
        if (!ticket?.isCurrent() || sendLock.current) return;
        const source = await dialog.select('Enviar anexo', [
            { value: 'files', label: 'Arquivos' },
            { value: 'gallery', label: 'Galeria' },
            { value: 'camera', label: 'Câmera' },
        ]);
        if (source && ticket.isCurrent()) void send(source);
    };
    const edit = async () => {
        const activity = lifetime.current;
        if (!editing || mutating || !activity?.ticket.isCurrent()) return;
        setMutating(true);
        setError(null);
        try {
            const scope = await activity.scope;
            const encrypted = await encryptMessage(
                { text: editText.trim() || undefined, file: editing.file },
                editing.source.conversation_id,
                messageRecipientIds(editing.source.encrypted_body),
                scope,
            );
            const updated = await scope.api.editMessage(
                editing.source.id,
                encrypted,
                editing.source.revision ?? 1,
            );
            await accept([updated], scope, activity.ticket);
            if (activity.ticket.isCurrent()) {
                setEditing(undefined);
                typing.stop();
            }
        } catch (err) {
            if (activity.ticket.isCurrent()) setError(errorMessage(err));
        } finally {
            setMutating(false);
        }
    };
    const remove = (item: DisplayMessage) =>
        dialog.alert(
            'Excluir mensagem?',
            'A mensagem e seus anexos ficarão indisponíveis para os participantes.',
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Excluir',
                    style: 'destructive',
                    onPress: async () => {
                        const activity = lifetime.current;
                        if (mutating || !activity?.ticket.isCurrent()) return;
                        setMutating(true);
                        try {
                            const scope = await activity.scope;
                            const updated = await scope.api.deleteMessage(
                                item.source.id,
                                item.source.revision ?? 1,
                            );
                            await accept([updated], scope, activity.ticket);
                            if (
                                activity.ticket.isCurrent() &&
                                editing?.id === item.id
                            )
                                setEditing(undefined);
                        } catch (err) {
                            if (activity.ticket.isCurrent())
                                setError(errorMessage(err));
                        } finally {
                            setMutating(false);
                        }
                    },
                },
            ],
        );
    const typingText = !typing.participants.length
        ? undefined
        : !conversation?.group
          ? 'digitando...'
          : typing.participants.length === 1
            ? `${typing.participants[0].name} digitando...`
            : `${typing.participants[0].name} e mais ${typing.participants.length - 1} pessoa(s) digitando...`;
    const messageOptions = (item: DisplayMessage) => {
        if (mutating) return;
        dialog.alert(
            'Opções da mensagem',
            'Escolha uma ação para esta mensagem.',
            [
                ...(!item.decryptError
                    ? [
                          {
                              text: 'Editar mensagem',
                              onPress: () => {
                                  setEditing(item);
                                  setEditText(
                                      item.text === 'Anexo removido.'
                                          ? ''
                                          : (item.text ?? ''),
                                  );
                                  setError(null);
                              },
                          },
                      ]
                    : []),
                {
                    text: 'Excluir mensagem',
                    style: 'destructive',
                    onPress: () => remove(item),
                },
                { text: 'Cancelar', style: 'cancel' },
            ],
        );
    };
    const displayTitle =
        conversation?.alias || conversation?.group?.name || title;
    return (
        <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
            <ScreenTemplate
                scrollable={false}
                contentContainerStyle={{
                    paddingHorizontal: 12,
                    paddingTop: 6,
                    paddingBottom: 0,
                }}
            >
                <View style={styles.header}>
                    <IconButton
                        icon="back"
                        label="Voltar"
                        onPress={() => navigation.goBack()}
                    />
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Informações de ${displayTitle}`}
                        onPress={onInfo}
                        style={styles.contact}
                    >
                        <Avatar
                            name={displayTitle}
                            size={38}
                            group={!!conversation?.group}
                        />
                        <View style={{ flex: 1 }}>
                            <Label
                                variant="subtitle"
                                numberOfLines={1}
                                style={styles.contactName}
                            >
                                {displayTitle}
                            </Label>
                            <Label
                                variant="caption"
                                accessibilityLiveRegion="polite"
                                style={
                                    typingText
                                        ? { color: colors.primary }
                                        : undefined
                                }
                            >
                                {typingText ??
                                    (conversation?.group
                                        ? 'Grupo privado'
                                        : 'Conversa privada')}
                            </Label>
                        </View>
                        <Icon
                            name="right"
                            size={17}
                            color={colors.textSecondary}
                        />
                    </Pressable>
                </View>
                <SecurityNotice
                    title="Conversa protegida"
                    description="Mensagens e arquivos cifrados de ponta a ponta."
                />
                <ErrorMessage message={error ?? pollError} />
                {loading && (
                    <ActivityIndicator
                        color={colors.primary}
                        accessibilityLabel="Carregando mensagens"
                    />
                )}
                <FlatList
                    data={messages}
                    automaticallyAdjustContentInsets={false}
                    contentInsetAdjustmentBehavior="never"
                    keyboardShouldPersistTaps="handled"
                    keyExtractor={(m) => m.id}
                    inverted
                    contentContainerStyle={{ paddingVertical: 12 }}
                    ListEmptyComponent={
                        !loading ? (
                            <EmptyState
                                title="Comece a conversa"
                                description="Envie uma mensagem ou compartilhe um arquivo com privacidade."
                            />
                        ) : undefined
                    }
                    ListFooterComponent={
                        hasMore ? (
                            <Button
                                title="Carregar mensagens anteriores"
                                variant="secondary"
                                isLoading={older}
                                onPress={loadOlder}
                            />
                        ) : undefined
                    }
                    renderItem={({ item, index }) => (
                        <View>
                            {(index === messages.length - 1 ||
                                new Date(
                                    messages[index + 1].source.accepted_at,
                                ).toDateString() !==
                                    new Date(
                                        item.source.accepted_at,
                                    ).toDateString()) && (
                                <Label variant="caption" style={styles.date}>
                                    {new Date(
                                        item.source.accepted_at,
                                    ).toLocaleDateString('pt-BR', {
                                        day: 'numeric',
                                        month: 'long',
                                    })}
                                </Label>
                            )}
                            <MessageBubble
                                message={{
                                    ...item,
                                    time:
                                        item.time +
                                        (item.source.edited_at &&
                                        !item.source.deleted_at
                                            ? ' · editada'
                                            : ''),
                                    authorName: conversation?.group
                                        ? item.authorName
                                        : undefined,
                                    receipt: item.source.receipt?.read_at
                                        ? 'read'
                                        : item.source.receipt?.delivered_at
                                          ? 'delivered'
                                          : 'sent',
                                }}
                                onOptions={
                                    item.isMine && !item.source.deleted_at
                                        ? () => messageOptions(item)
                                        : undefined
                                }
                                onOpenAttachment={() => {
                                    const attachment =
                                        item.source.attachments[0];
                                    if (attachment && item.file)
                                        navigation.navigate('FileViewer', {
                                            fileName: item.file.name,
                                            fileSize: formatBytes(
                                                item.file.size,
                                            ),
                                            attachmentId: attachment.id,
                                            metadata: item.file,
                                            isIncoming: !item.isMine,
                                        });
                                }}
                            />
                            {item.changedUserId && (
                                <Button
                                    title="Verificar código alterado"
                                    variant="secondary"
                                    onPress={() =>
                                        navigation.navigate('VerifyContact', {
                                            userId: String(item.changedUserId),
                                            name: item.source.sender.name,
                                            username:
                                                item.source.sender.username,
                                        })
                                    }
                                />
                            )}
                        </View>
                    )}
                />
                {editing && (
                    <View style={styles.editor}>
                        <Label>Editando mensagem</Label>
                        <Input
                            accessibilityLabel="Editar mensagem"
                            multiline
                            value={editText}
                            onChangeText={(value) => {
                                setEditText(value);
                                typing.changed(value);
                            }}
                            onBlur={typing.stop}
                            editable={!mutating}
                        />
                        <View style={styles.editorActions}>
                            <Button
                                title="Salvar alteração"
                                disabled={
                                    mutating ||
                                    (!editText.trim() && !editing.file)
                                }
                                isLoading={mutating}
                                onPress={edit}
                            />
                            <Button
                                title="Cancelar edição"
                                variant="secondary"
                                disabled={mutating}
                                onPress={() => {
                                    setEditing(undefined);
                                    typing.stop();
                                }}
                            />
                        </View>
                    </View>
                )}
                <View
                    style={[
                        styles.composer,
                        { paddingBottom: Math.max(spacing.sm, insets.bottom) },
                    ]}
                >
                    <IconButton
                        icon="plus"
                        label="Anexar arquivo"
                        disabled={!conversation || loading || sending}
                        onPress={attach}
                    />
                    <Input
                        accessibilityLabel="Mensagem"
                        placeholder="Escreva uma mensagem"
                        multiline
                        value={text}
                        onChangeText={(value) => {
                            setText(value);
                            typing.changed(value);
                        }}
                        onBlur={typing.stop}
                        editable={!sending}
                        style={styles.composerInput}
                    />
                    <IconButton
                        icon="send"
                        label="Enviar mensagem"
                        variant="primary"
                        disabled={!conversation || loading || !text.trim()}
                        loading={sending}
                        onPress={() => send()}
                    />
                </View>
            </ScreenTemplate>
        </KeyboardAvoidingView>
    );
}
const styles = StyleSheet.create({
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        paddingBottom: 12,
        marginBottom: spacing.md,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
    },
    contact: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        minHeight: 48,
    },
    contactName: { fontSize: 16, fontWeight: '600' },
    composer: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 6,
        paddingTop: 10,
        backgroundColor: colors.surface,
        borderTopWidth: 1,
        borderTopColor: colors.border,
        marginHorizontal: -12,
        paddingHorizontal: 10,
    },
    composerInput: {
        flex: 1,
        minHeight: 48,
        maxHeight: 120,
        height: 'auto',
        backgroundColor: colors.background,
        paddingTop: 13,
        paddingBottom: 13,
        textAlignVertical: 'top',
    },
    editor: { gap: spacing.sm, paddingVertical: spacing.sm },
    editorActions: { gap: spacing.sm },
    date: { textAlign: 'center', paddingVertical: 12, fontSize: 11 },
});
