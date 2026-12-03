import { useDialog } from '../../components/organisms/DialogProvider';
import { Icon } from '../../components/atoms/Icon';
import { ScreenHeader } from '../../components/molecules/ScreenHeader';
// mobile/src/screens/conversations/BlockContactScreen.tsx
import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../../components/atoms/Button';
import { Label } from '../../components/atoms/Label';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { api } from '../../services/api';
import { errorMessage } from '../../services/http';
import { colors, radii, spacing } from '../../theme';
import {
    BlockContactRouteProp,
    RootNavigationProp,
} from '../../types/navigation';

export const BlockContactScreen: React.FC = () => {
    const dialog = useDialog();
    const navigation = useNavigation<RootNavigationProp>();
    const route = useRoute<BlockContactRouteProp>();
    const { name, userId } = route.params;

    const [isLoading, setIsLoading] = useState(false);

    const handleConfirmBlock = async () => {
        setIsLoading(true);
        try {
            await api.block(Number(userId));

            dialog.alert(
                'Contato Bloqueado',
                `${name} foi bloqueado com sucesso. Você não receberá novas mensagens diretas desta pessoa.`,
                [
                    {
                        text: 'OK',
                        onPress: () => {
                            // Navega diretamente para a lista de bloqueados substituindo a tela de confirmação
                            navigation.reset({
                                index: 1,
                                routes: [
                                    { name: 'Main' },
                                    { name: 'BlockedContacts' },
                                ],
                            });
                        },
                    },
                ],
            );
        } catch (error) {
            dialog.alert('Erro', errorMessage(error));
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <ScreenTemplate scrollable>
            {/* Cabeçalho */}
            <ScreenHeader
                title="Bloquear contato"
                onBack={() => navigation.goBack()}
            />

            {/* Card de Confirmação */}
            <View style={styles.card}>
                <View style={styles.badge}>
                    <Icon name="ban" size={34} color={colors.error} />
                </View>

                <Label variant="title" style={styles.title}>
                    Bloquear {name}?
                </Label>
                <Label variant="body" style={styles.subtitle}>
                    Você deixará de receber novas mensagens diretas deste
                    contato.
                </Label>

                <View style={styles.ruleNotice}>
                    <Label variant="caption" style={styles.ruleText}>
                        O bloqueio não apaga cópias já recebidas no seu
                        dispositivo nem remove membros de grupos em comum.
                    </Label>
                </View>

                {/* Botão de Confirmação */}
                <Button
                    title="Confirmar bloqueio"
                    variant="danger"
                    isLoading={isLoading}
                    onPress={handleConfirmBlock}
                    style={styles.confirmButton}
                />

                {/* Cancelar */}
                <Pressable
                    onPress={() => navigation.goBack()}
                    style={styles.cancelLink}
                >
                    <Label variant="body" style={styles.cancelText}>
                        Cancelar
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
        borderRadius: radii.xl,
        backgroundColor: colors.errorSurface,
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
        marginBottom: spacing.lg,
    },
    ruleNotice: {
        backgroundColor: colors.protection,
        padding: spacing.md,
        borderRadius: radii.sm,
        marginBottom: spacing.xl,
        width: '100%',
    },
    ruleText: {
        color: colors.primary,
        textAlign: 'center',
        lineHeight: 18,
    },
    confirmButton: {
        width: '100%',
        marginBottom: spacing.md,
    },
    cancelLink: {
        paddingVertical: spacing.sm,
    },
    cancelText: {
        color: colors.text,
        fontWeight: '500',
    },
});
