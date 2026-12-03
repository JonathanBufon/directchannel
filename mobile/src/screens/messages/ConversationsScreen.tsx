import React, { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { RootNavigationProp } from '../../types/navigation';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { Label } from '../../components/atoms/Label';
import { Button } from '../../components/atoms/Button';
import { ApiRow } from '../../components/molecules/ApiRow';
import { RemoteState } from '../../components/molecules/RemoteState';
import { FormField } from '../../components/molecules/FormField';
import { useRemote } from '../../hooks/useRemote';
import { api } from '../../services/api';
import { errorMessage } from '../../services/http';
export const ConversationsScreen = () => {
    const navigation = useNavigation<RootNavigationProp>();
    const [page, setPage] = useState(1);
    const [renaming, setRenaming] = useState<number>();
    const [alias, setAlias] = useState('');
    const [busy, setBusy] = useState(false);
    const remote = useRemote(
        useCallback(() => api.conversations(page), [page]),
    );
    const archive = (id: number) =>
        Alert.alert(
            'Arquivar conversa?',
            'Você deixará de receber mensagens até reabrir a conversa pela busca.',
            [
                { text: 'Cancelar' },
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
    return (
        <ScreenTemplate
            title="Conversas"
            subtitle="Mensagens cifradas no dispositivo"
        >
            <Button
                title="Nova conversa"
                onPress={() => navigation.navigate('SearchUsers')}
            />
            <RemoteState {...remote} retry={remote.refresh} />
            {!remote.loading &&
                !remote.error &&
                remote.data?.data.length === 0 && (
                    <Label>Nenhuma conversa ativa.</Label>
                )}
            {remote.data?.data.map((c) => {
                const peer = c.participants.find((p) => p.user)?.user;
                return (
                    <React.Fragment key={c.id}>
                        <ApiRow
                            title={
                                c.alias ||
                                c.group?.name ||
                                peer?.name ||
                                'Conta desativada'
                            }
                            detail={
                                c.latest_message
                                    ? `Última mensagem: ${new Date(c.latest_message.accepted_at).toLocaleString()}`
                                    : 'Nenhuma mensagem'
                            }
                            onPress={() => {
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
                            }}
                        />
                        <Button
                            title="Renomear para mim"
                            variant="secondary"
                            disabled={busy}
                            onPress={() => {
                                setRenaming(c.id);
                                setAlias(c.alias ?? '');
                            }}
                        />
                        {renaming === c.id && (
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
                                                c.id,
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
                        {!c.group && (
                            <Button
                                title="Arquivar"
                                variant="secondary"
                                onPress={() => archive(c.id)}
                            />
                        )}
                    </React.Fragment>
                );
            })}
            {page > 1 && (
                <Button
                    title="Página anterior"
                    variant="secondary"
                    disabled={remote.loading}
                    onPress={() => setPage((p) => p - 1)}
                />
            )}
            {!!remote.data?.links?.next && (
                <Button
                    title="Próxima página"
                    variant="secondary"
                    disabled={remote.loading}
                    onPress={() => setPage((p) => p + 1)}
                />
            )}
            <Button
                title="Atualizar"
                variant="secondary"
                disabled={remote.loading}
                onPress={remote.refresh}
            />
        </ScreenTemplate>
    );
};
