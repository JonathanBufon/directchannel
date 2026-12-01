// mobile/src/screens/RecoverAccessScreen.tsx
import { api } from '../../services/api';
import { errorMessage } from '../../services/http';
import React, { useState } from 'react';
import { View, StyleSheet, Pressable, Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { RootNavigationProp } from '../../types/navigation';
import { CenteredTemplate } from '../../components/templates/CenteredTemplate';
import { RecoverAccessForm } from '../../components/organisms/RecoverAccessForm';
import { Label } from '../../components/atoms/Label';
import { colors, spacing } from '../../theme';

export const RecoverAccessScreen: React.FC = () => {
    const navigation = useNavigation<RootNavigationProp>();
    const [isLoading, setIsLoading] = useState(false);
    const [apiError, setApiError] = useState<string | null>(null);

    const handleRecoverSubmit = async (email: string) => {
        setIsLoading(true);
        setApiError(null);

        try {
            await api.forgot(email);

            // Requisito RF27: Fluxo não revela cadastro do e-mail.
            Alert.alert(
                'Instruções Enviadas',
                'Se o e-mail estiver cadastrado, você receberá um código em instantes.',
                [
                    {
                        text: 'Inserir código agora',
                        onPress: () =>
                            navigation.navigate('ResetPassword', { email }),
                    },
                    {
                        text: 'Voltar ao login',
                        onPress: () => navigation.goBack(),
                    },
                ],
            );
        } catch (error) {
            setApiError(errorMessage(error));
        } finally {
            setIsLoading(false);
        }
    };

    const renderHeader = () => (
        <View style={styles.header}>
            <Pressable
                onPress={() => navigation.goBack()}
                style={styles.backButton}
            >
                <Label variant="title" style={styles.backIcon}>
                    ‹
                </Label>
            </Pressable>
            <View>
                <Label variant="title" style={styles.title}>
                    Recuperar acesso
                </Label>
                <Label variant="caption" style={styles.subtitle}>
                    Recupere o acesso à sua conta.
                </Label>
            </View>
        </View>
    );

    return (
        <CenteredTemplate header={renderHeader()}>
            <RecoverAccessForm
                onSubmit={handleRecoverSubmit}
                isLoading={isLoading}
                errorMessage={apiError}
            />
        </CenteredTemplate>
    );
};

const styles = StyleSheet.create({
    header: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: spacing.lg,
    },
    backButton: {
        paddingRight: spacing.md,
        paddingVertical: spacing.xs,
    },
    backIcon: {
        color: colors.text,
        fontSize: 28,
        lineHeight: 32,
    },
    title: {
        fontWeight: '700',
        color: colors.text,
    },
    subtitle: {
        marginTop: spacing.xs,
        color: colors.textSecondary,
    },
});
