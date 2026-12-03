import { useDialog } from '../../components/organisms/DialogProvider';
import { ScreenHeader } from '../../components/molecules/ScreenHeader';
// mobile/src/screens/RecoverAccessScreen.tsx
import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { RecoverAccessForm } from '../../components/organisms/RecoverAccessForm';
import { CenteredTemplate } from '../../components/templates/CenteredTemplate';
import { api } from '../../services/api';
import { errorMessage } from '../../services/http';
import { RootNavigationProp } from '../../types/navigation';

export const RecoverAccessScreen: React.FC = () => {
    const dialog = useDialog();
    const navigation = useNavigation<RootNavigationProp>();
    const [isLoading, setIsLoading] = useState(false);
    const [apiError, setApiError] = useState<string | null>(null);

    const handleRecoverSubmit = async (email: string) => {
        setIsLoading(true);
        setApiError(null);

        try {
            await api.forgot(email);

            // Requisito RF27: Fluxo não revela cadastro do e-mail.
            dialog.alert(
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
        <ScreenHeader
            title="Recuperar acesso"
            subtitle="Informe o e-mail associado à sua conta."
            onBack={() => navigation.goBack()}
            backDisabled={isLoading}
        />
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

const styles = StyleSheet.create({});
