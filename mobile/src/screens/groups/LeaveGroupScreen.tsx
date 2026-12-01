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
import { departureMode, departGroup } from '../../services/groups';
import { api, sessionScope } from '../../services/api';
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
            if (!remote.data) return;
            const scope = await sessionScope();
            const current = await scope.api.group(params.groupId);
            await departGroup(scope.api, current, successor);
            navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
        } catch (err) {
            setError(errorMessage(err));
        } finally {
            setBusy(false);
        }
    };
    const g = remote.data?.group,
        me = remote.data?.me;
    const mode = g ? departureMode(g) : 'leave';
    const needsSuccessor = mode === 'transfer';
    return (
        <ScreenTemplate title={`Sair de ${params.groupName}?`}>
            <RemoteState {...remote} retry={remote.refresh} />
            <Label>
                {mode === 'close'
                    ? 'Você é o único participante. Para sair, encerre este grupo.'
                    : 'Você deixará de receber mensagens deste grupo.'}
            </Label>
            {needsSuccessor && (
                <>
                    <Label>Escolha quem assumirá a responsabilidade:</Label>
                    {g?.members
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
                title={mode === 'close' ? 'Encerrar grupo' : 'Sair do grupo'}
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
