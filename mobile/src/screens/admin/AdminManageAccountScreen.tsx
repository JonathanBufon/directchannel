import { useDialog } from '../../components/organisms/DialogProvider';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { Button } from '../../components/atoms/Button';
import { Label } from '../../components/atoms/Label';
import { ErrorMessage } from '../../components/molecules/ErrorMessage';
import { FormField } from '../../components/molecules/FormField';
import { RemoteState } from '../../components/molecules/RemoteState';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { useRemote } from '../../hooks/useRemote';
import { api } from '../../services/api';
import { errorMessage } from '../../services/http';
import {
    AdminManageAccountRouteProp,
    RootNavigationProp,
} from '../../types/navigation';
export const AdminManageAccountScreen = () => {
    const dialog = useDialog();
    const navigation = useNavigation<RootNavigationProp>(),
        { params } = useRoute<AdminManageAccountRouteProp>();
    const remote = useRemote(
        useCallback(() => api.adminUser(params.userId), [params.userId]),
    );
    const [reason, setReason] = useState(''),
        [busy, setBusy] = useState(false),
        [error, setError] = useState<string | null>(null);
    const change = async () => {
        setBusy(true);
        setError(null);
        try {
            if (remote.data?.is_blocked)
                await api.unblockAccount(params.userId);
            else await api.blockAccount(params.userId, reason.trim());
            await remote.refresh();
        } catch (err) {
            setError(errorMessage(err));
        } finally {
            setBusy(false);
        }
    };
    const u = remote.data;
    return (
        <ScreenTemplate
            title="Gerenciar conta"
            onBack={() => navigation.goBack()}
        >
            <RemoteState {...remote} retry={remote.refresh} />
            {u && (
                <>
                    <Label variant="subtitle">{u.name}</Label>
                    <Label>@{u.username}</Label>
                    <Label>{u.email}</Label>
                    <Label>Estado: {u.status}</Label>
                    {!u.is_blocked && (
                        <FormField
                            label="Motivo do bloqueio"
                            value={reason}
                            onChangeText={setReason}
                            multiline
                            maxLength={2000}
                        />
                    )}
                    <ErrorMessage message={error} />
                    <Button
                        title={
                            u.is_blocked
                                ? 'Desbloquear conta'
                                : 'Bloquear conta'
                        }
                        variant={u.is_blocked ? 'primary' : 'danger'}
                        disabled={!u.is_blocked && !reason.trim()}
                        isLoading={busy}
                        onPress={() =>
                            dialog.alert(
                                'Confirmar alteração?',
                                u.is_blocked
                                    ? 'A conta poderá voltar a entrar.'
                                    : 'A conta não poderá iniciar novos acessos.',
                                [
                                    { text: 'Cancelar' },
                                    { text: 'Confirmar', onPress: change },
                                ],
                            )
                        }
                    />
                </>
            )}
        </ScreenTemplate>
    );
};
