import { Icon } from '../../components/atoms/Icon';
import { ScreenHeader } from '../../components/molecules/ScreenHeader';
// mobile/src/screens/reports/ReportSentScreen.tsx
import { useNavigation, useRoute } from '@react-navigation/native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../../components/atoms/Button';
import { Label } from '../../components/atoms/Label';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { colors, radii, spacing } from '../../theme';
import {
    ReportSentRouteProp,
    RootNavigationProp,
} from '../../types/navigation';

export const ReportSentScreen: React.FC = () => {
    const navigation = useNavigation<RootNavigationProp>();
    const route = useRoute<ReportSentRouteProp>();
    const { userId, contactName } = route.params;

    return (
        <ScreenTemplate scrollable>
            {/* Cabeçalho */}
            <ScreenHeader
                title="Denúncia enviada"
                onBack={() => navigation.goBack()}
            />

            {/* Card de Confirmação Segura */}
            <View style={styles.card}>
                <View style={styles.badge}>
                    <Icon name="check" size={34} />
                </View>

                <Label variant="title" style={styles.title}>
                    Recebemos sua denúncia
                </Label>
                <Label variant="body" style={styles.subtitle}>
                    A equipe avaliará o relato enviado. Suas conversas não foram
                    encaminhadas.
                </Label>

                {/* Voltar ao Contato */}
                <Button
                    title="Voltar ao contato"
                    variant="primary"
                    onPress={() => navigation.goBack()}
                    style={styles.actionButton}
                />

                {/* Bloquear Também (Encaminha para T21) */}
                <Pressable
                    onPress={() =>
                        navigation.replace('BlockContact', {
                            userId,
                            name: contactName,
                        })
                    }
                    style={styles.blockLink}
                >
                    <Label variant="body" style={styles.blockText}>
                        Bloquear também
                    </Label>
                </Pressable>
            </View>
        </ScreenTemplate>
    );
};

const styles = StyleSheet.create({
    card: {
        backgroundColor: colors.surface,
        padding: spacing.xl,
        borderRadius: radii.md,
        borderWidth: 1,
        borderColor: colors.border,
        alignItems: 'center',
        marginTop: spacing.md,
    },
    badge: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: colors.protection,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.md,
    },
    title: {
        fontWeight: '700',
        color: colors.text,
        marginBottom: spacing.xs,
        textAlign: 'center',
    },
    subtitle: {
        color: colors.textSecondary,
        textAlign: 'center',
        lineHeight: 20,
        marginBottom: spacing.xl,
    },
    actionButton: {
        width: '100%',
        marginBottom: spacing.md,
    },
    blockLink: {
        paddingVertical: spacing.sm,
    },
    blockText: {
        color: colors.error,
        fontWeight: '600',
    },
});
