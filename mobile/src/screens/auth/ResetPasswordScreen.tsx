import { useDialog } from '../../components/organisms/DialogProvider';
import { ScreenHeader } from '../../components/molecules/ScreenHeader';
// mobile/src/screens/auth/ResetPasswordScreen.tsx
import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../components/atoms/Button';
import { FormField } from '../../components/molecules/FormField';
import { CenteredTemplate } from '../../components/templates/CenteredTemplate';
import { api } from '../../services/api';
import { errorMessage } from '../../services/http';
import { spacing } from '../../theme';
import {
    ResetPasswordRouteProp,
    RootNavigationProp,
} from '../../types/navigation';
import {
    getFirstError,
    validatePassword,
    validatePasswordConfirmation,
} from '../../utils/validation';

export const ResetPasswordScreen: React.FC = () => {
    const dialog = useDialog();
    const navigation = useNavigation<RootNavigationProp>();
    const route = useRoute<ResetPasswordRouteProp>();

    const [code, setCode] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [touched, setTouched] = useState<{ [key: string]: boolean }>({});
    const [isLoading, setIsLoading] = useState(false);

    const errors = {
        code: !/^\d{6}$/.test(code)
            ? 'Informe o código de seis dígitos recebido.'
            : null,
        password: validatePassword(password, { requireMinLength: true }),
        confirmPassword: validatePasswordConfirmation(
            password,
            confirmPassword,
        ),
    };

    const markTouched = (field: string) => {
        setTouched((prev) => ({ ...prev, [field]: true }));
    };

    const handleSaveNewPassword = async () => {
        setTouched({ code: true, password: true, confirmPassword: true });

        const hasError = getFirstError(errors);
        if (hasError || isLoading) return;

        setIsLoading(true);
        try {
            await api.reset({
                email: route.params.email ?? '',
                code,
                password,
                password_confirmation: confirmPassword,
            });

            dialog.alert(
                'Senha Atualizada',
                'Sua senha foi redefinida com sucesso. Faça login com suas novas credenciais.',
                [
                    {
                        text: 'Ir para o Login',
                        onPress: () => navigation.replace('Login'),
                    },
                ],
            );
        } catch (error) {
            dialog.alert('Erro', errorMessage(error));
        } finally {
            setIsLoading(false);
        }
    };

    const renderHeader = () => (
        <ScreenHeader
            title="Redefinir senha"
            subtitle="Informe o código recebido e sua nova senha."
            onBack={() => navigation.goBack()}
            backDisabled={isLoading}
        />
    );

    return (
        <CenteredTemplate header={renderHeader()}>
            <View style={styles.form}>
                <FormField
                    label="Código recebido"
                    placeholder="000000"
                    value={code}
                    onChangeText={setCode}
                    onBlur={() => markTouched('code')}
                    errorMessage={touched.code ? errors.code : null}
                    keyboardType="number-pad"
                    maxLength={6}
                />

                <FormField
                    label="Nova senha"
                    placeholder="••••••••"
                    value={password}
                    onChangeText={setPassword}
                    onBlur={() => markTouched('password')}
                    errorMessage={touched.password ? errors.password : null}
                    secureTextEntry
                />

                <FormField
                    label="Confirmar nova senha"
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    onBlur={() => markTouched('confirmPassword')}
                    errorMessage={
                        touched.confirmPassword ? errors.confirmPassword : null
                    }
                    secureTextEntry
                />

                <Button
                    title="Salvar nova senha"
                    variant="primary"
                    isLoading={isLoading}
                    onPress={handleSaveNewPassword}
                    style={styles.submitButton}
                />
            </View>
        </CenteredTemplate>
    );
};

const styles = StyleSheet.create({
    form: {
        width: '100%',
    },
    submitButton: {
        marginTop: spacing.md,
    },
});
