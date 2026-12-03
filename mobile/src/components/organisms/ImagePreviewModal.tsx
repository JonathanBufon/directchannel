import { useState } from 'react';
import {
    ActivityIndicator,
    Image,
    Modal,
    StyleSheet,
    View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { colors, radii, spacing } from '../../theme';
import { Button } from '../atoms/Button';
import { ErrorMessage } from '../molecules/ErrorMessage';
import { ScreenHeader } from '../molecules/ScreenHeader';

export function ImagePreviewModal({
    uri,
    name,
    onClose,
}: {
    uri?: string;
    name: string;
    onClose(): void;
}) {
    return (
        <Modal
            visible={!!uri}
            presentationStyle="fullScreen"
            animationType="fade"
            onRequestClose={onClose}
        >
            {uri && (
                <SafeAreaProvider key={uri}>
                    <PreviewContent
                        uri={uri}
                        name={name}
                        onClose={onClose}
                    />
                </SafeAreaProvider>
            )}
        </Modal>
    );
}
function PreviewContent({
    uri,
    name,
    onClose,
}: {
    uri: string;
    name: string;
    onClose(): void;
}) {
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    return (
        <SafeAreaView style={styles.screen}>
            <View style={styles.header}>
                <ScreenHeader
                    title="Prévia da imagem"
                    subtitle={name}
                    onBack={onClose}
                />
            </View>
            <View style={styles.image}>
                {uri && (
                    <Image
                        accessibilityLabel={`Prévia de ${name}`}
                        source={{ uri }}
                        resizeMode="contain"
                        style={styles.content}
                        onLoad={() => setLoading(false)}
                        onError={() => {
                            setLoading(false);
                            setError(
                                'Não foi possível mostrar esta imagem neste aparelho. Você pode abrir o arquivo em outro aplicativo.',
                            );
                        }}
                    />
                )}
                {loading && !error && (
                    <View pointerEvents="none" style={styles.loading}>
                        <ActivityIndicator
                            color={colors.primary}
                            accessibilityLabel="Carregando imagem"
                        />
                    </View>
                )}
            </View>
            {!!error && (
                <View style={styles.header}>
                    <ErrorMessage message={error} />
                </View>
            )}
            <View style={styles.footer}>
                <Button
                    title="Fechar prévia"
                    icon="close"
                    onPress={onClose}
                />
            </View>
        </SafeAreaView>
    );
}
const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: { paddingHorizontal: spacing.md, paddingTop: spacing.md },
    footer: { paddingHorizontal: spacing.md, paddingBottom: spacing.md },
    image: {
        flex: 1,
        margin: spacing.md,
        borderRadius: radii.lg,
        overflow: 'hidden',
        backgroundColor: colors.surface,
    },
    content: { width: '100%', height: '100%' },
    loading: {
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        justifyContent: 'center',
        alignItems: 'center',
    },
});
