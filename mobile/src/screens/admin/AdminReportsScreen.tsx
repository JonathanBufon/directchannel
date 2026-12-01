import React, { useCallback, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { RootNavigationProp } from '../../types/navigation';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { Button } from '../../components/atoms/Button';
import { Label } from '../../components/atoms/Label';
import { ApiRow } from '../../components/molecules/ApiRow';
import { RemoteState } from '../../components/molecules/RemoteState';
import { api } from '../../services/api';
import { useRemote } from '../../hooks/useRemote';
export const AdminReportsScreen = () => {
    const navigation = useNavigation<RootNavigationProp>();
    const [status, setStatus] = useState(''),
        [page, setPage] = useState(1);
    const remote = useRemote(
        useCallback(() => api.adminReports(status, page), [status, page]),
    );
    return (
        <ScreenTemplate title="Denúncias">
            <Button
                title="Voltar"
                variant="secondary"
                onPress={() => navigation.goBack()}
            />
            {['', 'recebida', 'concluida'].map((s) => (
                <Button
                    key={s}
                    title={`${status === s ? '✓ ' : ''}${s || 'Todas'}`}
                    variant="secondary"
                    onPress={() => {
                        setStatus(s);
                        setPage(1);
                    }}
                />
            ))}
            <RemoteState {...remote} retry={remote.refresh} />
            {remote.data?.data.map((r) => (
                <ApiRow
                    key={r.id}
                    title={`Denúncia #${r.id} · Conta #${r.reported_user_id}`}
                    detail={`${r.reason} · ${r.status}`}
                    onPress={() =>
                        navigation.navigate('AdminReviewReport', {
                            reportId: String(r.id),
                            reportedUser: String(r.reported_user_id),
                            category: r.reason,
                            status:
                                r.status === 'recebida'
                                    ? 'Pendente'
                                    : 'Analisado',
                        })
                    }
                />
            ))}
            {!remote.loading && !remote.error && !remote.data?.data.length && (
                <Label>Nenhuma denúncia encontrada.</Label>
            )}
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
        </ScreenTemplate>
    );
};
