import { useDialog } from '../../components/organisms/DialogProvider';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../components/atoms/Button';
import { Icon } from '../../components/atoms/Icon';
import { Label } from '../../components/atoms/Label';
import { ErrorMessage } from '../../components/molecules/ErrorMessage';
import { RemoteState } from '../../components/molecules/RemoteState';
import { ScreenHeader } from '../../components/molecules/ScreenHeader';
import { SecurityNotice } from '../../components/molecules/SecurityNotice';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ImagePreviewModal } from '../../components/organisms/ImagePreviewModal';
import { useScreenActivity } from '../../hooks/useScreenActivity';
import { useRemote } from '../../hooks/useRemote';
import { sessionScope } from '../../services/api';
import { decryptMessage, encryptMessage } from '../../services/crypto';
import { messageRecipientIds } from '../../services/envelope';
import {
    openEncryptedFile,
    formatBytes,
    isPreviewableImage,
    prepareImagePreview,
    type PreparedImage,
} from '../../services/files';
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
    const activity = useScreenActivity();
    const insets = useSafeAreaInsets();
    const operationLock = useRef<symbol | undefined>(undefined);
    const preview = useRef<PreparedImage | undefined>(undefined);
    const [previewUri, setPreviewUri] = useState<string>();
    const closePreview = useCallback(() => {
        const current = preview.current;
        preview.current = undefined;
        setPreviewUri(undefined);
        void current?.dispose().catch(() => undefined);
    }, []);
    useFocusEffect(
        useCallback(() => {
            operationLock.current = undefined;
            setBusy(false);
            return closePreview;
        }, [closePreview]),
    );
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
        if (remote.error) closePreview();
    }, [remote.error, closePreview]);

    const act = async (
        operation: 'open' | 'preview' | 'rename' | 'delete',
        name?: string,
    ) => {
        const current = remote.data;
        const ticket = activity.current;
        if (
            operationLock.current ||
            busy ||
            !current ||
            !params.attachmentId ||
            !ticket?.isCurrent()
        )
            return;
        const running = Symbol();
        operationLock.current = running;
        setBusy(true);
        setError(null);
        try {
            const scope = await sessionScope(ticket.signal);
            if (operation === 'preview') {
                const prepared = await prepareImagePreview(
                    params.attachmentId,
                    current.file,
                    scope,
                );
                if (!ticket.isCurrent()) {
                    await prepared.dispose();
                    return;
                }
                closePreview();
                preview.current = prepared;
                setPreviewUri(prepared.uri);
            } else if (operation === 'open') {
                await openEncryptedFile(
                    params.attachmentId,
                    current.file,
                    scope,
                );
            } else {
                if (operation === 'delete') {
                    await scope.api.deleteAttachment(
                        params.attachmentId,
                        current.message.revision ?? 1,
                    );
                    navigation.goBack();
                } else {
                    if (!name?.trim())
                        throw new Error('Informe um nome para o arquivo.');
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
            if (ticket.isCurrent()) {
                if (operation === 'rename') throw err;
                setError(errorMessage(err));
            }
        } finally {
            if (operationLock.current === running) {
                operationLock.current = undefined;
                if (ticket.isCurrent()) setBusy(false);
            }
        }
    };
    return (
        <ScreenTemplate
            contentContainerStyle={{
                paddingBottom: Math.max(spacing.lg, insets.bottom + spacing.md),
            }}
        >
            <ImagePreviewModal
                uri={previewUri}
                name={file?.name ?? params.fileName}
                onClose={closePreview}
            />
            <ScreenHeader
                title="Arquivo protegido"
                onBack={() => navigation.goBack()}
                backDisabled={busy}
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
                description="O arquivo é decifrado neste aparelho quando você escolhe visualizar ou abrir."
            />
            <Label style={styles.note}>
                O arquivo será baixado e decifrado neste aparelho. Ao abrir em
                outro app, esse app terá acesso ao conteúdo.
            </Label>
            <ErrorMessage message={error} />
            <View style={styles.actions}>
                {file && isPreviewableImage(file) && (
                    <Button
                        title="Pré-visualizar imagem"
                        icon="search"
                        isLoading={busy}
                        disabled={busy || !!remote.error}
                        onPress={() => act('preview')}
                    />
                )}
                <Button
                    title="Baixar e abrir arquivo"
                    variant="secondary"
                    icon="download"
                    isLoading={busy}
                    disabled={!file || busy || !!remote.error}
                    onPress={() => act('open')}
                />
            </View>
            {remote.data?.owner && !remote.error && (
                <View style={styles.actions}>
                    <Button
                        title="Renomear arquivo"
                        variant="secondary"
                        icon="edit"
                        disabled={busy}
                        onPress={() =>
                            dialog.prompt(
                                'Renomear arquivo',
                                'O nome será atualizado para os participantes da conversa.',
                                {
                                    label: 'Nome do arquivo',
                                    initialValue: file?.name ?? '',
                                    maxLength: 255,
                                    onSubmit: async (name) => {
                                        if (!name.trim())
                                            throw new Error(
                                                'Informe um nome para o arquivo.',
                                            );
                                        await act('rename', name);
                                    },
                                },
                            )
                        }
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
                </View>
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
    actions: { gap: spacing.sm, marginBottom: spacing.md },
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
