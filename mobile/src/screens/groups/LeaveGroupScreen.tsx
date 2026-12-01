import React, { useCallback, useState } from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';
import {
    LeaveGroupRouteProp,
    RootNavigationProp,
} from '../../types/navigation';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { Button } from '../../components/atoms/Button';
import { Label } from '../../components/atoms/Label';
import { ApiRow } from '../../components/molecules/ApiRow';
import { ErrorMessage } from '../../components/molecules/ErrorMessage';
import { RemoteState } from '../../components/molecules/RemoteState';
import { api } from '../../services/api';
import { currentUserId } from '../../services/crypto';
import { errorMessage } from '../../services/http';
import { useRemote } from '../../hooks/useRemote';
export const LeaveGroupScreen = () => {
    const navigation = useNavigation<RootNavigationProp>(),
        { params } = useRoute<LeaveGroupRouteProp>();
    const remote = useRemote(
        useCallback(
            async () => ({
                group: await api.group(params.groupId),
                me: await currentUserId(),
            }),
            [params.groupId],
        ),
    );
    const [successor, setSuccessor] = useState<number>(),
        [busy, setBusy] = useState(false),
        [error, setError] = useState<string | null>(null);
    const leave = async () => {
        setBusy(true);
        setError(null);
        try {
            await api.leaveGroup(Number(params.groupId), successor);
            navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
        } catch (err) {
            setError(errorMessage(err));
        } finally {
            setBusy(false);
        }
    };
    const g = remote.data?.group,
        me = remote.data?.me;
    const needsSuccessor =
        g?.is_responsible &&
        g.members.filter((m) => m.is_responsible).length === 1 &&
        g.member_count > 1;
    return (
        <ScreenTemplate title={`Sair de ${params.groupName}?`}>
            <RemoteState {...remote} retry={remote.refresh} />
            <Label>Você deixará de receber mensagens deste grupo.</Label>
            {needsSuccessor && (
                <>
                    <Label>Escolha quem assumirá a responsabilidade:</Label>
                    {g.members
                        .filter((m) => m.id !== me)
                        .map((m) => (
                            <ApiRow
                                key={m.id}
                                title={`${successor === m.id ? '✓ ' : ''}${m.name}`}
                                onPress={() => setSuccessor(m.id)}
                            />
                        ))}
                </>
            )}
            <ErrorMessage message={error} />
            <Button
                title="Sair do grupo"
                variant="danger"
                disabled={!g || (!!needsSuccessor && !successor)}
                isLoading={busy}
                onPress={leave}
            />
            <Button
                title="Cancelar"
                variant="secondary"
                disabled={busy}
                onPress={() => navigation.goBack()}
            />
        </ScreenTemplate>
    );
};
