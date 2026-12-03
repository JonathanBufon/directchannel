import { useNavigation } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../../components/atoms/Button';
import { IconButton } from '../../components/atoms/IconButton';
import { Label } from '../../components/atoms/Label';
import { SectionLabel } from '../../components/atoms/SectionLabel';
import { ConversationRow } from '../../components/molecules/ConversationRow';
import { FormField } from '../../components/molecules/FormField';
import { EmptyState } from '../../components/molecules/EmptyState';
import { RemoteState } from '../../components/molecules/RemoteState';
import { ScreenHeader } from '../../components/molecules/ScreenHeader';
import { SearchInput } from '../../components/molecules/SearchInput';
import { SecurityNotice } from '../../components/molecules/SecurityNotice';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { useRemote } from '../../hooks/useRemote';
import { api } from '../../services/api';
import { errorMessage } from '../../services/http';
import { colors, radii, spacing } from '../../theme';
import type { Conversation } from '../../types/api';
import { RootNavigationProp } from '../../types/navigation';

function conversationName(c: Conversation) {
    return (
        c.alias ||
        c.group?.name ||
        c.participants.find((p) => p.user)?.user?.name ||
        'Conta desativada'
    );
}
function formatTime(value?: string) {
    if (!value) return undefined;
    const date = new Date(value),
        today = new Date();
    if (Number.isNaN(date.getTime())) return undefined;
    if (date.toDateString() === today.toDateString())
        return date.toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
        });
    return date.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
    });
}
export const ConversationsScreen = () => {
    const navigation = useNavigation<RootNavigationProp>();
    const [page, setPage] = useState(1);
    const [renaming, setRenaming] = useState<number>();
    const [alias, setAlias] = useState('');
    const [busy, setBusy] = useState(false);
    const [query, setQuery] = useState('');
    const [filter, setFilter] = useState<'all' | 'direct' | 'group'>('all');
    const remote = useRemote(
        useCallback(() => api.conversations(page), [page]),
    );
    const conversations =
        remote.data?.data.filter(
            (c) =>
                (filter === 'all' ||
                    (filter === 'group' ? !!c.group : !c.group)) &&
                conversationName(c)
                    .toLocaleLowerCase('pt-BR')
                    .includes(query.trim().toLocaleLowerCase('pt-BR')),
        ) ?? [];
    const archive = (id: number) =>
        Alert.alert(
            'Arquivar conversa?',
            'Você deixará de receber mensagens até reabrir a conversa pela busca.',
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Arquivar',
                    onPress: async () => {
                        try {
                            await api.archive(id);
                            await remote.refresh();
                        } catch (err) {
                            Alert.alert('Erro', errorMessage(err));
                        }
                    },
                },
            ],
        );
    const open = (c: Conversation) => {
        const peer = c.participants.find((p) => p.user)?.user;
        if (c.group)
            navigation.navigate('GroupChat', {
                groupId: String(c.group.id),
                groupName: c.group.name,
                memberCount: c.participants.length + 1,
            });
        else if (peer)
            navigation.navigate('Chat', {
                conversationId: c.id,
                userId: String(peer.id),
                name: peer.name,
                username: peer.username,
            });
    };
    return (
        <ScreenTemplate scrollable={false}>
            <ScreenHeader
                title="Conversas"
                subtitle="DirectChannel"
                action={
                    <IconButton
                        icon="plus"
                        variant="primary"
                        label="Nova conversa"
                        onPress={() => navigation.navigate('SearchUsers')}
                    />
                }
            />
            <FlatList
                data={conversations}
                keyboardShouldPersistTaps="handled"
                keyExtractor={(c) => String(c.id)}
                showsVerticalScrollIndicator={false}
                refreshing={remote.loading}
                onRefresh={remote.refresh}
                contentContainerStyle={styles.list}
                ListHeaderComponent={
                    <>
                        <SecurityNotice />
                        <SearchInput
                            placeholder="Buscar nesta página de conversas"
                            value={query}
                            onChangeText={setQuery}
                        />
                        <View style={styles.chips}>
                            {(
                                [
                                    ['all', 'Todas'],
                                    ['direct', 'Diretas'],
                                    ['group', 'Grupos'],
                                ] as const
                            ).map(([key, label]) => (
                                <Pressable
                                    key={key}
                                    accessibilityRole="button"
                                    accessibilityState={{
                                        selected: filter === key,
                                    }}
                                    onPress={() => setFilter(key)}
                                    style={[
                                        styles.chip,
                                        filter === key && styles.activeChip,
                                    ]}
                                >
                                    <Label
                                        variant="caption"
                                        style={[
                                            styles.chipText,
                                            filter === key && styles.activeText,
                                        ]}
                                    >
                                        {label}
                                    </Label>
                                </Pressable>
                            ))}
                        </View>
                        <RemoteState {...remote} retry={remote.refresh} />
                        <SectionLabel>Recentes</SectionLabel>
                    </>
                }
                renderItem={({ item, index }) => (
                    <View
                        style={[
                            styles.item,
                            index === 0 && styles.first,
                            index === conversations.length - 1 && styles.last,
                        ]}
                    >
                        <ConversationRow
                            name={conversationName(item)}
                            group={!!item.group}
                            detail={
                                item.latest_message
                                    ? 'Mensagem protegida'
                                    : 'Comece uma conversa'
                            }
                            time={formatTime(item.latest_message?.accepted_at)}
                            onPress={() => open(item)}
                            onRename={() => {
                                if (busy) return;
                                setRenaming(item.id);
                                setAlias(item.alias ?? '');
                            }}
                            onArchive={
                                !item.group ? () => archive(item.id) : undefined
                            }
                            last={index === conversations.length - 1}
                        />
                        <View
                            style={
                                renaming === item.id
                                    ? styles.renameForm
                                    : undefined
                            }
                        >
                            {renaming === item.id && (
                                <>
                                    <FormField
                                        label="Nome da conversa (somente para você)"
                                        value={alias}
                                        onChangeText={setAlias}
                                        maxLength={100}
                                    />
                                    <Button
                                        title="Salvar nome da conversa"
                                        disabled={busy}
                                        onPress={async () => {
                                            setBusy(true);
                                            try {
                                                await api.updateConversation(
                                                    item.id,
                                                    alias.trim() || null,
                                                );
                                                setRenaming(undefined);
                                                await remote.refresh();
                                            } catch (error) {
                                                Alert.alert(
                                                    'Erro',
                                                    errorMessage(error),
                                                );
                                            } finally {
                                                setBusy(false);
                                            }
                                        }}
                                    />
                                    <Button
                                        title="Cancelar"
                                        variant="secondary"
                                        disabled={busy}
                                        onPress={() => setRenaming(undefined)}
                                    />
                                </>
                            )}
                        </View>
                    </View>
                )}
                ListEmptyComponent={
                    !remote.loading && !remote.error ? (
                        <EmptyState
                            title={
                                query || filter !== 'all'
                                    ? 'Nenhuma conversa encontrada'
                                    : 'Sua próxima conversa começa aqui'
                            }
                            description={
                                query || filter !== 'all'
                                    ? 'Tente outro nome ou filtro nesta página.'
                                    : 'Toque em + para encontrar alguém e conversar com privacidade.'
                            }
                        />
                    ) : undefined
                }
                ListFooterComponent={
                    <View style={styles.pagination}>
                        {page > 1 && (
                            <Button
                                title="Página anterior"
                                icon="back"
                                variant="secondary"
                                disabled={remote.loading}
                                onPress={() => setPage((p) => p - 1)}
                            />
                        )}
                        {!!remote.data?.links?.next && (
                            <Button
                                title="Próxima página"
                                icon="right"
                                variant="secondary"
                                disabled={remote.loading}
                                onPress={() => setPage((p) => p + 1)}
                            />
                        )}
                    </View>
                }
            />
        </ScreenTemplate>
    );
};
const styles = StyleSheet.create({
    list: { flexGrow: 1, paddingBottom: spacing.md },
    chips: { flexDirection: 'row', gap: spacing.sm, marginTop: 13 },
    chip: {
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radii.full,
        minHeight: 44,
        paddingHorizontal: 16,
        justifyContent: 'center',
    },
    activeChip: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    chipText: { fontWeight: '600' },
    activeText: { color: colors.surface },
    item: {
        backgroundColor: colors.surface,
        borderLeftWidth: 1,
        borderRightWidth: 1,
        borderColor: colors.border,
    },
    first: {
        borderTopWidth: 1,
        borderTopLeftRadius: radii.lg,
        borderTopRightRadius: radii.lg,
        overflow: 'hidden',
    },
    last: {
        borderBottomWidth: 1,
        borderBottomLeftRadius: radii.lg,
        borderBottomRightRadius: radii.lg,
        overflow: 'hidden',
    },
    renameForm: { padding: spacing.md, gap: spacing.sm },
    pagination: { gap: spacing.sm, marginTop: spacing.md },
});
