// mobile/src/screens/RegisterScreen.tsx
import React, { useState, useRef } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { RootNavigationProp } from '../../types/navigation';
import { CenteredTemplate } from '../../components/templates/CenteredTemplate';
import {
    RegisterForm,
    RegisterFormData,
} from '../../components/organisms/RegisterForm';
import { Label } from '../../components/atoms/Label';
import { colors, spacing } from '../../theme';
import { useScreenActivity } from '../../hooks/useScreenActivity';
import { api } from '../../services/api';
import { persistSession, deviceName } from '../../services/auth';
import { errorMessage } from '../../services/http';

export const RegisterScreen: React.FC = () => {
    const navigation = useNavigation<RootNavigationProp>();
    const [isLoading, setIsLoading] = useState(false);
    const submission = useRef(false);
    const activity = useScreenActivity();
    const [apiError, setApiError] = useState<string | null>(null);

    const handleRegisterSubmit = async (data: RegisterFormData) => {
        if (submission.current) return;
        const ticket = activity.current;
        if (!ticket?.isCurrent()) return;
        submission.current = true;
        setIsLoading(true);
        setApiError(null);

        try {
            await persistSession(
                await api.register(
                    {
                        ...data,
                        username: data.username.replace(/^@/, ''),
                        device_name: deviceName,
                    },
                    ticket.signal,
                ),
                ticket.signal,
            );
            if (!ticket.isCurrent()) return;
            navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
        } catch (error) {
            if (ticket.isCurrent()) setApiError(errorMessage(error));
        } finally {
            submission.current = false;
            if (ticket.isCurrent()) setIsLoading(false);
        }
    };

    const renderHeader = () => (
        <View style={styles.header}>
            <Pressable
                disabled={isLoading}
                onPress={() => navigation.goBack()}
                style={styles.backButton}
            >
                <Label variant="title" style={styles.backIcon}>
                    ‹
                </Label>
            </Pressable>
            <Label variant="title" style={styles.title}>
                Criar conta
            </Label>
        </View>
    );

    return (
        <CenteredTemplate header={renderHeader()}>
            <RegisterForm
                onSubmit={handleRegisterSubmit}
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
        fontSize: 28, // Ícone customizado levemente maior
        lineHeight: 32,
    },
    title: {
        fontWeight: '700',
        color: colors.text,
    },
});
