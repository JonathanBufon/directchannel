import React, { useState } from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';
import {
    FileViewerRouteProp,
    RootNavigationProp,
} from '../../types/navigation';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { Button } from '../../components/atoms/Button';
import { Label } from '../../components/atoms/Label';
import { ErrorMessage } from '../../components/molecules/ErrorMessage';
import { openEncryptedFile } from '../../services/files';
import { errorMessage } from '../../services/http';
export const FileViewerScreen = () => {
    const navigation = useNavigation<RootNavigationProp>(),
        { params } = useRoute<FileViewerRouteProp>();
    const [busy, setBusy] = useState(false),
        [error, setError] = useState<string | null>(null);
    const open = async () => {
        if (!params.attachmentId || !params.metadata) return;
        setBusy(true);
        setError(null);
        try {
            await openEncryptedFile(params.attachmentId, params.metadata);
        } catch (err) {
            setError(errorMessage(err));
        } finally {
            setBusy(false);
        }
    };
    return (
        <ScreenTemplate title={params.fileName} subtitle={params.fileSize}>
            <Label>
                O arquivo será baixado e decifrado neste aparelho. Ao abrir em
                outro app, esse app terá acesso ao conteúdo.
            </Label>
            <ErrorMessage message={error} />
            <Button
                title="Baixar e abrir arquivo"
                disabled={!params.attachmentId || !params.metadata}
                isLoading={busy}
                onPress={open}
            />
            <Button
                title="Voltar"
                variant="secondary"
                disabled={busy}
                onPress={() => navigation.goBack()}
            />
        </ScreenTemplate>
    );
};
