import { useNavigation } from '@react-navigation/native';
import { useCallback } from 'react';
import { Label } from '../../components/atoms/Label';
import { ApiRow } from '../../components/molecules/ApiRow';
import { RemoteState } from '../../components/molecules/RemoteState';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { useRemote } from '../../hooks/useRemote';
import { api } from '../../services/api';
import { formatBytes } from '../../services/files';
import { RootNavigationProp } from '../../types/navigation';
export const AdminSettingsScreen = () => {
    const navigation = useNavigation<RootNavigationProp>();
    const remote = useRemote(useCallback(() => api.settings(), []));
    return (
        <ScreenTemplate
            title="Configurações"
            onBack={() => navigation.goBack()}
        >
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
