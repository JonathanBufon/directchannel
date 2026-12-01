import React, { useCallback } from 'react';
import { useNavigation } from '@react-navigation/native';
import { RootNavigationProp } from '../../types/navigation';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { Button } from '../../components/atoms/Button';
import { Label } from '../../components/atoms/Label';
import { ApiRow } from '../../components/molecules/ApiRow';
import { RemoteState } from '../../components/molecules/RemoteState';
import { api } from '../../services/api';
import { useRemote } from '../../hooks/useRemote';
import { formatBytes } from '../../services/files';
export const AdminSettingsScreen = () => {
    const navigation = useNavigation<RootNavigationProp>();
    const remote = useRemote(useCallback(() => api.settings(), []));
    return (
        <ScreenTemplate title="Configurações">
            <Button
                title="Voltar"
                variant="secondary"
                onPress={() => navigation.goBack()}
            />
            <RemoteState {...remote} retry={remote.refresh} />
            {remote.data && (
                <>
                    <ApiRow
                        title="Tamanho máximo de upload"
                        detail={formatBytes(remote.data.max_upload_bytes)}
                    />
                    <ApiRow
                        title="Retenção de logs"
                        detail={`${remote.data.log_retention_days} dias`}
                    />
                    <Label variant="caption">
                        Parâmetros definidos no servidor, disponíveis para
                        consulta.
                    </Label>
                </>
            )}
        </ScreenTemplate>
    );
};
