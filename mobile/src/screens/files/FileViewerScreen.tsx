import { useDialog } from '../../components/organisms/DialogProvider';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../components/atoms/Button';
import { Icon } from '../../components/atoms/Icon';
import { Label } from '../../components/atoms/Label';
import { FormField } from '../../components/molecules/FormField';
import { ErrorMessage } from '../../components/molecules/ErrorMessage';
import { RemoteState } from '../../components/molecules/RemoteState';
import { ScreenHeader } from '../../components/molecules/ScreenHeader';
import { SecurityNotice } from '../../components/molecules/SecurityNotice';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { useRemote } from '../../hooks/useRemote';
import { sessionScope } from '../../services/api';
import { decryptMessage, encryptMessage } from '../../services/crypto';
import { messageRecipientIds } from '../../services/envelope';
import { openEncryptedFile, formatBytes } from '../../services/files';
import { errorMessage } from '../../services/http';
import { colors, radii, spacing } from '../../theme';
import {
    FileViewerRouteProp,
    RootNavigationProp,
} from '../../types/navigation';
export const FileViewerScreen = () => {
    const dialog = useDialog();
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
        <ScreenTemplate>
            <ScreenHeader
                title="Arquivo protegido"
                onBack={busy ? undefined : () => navigation.goBack()}
            />
            <RemoteState {...remote} retry={remote.refresh} />
            <View style={styles.hero}>
                <View style={styles.heroIcon}>
                    <Icon name="lock" size={36} />
                </View>
                <Label variant="subtitle" style={styles.name}>
                    {file?.name ?? params.fileName}
                </Label>
                <Label variant="caption">
                    {file ? formatBytes(file.size) : params.fileSize} ·
                    Compartilhado em conversa privada
                </Label>
            </View>
            <SecurityNotice
                title="Abertura controlada"
                description="O arquivo só será aberto após sua confirmação."
            />
            <Label style={styles.note}>
                O arquivo será baixado e decifrado neste aparelho. Ao abrir em
                outro app, esse app terá acesso ao conteúdo.
            </Label>
            <ErrorMessage message={error} />
            <Button
                title="Baixar e abrir arquivo"
                icon="download"
                isLoading={busy}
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
                            dialog.alert(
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
                title="Agora não"
                variant="secondary"
                style={{ marginTop: spacing.sm }}
                disabled={busy}
                onPress={() => navigation.goBack()}
            />
        </ScreenTemplate>
    );
};

const styles = StyleSheet.create({
    hero: { alignItems: 'center', paddingVertical: 24, gap: 8 },
    heroIcon: {
        width: 80,
        height: 80,
        borderRadius: radii.xl,
        backgroundColor: colors.protection,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 8,
    },
    name: { textAlign: 'center' },
    note: {
        color: colors.textSecondary,
        marginBottom: spacing.lg,
        fontSize: 13,
        lineHeight: 20,
    },
});
