import { ScreenHeader } from '../../components/molecules/ScreenHeader';
// mobile/src/screens/RegisterScreen.tsx
import { useNavigation } from '@react-navigation/native';
import React, { useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import {
    RegisterForm,
    RegisterFormData,
} from '../../components/organisms/RegisterForm';
import { CenteredTemplate } from '../../components/templates/CenteredTemplate';
import { useScreenActivity } from '../../hooks/useScreenActivity';
import { api } from '../../services/api';
import { deviceName, persistSession } from '../../services/auth';
import { errorMessage } from '../../services/http';
import { RootNavigationProp } from '../../types/navigation';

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
        <ScreenHeader
            title="Criar conta"
            subtitle="Comece a conversar com privacidade."
            onBack={() => navigation.goBack()}
            backDisabled={isLoading}
        />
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

const styles = StyleSheet.create({});
