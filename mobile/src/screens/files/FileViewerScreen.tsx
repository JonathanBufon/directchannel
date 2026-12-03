import React, { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import {
    FileViewerRouteProp,
    RootNavigationProp,
} from '../../types/navigation';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { Button } from '../../components/atoms/Button';
import { Label } from '../../components/atoms/Label';
import { FormField } from '../../components/molecules/FormField';
import { ErrorMessage } from '../../components/molecules/ErrorMessage';
import { RemoteState } from '../../components/molecules/RemoteState';
import { openEncryptedFile, formatBytes } from '../../services/files';
import { errorMessage } from '../../services/http';
import { sessionScope } from '../../services/api';
import { decryptMessage, encryptMessage } from '../../services/crypto';
import { messageRecipientIds } from '../../services/envelope';
import { useRemote } from '../../hooks/useRemote';

export const FileViewerScreen = () => {
    const navigation = useNavigation<RootNavigationProp>();
    const { params } = useRoute<FileViewerRouteProp>();
    const [busy, setBusy] = useState(false);
    const [name, setName] = useState('');
    const [error, setError] = useState<string | null>(null);
    const remote = useRemote(
        useCallback(async () => {
            if (!params.attachmentId)
                throw new Error('Arquivo não encontrado.');
            const scope = await sessionScope();
            const attachment = await scope.api.attachment(params.attachmentId);
            const message = await scope.api.message(attachment.message_id);
            const content = await decryptMessage(message, scope);
            if (
                !content.file ||
                !message.attachments.some(
                    (file) => file.id === params.attachmentId,
                )
            )
                throw new Error('O anexo não está mais disponível.');
            await scope.assertCurrent();
            return {
                message,
                content,
                file: content.file,
                owner: message.sender.id === scope.userId,
            };
        }, [params.attachmentId]),
    );
    const file = remote.data?.file;
    useEffect(() => {
        if (file) setName(file.name);
    }, [file?.name]);

    const act = async (operation: 'open' | 'rename' | 'delete') => {
        const current = remote.data;
        if (busy || !current || !params.attachmentId) return;
        setBusy(true);
        setError(null);
        try {
            if (operation === 'open') {
                await openEncryptedFile(params.attachmentId, current.file);
            } else {
                const scope = await sessionScope();
                if (operation === 'delete') {
                    await scope.api.deleteAttachment(
                        params.attachmentId,
                        current.message.revision ?? 1,
                    );
                    navigation.goBack();
                } else {
                    const encrypted = await encryptMessage(
                        {
                            ...current.content,
                            file: { ...current.file, name: name.trim() },
                        },
                        current.message.conversation_id,
                        messageRecipientIds(current.message.encrypted_body),
                        scope,
                    );
                    await scope.api.updateAttachment(
                        params.attachmentId,
                        encrypted,
                        current.message.revision ?? 1,
                    );
                    await remote.refresh();
                }
            }
        } catch (err) {
            setError(errorMessage(err));
        } finally {
            setBusy(false);
        }
    };
    return (
        <ScreenTemplate
            title={file?.name ?? params.fileName}
            subtitle={file ? formatBytes(file.size) : params.fileSize}
        >
            <RemoteState {...remote} retry={remote.refresh} />
            <Label>
                O arquivo será baixado e decifrado neste aparelho. Ao abrir em
                outro app, esse app terá acesso ao conteúdo.
            </Label>
            <ErrorMessage message={error} />
            <Button
                title="Baixar e abrir arquivo"
                disabled={!file || busy || !!remote.error}
                onPress={() => act('open')}
            />
            {remote.data?.owner && !remote.error && (
                <>
                    <FormField
                        label="Nome do arquivo"
                        value={name}
                        onChangeText={setName}
                        maxLength={255}
                    />
                    <Button
                        title="Salvar nome do arquivo"
                        disabled={
                            busy || !name.trim() || name.trim() === file?.name
                        }
                        onPress={() => act('rename')}
                    />
                    <Button
                        title="Excluir anexo"
                        variant="danger"
                        disabled={busy}
                        onPress={() =>
                            Alert.alert(
                                'Excluir anexo?',
                                'O arquivo deixará de estar disponível para os participantes.',
                                [
                                    { text: 'Cancelar', style: 'cancel' },
                                    {
                                        text: 'Excluir',
                                        style: 'destructive',
                                        onPress: () => act('delete'),
                                    },
                                ],
                            )
                        }
                    />
                </>
            )}
            <Button
                title="Voltar"
                variant="secondary"
                disabled={busy}
                onPress={() => navigation.goBack()}
            />
        </ScreenTemplate>
    );
};
