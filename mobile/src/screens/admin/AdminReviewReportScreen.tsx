import React, { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import {
    AdminReviewReportRouteProp,
    RootNavigationProp,
} from '../../types/navigation';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { Button } from '../../components/atoms/Button';
import { Label } from '../../components/atoms/Label';
import { FormField } from '../../components/molecules/FormField';
import { ErrorMessage } from '../../components/molecules/ErrorMessage';
import { RemoteState } from '../../components/molecules/RemoteState';
import { api } from '../../services/api';
import { errorMessage } from '../../services/http';
import { useRemote } from '../../hooks/useRemote';
export const AdminReviewReportScreen = () => {
    const navigation = useNavigation<RootNavigationProp>(),
        { params } = useRoute<AdminReviewReportRouteProp>();
    const remote = useRemote(
        useCallback(() => api.adminReport(params.reportId), [params.reportId]),
    );
    const [decision, setDecision] = useState(''),
        [busy, setBusy] = useState(false),
        [error, setError] = useState<string | null>(null);
    const act = async (archive = false) => {
        setBusy(true);
        setError(null);
        try {
            if (archive) {
                await api.archiveReport(params.reportId);
                navigation.goBack();
            } else {
                await api.concludeReport(params.reportId, decision.trim());
                await remote.refresh();
            }
        } catch (err) {
            setError(errorMessage(err));
        } finally {
            setBusy(false);
        }
    };
    const r = remote.data;
    return (
        <ScreenTemplate title={`Denúncia #${params.reportId}`}>
            <Button
                title="Voltar"
                variant="secondary"
                onPress={() => navigation.goBack()}
            />
            <RemoteState {...remote} retry={remote.refresh} />
            {r && (
                <>
                    <Label>Conta denunciada: #{r.reported_user_id}</Label>
                    <Label>Motivo: {r.reason}</Label>
                    <Label>{r.narrative || 'Sem descrição adicional.'}</Label>
                    <Label>Estado: {r.status}</Label>
                    {r.status === 'recebida' ? (
                        <>
                            <FormField
                                label="Decisão"
                                value={decision}
                                onChangeText={setDecision}
                                multiline
                                maxLength={2000}
                            />
                            <Button
                                title="Concluir análise"
                                disabled={!decision.trim()}
                                isLoading={busy}
                                onPress={() => act()}
                            />
                        </>
                    ) : (
                        <Label>Decisão: {r.decision}</Label>
                    )}
                    <ErrorMessage message={error} />
                    <Button
                        title="Arquivar denúncia"
                        variant="danger"
                        disabled={busy}
                        onPress={() =>
                            Alert.alert(
                                'Arquivar denúncia?',
                                'Ela será removida da lista de denúncias.',
                                [
                                    { text: 'Cancelar' },
                                    {
                                        text: 'Arquivar',
                                        style: 'destructive',
                                        onPress: () => act(true),
                                    },
                                ],
                            )
                        }
                    />
                </>
            )}
        </ScreenTemplate>
    );
};
