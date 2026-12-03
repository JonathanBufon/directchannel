// mobile/src/screens/LoginScreen.tsx
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import React, { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../components/atoms/Icon';
import { Label } from '../../components/atoms/Label';
import { LoginForm, LoginFormData } from '../../components/organisms/LoginForm';
import { CenteredTemplate } from '../../components/templates/CenteredTemplate';
import { useScreenActivity } from '../../hooks/useScreenActivity';
import { api, sessionScope } from '../../services/api';
import { cacheUser, deviceName, persistSession } from '../../services/auth';
import { initializeIdentity } from '../../services/crypto';
import { ApiError, errorMessage } from '../../services/http';
import { getAuthToken } from '../../services/storage';
import { colors, radii, spacing } from '../../theme';
import { RootNavigationProp } from '../../types/navigation';

export const LoginScreen: React.FC = () => {
    const navigation = useNavigation<RootNavigationProp>();
    const [isLoading, setIsLoading] = useState(true);
    const submission = useRef(false);
    const activity = useScreenActivity();
    const [apiError, setApiError] = useState<string | null>(null);

    useFocusEffect(
        useCallback(() => {
            let active = true;
            const ticket = activity.current;
            setIsLoading(true);
            (async () => {
                try {
                    if (!(await getAuthToken())) return;
                    const scope = await sessionScope(ticket?.signal);
                    const user = await scope.api.me();
                    if (!active) return;
                    await cacheUser(user, scope.token);
                    await initializeIdentity(scope);
                    if (active)
                        navigation.reset({
                            index: 0,
                            routes: [
                                {
                                    name: user.is_admin
                                        ? 'AdminDashboard'
                                        : 'Main',
                                },
                            ],
                        });
                } catch (error) {
                    if (
                        active &&
                        (!(error instanceof ApiError) || error.status !== 401)
                    )
                        setApiError(errorMessage(error));
                } finally {
                    if (active) setIsLoading(false);
                }
            })();
            return () => {
                active = false;
            };
        }, [navigation]),
    );

    const handleLoginSubmit = async (credentials: LoginFormData) => {
        if (submission.current || isLoading) return;
        const ticket = activity.current;
        if (!ticket?.isCurrent()) return;
        submission.current = true;
        setIsLoading(true);
        setApiError(null);

        try {
            const user = await persistSession(
                await api.login(
                    { ...credentials, device_name: deviceName },
                    ticket.signal,
                ),
                ticket.signal,
            );
            if (!ticket.isCurrent()) return;
            navigation.reset({
                index: 0,
                routes: [{ name: user.is_admin ? 'AdminDashboard' : 'Main' }],
            });
        } catch (error) {
            if (ticket.isCurrent()) setApiError(errorMessage(error));
        } finally {
            submission.current = false;
            if (ticket.isCurrent()) setIsLoading(false);
        }
    };

    const renderHeader = () => (
        <View style={styles.header}>
            <View style={styles.logoBadge}>
                <Icon name="shield" size={36} />
            </View>
            <Label variant="title" style={styles.title}>
                DirectChannel
            </Label>
            <Label variant="caption" style={styles.subtitle}>
                Conversas privadas, conexões de confiança.
            </Label>
        </View>
    );

    return (
        <CenteredTemplate header={renderHeader()}>
            <LoginForm
                onSubmit={handleLoginSubmit}
                isLoading={isLoading}
                errorMessage={apiError}
                onForgotPassword={() => navigation.navigate('RecoverAccess')}
                onCreateAccount={() => navigation.navigate('Register')}
            />
        </CenteredTemplate>
    );
};

const styles = StyleSheet.create({
    header: {
        alignItems: 'center',
        marginBottom: spacing.lg,
    },
    logoBadge: {
        width: 76,
        height: 76,
        borderRadius: radii.xl,
        backgroundColor: colors.protection,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.md,
    },
    title: {
        fontWeight: '700',
    },
    subtitle: {
        marginTop: spacing.xs,
        color: colors.textSecondary,
    },
});
