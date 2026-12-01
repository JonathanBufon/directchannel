import React, { useCallback, useRef, useState } from 'react';
import {
    ActivityIndicator,
    AppState,
    FlatList,
    KeyboardAvoidingView,
    Platform,
    StyleSheet,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { RootNavigationProp } from '../../types/navigation';
import { ScreenTemplate } from '../templates/ScreenTemplate';
import { Button } from '../atoms/Button';
import { Input } from '../atoms/Input';
import { Label } from '../atoms/Label';
import { ErrorMessage } from '../molecules/ErrorMessage';
import { MessageBubble, ChatMessage } from '../molecules/MessageBubble';
import { api } from '../../services/api';
import {
    currentUserId,
    decryptMessage,
    encryptMessage,
    initializeIdentity,
    KeyChangedError,
} from '../../services/crypto';
import { errorMessage } from '../../services/http';
import { pickDocument } from '../../services/natives';
import { formatBytes, uploadEncryptedFile } from '../../services/files';
import type {
    Conversation,
    FileMetadata,
    Message,
    PublicUser,
} from '../../types/api';
import { colors, spacing } from '../../theme';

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
    resolve: () => Promise<Conversation>;
    onInfo: () => void;
}) {
    const navigation = useNavigation<RootNavigationProp>();
    const insets = useSafeAreaInsets();
    const [conversation, setConversation] = useState<Conversation>(),
        [messages, setMessages] = useState<DisplayMessage[]>([]);
    const [text, setText] = useState(''),
        [loading, setLoading] = useState(true),
        [sending, setSending] = useState(false),
        [older, setOlder] = useState(false);
    const [hasMore, setHasMore] = useState(false),
        [error, setError] = useState<string | null>(null);
    const active = useRef(false),
        readIds = useRef(new Set<number>()),
        displayCache = useRef(new Map<number, DisplayMessage>());
    const loadLock = useRef(false),
        sendLock = useRef(false),
        oldestId = useRef<number | undefined>(undefined),
        newestPollId = useRef<number | undefined>(undefined);
    const showError = useCallback((err: unknown) => {
        if (!active.current) return;
        setError(errorMessage(err));
    }, []);
    const display = useCallback(
        async (source: Message): Promise<DisplayMessage> => {
            const cached = displayCache.current.get(source.id);
            if (cached) return { ...cached, source };
            const me = await currentUserId();
            const base = {
                id: String(source.id),
                isMine: source.sender.id === me,
                time: new Date(source.accepted_at).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                }),
                authorName: source.sender.name,
                source,
            };
            try {
                const content = await decryptMessage(source);
                const file = content.file;
                const result = {
                    ...base,
                    text: content.text,
                    file,
                    attachment: file
                        ? {
                              name: file.name,
                              size: formatBytes(file.size),
                              type: file.mimeType,
                          }
                        : undefined,
                };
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
        async (items: Message[]) => {
            const mapped = await Promise.all(items.map(display));
            if (!active.current) return;
            setMessages((previous) =>
                [
                    ...new Map(
                        [...previous, ...mapped].map((m) => [m.id, m]),
                    ).values(),
                ].sort((a, b) => b.source.id - a.source.id),
            );
            // Only acknowledge successfully opened messages while the conversation is visible.
            for (const m of mapped) {
                if (!active.current || AppState.currentState !== 'active')
                    return;
                if (
                    !m.isMine &&
                    !m.decryptError &&
                    !readIds.current.has(m.source.id)
                ) {
                    await api.receipt(m.source.id, true);
                    readIds.current.add(m.source.id);
                }
            }
        },
        [display],
    );
    useFocusEffect(
        useCallback(() => {
            active.current = true;
            setSending(sendLock.current);
            setOlder(loadLock.current);
            let stopped = false,
                polling = false;
            const refresh = async () => {
                if (
                    polling ||
                    AppState.currentState === 'background' ||
                    AppState.currentState === 'inactive'
                )
                    return;
                polling = true;
                try {
                    await initializeIdentity();
                    const c = await resolve();
                    if (stopped) return;
                    setConversation(c);
                    const page = await api.messages(c.id);
                    if (stopped) return;
                    const items = [...page.data];
                    let cursorPage = page;
                    // Catch up after backgrounding even if more than one page arrived.
                    while (
                        newestPollId.current &&
                        cursorPage.data.length === 30 &&
                        cursorPage.data.every(
                            (m) => m.id > newestPollId.current!,
                        ) &&
                        cursorPage.meta?.next_before_id
                    ) {
                        cursorPage = await api.messages(
                            c.id,
                            cursorPage.meta.next_before_id,
                        );
                        if (stopped) return;
                        items.push(...cursorPage.data);
                    }
                    await accept(items);
                    if (page.data[0]) newestPollId.current = page.data[0].id;
                    if (!oldestId.current) {
                        oldestId.current =
                            page.meta?.next_before_id ?? undefined;
                        setHasMore(page.data.length === 30);
                    }
                    if (!stopped) setError(null);
                } catch (err) {
                    if (!stopped) showError(err);
                } finally {
                    polling = false;
                    if (!stopped) setLoading(false);
                }
            };
            void refresh();
            const timer = setInterval(refresh, 4000);
            const subscription = AppState.addEventListener(
                'change',
                (state) => {
                    if (state === 'active') void refresh();
                },
            );
            return () => {
                active.current = false;
                stopped = true;
                clearInterval(timer);
                subscription.remove();
            };
        }, [resolve, accept, showError]),
    );
    const loadOlder = async () => {
        if (!conversation || loadLock.current || !hasMore) return;
        loadLock.current = true;
        setOlder(true);
        try {
            const page = await api.messages(conversation.id, oldestId.current);
            await accept(page.data);
            oldestId.current = page.meta?.next_before_id ?? undefined;
            setHasMore(page.data.length === 30);
        } catch (err) {
            showError(err);
        } finally {
            loadLock.current = false;
            if (active.current) setOlder(false);
        }
    };
    const send = async (withFile = false) => {
        if (!conversation || sendLock.current || (!withFile && !text.trim()))
            return;
        sendLock.current = true;
        setSending(true);
        setError(null);
        let file: FileMetadata | undefined,
            submitting = false;
        try {
            const selected = withFile ? await pickDocument() : null;
            if (withFile && !selected) return;
            // Re-read active participants so removed group members do not receive new keys.
            const current = await api.conversation(conversation.id);
            if (!current.group && current.participants.length === 0)
                throw new Error(
                    'O contato precisa reabrir a conversa para receber novas mensagens.',
                );
            if (selected)
                file = await uploadEncryptedFile(current.id, selected);
            const encrypted = await encryptMessage(
                { text: text.trim() || undefined, file },
                current.id,
                current.participants.map((p) => p.user_id),
            );
            submitting = true;
            const message = await api.sendMessage(
                current.id,
                encrypted,
                file ? [file.uploadId] : [],
            );
            if (active.current) {
                setText('');
                await accept([message]);
            }
        } catch (err) {
            // Ambiguous network failures after submission may already have consumed the upload.
            if (file && !submitting)
                await api.deleteUpload(file.uploadId).catch(() => undefined);
            if (active.current && err instanceof KeyChangedError) {
                const peer: PublicUser | undefined =
                    conversation.participants.find(
                        (p) => p.user_id === err.userId,
                    )?.user ?? undefined;
                navigation.navigate('CodeChanged', {
                    userId: String(err.userId),
                    name: peer?.name ?? `Usuário #${err.userId}`,
                    username: peer?.username ?? '',
                });
            }
            showError(err);
        } finally {
            sendLock.current = false;
            setSending(false);
        }
    };
    return (
        <ScreenTemplate scrollable={false}>
            <View style={styles.header}>
                <Button
                    title="Voltar"
                    variant="secondary"
                    onPress={() => navigation.goBack()}
                />
                <Label variant="subtitle" style={{ flex: 1 }}>
                    {title}
                </Label>
                <Button title="Info" variant="secondary" onPress={onInfo} />
            </View>
            <Label variant="caption" style={styles.banner}>
                🔒 Mensagens e arquivos cifrados no dispositivo
            </Label>
            <ErrorMessage message={error} />
            {loading && <ActivityIndicator />}
            <FlatList
                data={messages}
                keyExtractor={(m) => m.id}
                inverted
                contentContainerStyle={{ paddingVertical: 12 }}
                ListEmptyComponent={
                    !loading ? (
                        <Label>Nenhuma mensagem nesta conversa.</Label>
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
                renderItem={({ item }) => (
                    <View>
                        <MessageBubble
                            message={item}
                            onOpenAttachment={() => {
                                const attachment = item.source.attachments[0];
                                if (attachment && item.file)
                                    navigation.navigate('FileViewer', {
                                        fileName: item.file.name,
                                        fileSize: formatBytes(item.file.size),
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
                                        username: item.source.sender.username,
                                    })
                                }
                            />
                        )}
                    </View>
                )}
            />
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                style={[
                    styles.composer,
                    { paddingBottom: Math.max(spacing.sm, insets.bottom) },
                ]}
            >
                <Input
                    accessibilityLabel="Mensagem"
                    placeholder="Escreva uma mensagem"
                    multiline
                    value={text}
                    onChangeText={setText}
                    editable={!sending}
                    style={{ minHeight: 48, maxHeight: 120 }}
                />
                <View style={styles.composerActions}>
                    <Button
                        title="Anexar"
                        variant="secondary"
                        disabled={!conversation || loading || sending}
                        onPress={() => send(true)}
                    />
                    <Button
                        title="Enviar"
                        disabled={!conversation || loading || !text.trim()}
                        isLoading={sending}
                        onPress={() => send()}
                    />
                </View>
            </KeyboardAvoidingView>
        </ScreenTemplate>
    );
}
const styles = StyleSheet.create({
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        marginBottom: spacing.sm,
    },
    banner: { backgroundColor: colors.protection, padding: spacing.sm },
    composerActions: { flexDirection: 'row', gap: spacing.sm },
    composer: { gap: spacing.sm, paddingVertical: spacing.sm },
});
