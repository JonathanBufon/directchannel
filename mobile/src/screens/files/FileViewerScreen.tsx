import { useNavigation, useRoute } from '@react-navigation/native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../components/atoms/Button';
import { Icon } from '../../components/atoms/Icon';
import { Label } from '../../components/atoms/Label';
import { ErrorMessage } from '../../components/molecules/ErrorMessage';
import { ScreenHeader } from '../../components/molecules/ScreenHeader';
import { SecurityNotice } from '../../components/molecules/SecurityNotice';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { openEncryptedFile } from '../../services/files';
import { errorMessage } from '../../services/http';
import { colors, radii, spacing } from '../../theme';
import {
    FileViewerRouteProp,
    RootNavigationProp,
} from '../../types/navigation';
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
        <ScreenTemplate>
            <ScreenHeader
                title="Arquivo protegido"
                onBack={busy ? undefined : () => navigation.goBack()}
            />
            <View style={styles.hero}>
                <View style={styles.heroIcon}>
                    <Icon name="lock" size={36} />
                </View>
                <Label variant="subtitle" style={styles.name}>
                    {params.fileName}
                </Label>
                <Label variant="caption">
                    {params.fileSize} · Compartilhado em conversa privada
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
                disabled={!params.attachmentId || !params.metadata}
                isLoading={busy}
                onPress={open}
            />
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
