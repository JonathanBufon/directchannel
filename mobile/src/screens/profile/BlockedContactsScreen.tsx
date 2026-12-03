import { useDialog } from '../../components/organisms/DialogProvider';
import { useNavigation } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { Avatar } from '../../components/atoms/Avatar';
import { Button } from '../../components/atoms/Button';
import { ApiRow } from '../../components/molecules/ApiRow';
import { EmptyState } from '../../components/molecules/EmptyState';
import { RemoteState } from '../../components/molecules/RemoteState';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { useRemote } from '../../hooks/useRemote';
import { api } from '../../services/api';
import { errorMessage } from '../../services/http';
import { RootNavigationProp } from '../../types/navigation';
export const BlockedContactsScreen = () => {
    const dialog = useDialog();
    const navigation = useNavigation<RootNavigationProp>();
    const [page, setPage] = useState(1),
        [busy, setBusy] = useState(false);
    const remote = useRemote(useCallback(() => api.blocks(page), [page]));
    const unblock = (id: number) =>
        dialog.alert(
            'Desbloquear contato?',
            'O contato poderá voltar a interagir com você.',
            [
                { text: 'Cancelar' },
                {
                    text: 'Desbloquear',
                    onPress: async () => {
                        setBusy(true);
                        try {
                            await api.unblock(id);
                            await remote.refresh();
                        } catch (error) {
                            dialog.alert('Erro', errorMessage(error));
                        } finally {
                            setBusy(false);
                        }
                    },
                },
            ],
        );
    return (
        <ScreenTemplate
            title="Contatos bloqueados"
            onBack={() => navigation.goBack()}
        >
            <RemoteState {...remote} retry={remote.refresh} />
            {remote.data?.data.map((u) => (
                <React.Fragment key={u.id}>
                    <ApiRow
                        title={u.name}
                        detail={`@${u.username}`}
                        leading={<Avatar name={u.name} size={42} />}
                    />
                    <Button
                        title="Desbloquear"
                        variant="secondary"
                        disabled={busy}
                        onPress={() => unblock(u.id)}
                    />
                </React.Fragment>
            ))}
            {!remote.loading && !remote.error && !remote.data?.data.length && (
                <EmptyState
                    icon="shield"
                    title="Nenhum contato bloqueado"
                    description="Você pode gerenciar os bloqueios por aqui."
                />
            )}
            {page > 1 && (
                <Button
                    title="Página anterior"
                    variant="secondary"
                    onPress={() => setPage((p) => p - 1)}
                />
            )}
            {!!remote.data?.links?.next && (
                <Button
                    title="Próxima página"
                    variant="secondary"
                    onPress={() => setPage((p) => p + 1)}
                />
            )}
        </ScreenTemplate>
    );
};
