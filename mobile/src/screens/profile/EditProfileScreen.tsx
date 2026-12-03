import { useDialog } from '../../components/organisms/DialogProvider';
import { ScreenHeader } from '../../components/molecules/ScreenHeader';
// mobile/src/screens/profile/EditProfileScreen.tsx
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../../components/atoms/Button';
import { Label } from '../../components/atoms/Label';
import { FormField } from '../../components/molecules/FormField';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { clearUserSession } from '../../services/storage';
import { sessionScope } from '../../services/api';
import { cacheUser, refreshProfile } from '../../services/auth';
import { errorMessage } from '../../services/http';
import { compressProfilePhoto } from '../../services/profilePhoto';
import { capturePhoto, pickImageFromGallery } from '../../services/natives';
import { colors, spacing } from '../../theme';
import { RootNavigationProp } from '../../types/navigation';
import {
    getFirstError,
    validateEmail,
    validateName,
    validateUsername,
} from '../../utils/validation';

export const EditProfileScreen: React.FC = () => {
    const dialog = useDialog();
    const navigation = useNavigation<RootNavigationProp>();

    const [name, setName] = useState('');
    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [originalEmail, setOriginalEmail] = useState('');
    const [currentPassword, setCurrentPassword] = useState('');
    const [deletePassword, setDeletePassword] = useState('');
    const [loaded, setLoaded] = useState(false);
    const [avatarChanged, setAvatarChanged] = useState(false);
    const [avatarUri, setAvatarUri] = useState<string | null>(null);

    const [touched, setTouched] = useState<{ [key: string]: boolean }>({});
    const [isLoading, setIsLoading] = useState(false);
    const [isLoadingPhoto, setIsLoadingPhoto] = useState(false);

    useEffect(() => {
        async function loadCurrent() {
            const profile = await refreshProfile();
            if (profile) {
                setName(profile.name);
                setUsername(profile.username);
                setEmail(profile.email);
                setOriginalEmail(profile.email);
                setLoaded(true);
                setAvatarUri(profile.avatarUri ?? null);
            }
        }
        loadCurrent().catch((error) =>
            dialog.alert('Erro', errorMessage(error)),
        );
    }, []);

    const errors = {
        name: validateName(name),
        username: validateUsername(username),
        email: validateEmail(email),
    };

    const markTouched = (field: string) => {
        setTouched((prev) => ({ ...prev, [field]: true }));
    };

    const handleTakePhoto = async () => {
        try {
            setIsLoadingPhoto(true);
            const uri = await capturePhoto();
            if (uri) {
                setAvatarUri(uri);
                setAvatarChanged(true);
            }
        } catch (error) {
            dialog.alert('Câmera', (error as Error).message);
        } finally {
            setIsLoadingPhoto(false);
        }
    };

    const handlePickGallery = async () => {
        try {
            setIsLoadingPhoto(true);
            const uri = await pickImageFromGallery();
            if (uri) {
                setAvatarUri(uri);
                setAvatarChanged(true);
            }
        } catch (error) {
            dialog.alert('Galeria', (error as Error).message);
        } finally {
            setIsLoadingPhoto(false);
        }
    };

    const handleSave = async () => {
        setTouched({ name: true, username: true, email: true });

        const hasError = getFirstError(errors);
        if (hasError || isLoading || isLoadingPhoto) return;

        setIsLoading(true);
        try {
            const scope = await sessionScope();
            const user = await scope.api.updateProfile({
                ...(avatarChanged
                    ? {
                          avatar_base64: avatarUri
                              ? await compressProfilePhoto(avatarUri)
                              : null,
                      }
                    : {}),
                name: name.trim(),
                username: username.trim().replace(/^@/, ''),
                email: email.trim(),
                ...(email.trim() !== originalEmail
                    ? { current_password: currentPassword }
                    : {}),
            });
            await cacheUser(user, scope.token);
            setAvatarChanged(false);
            setAvatarUri(
                user.avatar_base64
                    ? `data:image/jpeg;base64,${user.avatar_base64}`
                    : null,
            );

            dialog.alert('Sucesso', 'Perfil atualizado com sucesso.', [
                { text: 'OK', onPress: () => navigation.goBack() },
            ]);
        } catch (error) {
            dialog.alert('Erro', errorMessage(error));
        } finally {
            setIsLoading(false);
        }
    };

    const initial = name ? name.slice(0, 2).toUpperCase() : 'SP';

    return (
        <ScreenTemplate scrollable>
            {/* Cabeçalho */}
            <ScreenHeader
                title="Editar perfil"
                onBack={() => navigation.goBack()}
            />

            {/* Editor do Avatar */}
            <View style={styles.avatarSection}>
                <View style={styles.avatarWrapper}>
                    {avatarUri ? (
                        <Image
                            source={{ uri: avatarUri }}
                            style={styles.avatarImage}
                        />
                    ) : (
                        <View style={styles.avatarPlaceholder}>
                            <Label variant="title" style={styles.avatarText}>
                                {initial}
                            </Label>
                        </View>
                    )}
                </View>

                <View style={styles.photoActions}>
                    <Button
                        title="Tirar foto"
                        icon="camera"
                        variant="secondary"
                        disabled={isLoading}
                        isLoading={isLoadingPhoto}
                        onPress={handleTakePhoto}
                        style={styles.photoButton}
                    />
                    <Button
                        title="Galeria"
                        icon="file"
                        variant="secondary"
                        disabled={isLoading}
                        isLoading={isLoadingPhoto}
                        onPress={handlePickGallery}
                        style={styles.photoButton}
                    />
                </View>
            </View>

            {avatarUri && (
                <Button
                    title="Remover foto"
                    variant="secondary"
                    disabled={isLoading || isLoadingPhoto}
                    onPress={() => {
                        setAvatarUri(null);
                        setAvatarChanged(true);
                    }}
                />
            )}
            {/* Formulário de Campos */}
            <View style={styles.form}>
                <FormField
                    label="Nome público"
                    placeholder="Seu nome"
                    value={name}
                    onChangeText={setName}
                    onBlur={() => markTouched('name')}
                    errorMessage={touched.name ? errors.name : null}
                />

                <FormField
                    label="Identificador"
                    placeholder="@seuusuario"
                    value={username}
                    onChangeText={setUsername}
                    onBlur={() => markTouched('username')}
                    errorMessage={touched.username ? errors.username : null}
                    autoCapitalize="none"
                    autoCorrect={false}
                />

                <FormField
                    label="E-mail privado"
                    placeholder="voce@exemplo.com"
                    value={email}
                    onChangeText={setEmail}
                    onBlur={() => markTouched('email')}
                    errorMessage={touched.email ? errors.email : null}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                />

                {email.trim() !== originalEmail && (
                    <FormField
                        label="Senha atual para alterar o e-mail"
                        value={currentPassword}
                        onChangeText={setCurrentPassword}
                        secureTextEntry
                    />
                )}
                <Label variant="caption">
                    A foto será comprimida e salva na sua conta ao salvar as
                    alterações.
                </Label>
                {/* Botão Salvar */}
                <Button
                    title="Salvar alterações"
                    icon="check"
                    disabled={!loaded}
                    variant="primary"
                    isLoading={isLoading}
                    onPress={handleSave}
                    style={styles.saveButton}
                />

                {/* Botão Cancelar */}
                <Pressable
                    onPress={() => navigation.goBack()}
                    style={styles.cancelLink}
                >
                    <Label variant="body" style={styles.cancelText}>
                        Cancelar
                    </Label>
                </Pressable>
                <Label variant="subtitle">Desativar conta</Label>
                <Label>
                    Seu perfil deixará de aparecer nas buscas e sua sessão será
                    encerrada. A desativação não apaga cópias de mensagens já
                    recebidas por outras pessoas.
                </Label>
                <FormField
                    label="Senha atual para desativar a conta"
                    value={deletePassword}
                    onChangeText={setDeletePassword}
                    secureTextEntry
                />
                <Button
                    title="Desativar minha conta"
                    variant="danger"
                    disabled={!loaded || isLoading || !deletePassword}
                    onPress={() =>
                        dialog.alert(
                            'Desativar sua conta?',
                            'Essa ação encerra seu acesso ao aplicativo.',
                            [
                                { text: 'Cancelar', style: 'cancel' },
                                {
                                    text: 'Desativar conta',
                                    style: 'destructive',
                                    onPress: async () => {
                                        setIsLoading(true);
                                        try {
                                            const scope = await sessionScope();
                                            await scope.api.deleteAccount(
                                                deletePassword,
                                            );
                                            if (
                                                await clearUserSession(
                                                    scope.token,
                                                )
                                            )
                                                navigation.reset({
                                                    index: 0,
                                                    routes: [{ name: 'Login' }],
                                                });
                                        } catch (error) {
                                            dialog.alert(
                                                'Erro',
                                                errorMessage(error),
                                            );
                                        } finally {
                                            setIsLoading(false);
                                        }
                                    },
                                },
                            ],
                        )
                    }
                />
            </View>
        </ScreenTemplate>
    );
};

const styles = StyleSheet.create({
    avatarSection: {
        alignItems: 'center',
        marginBottom: spacing.xl,
    },
    avatarWrapper: {
        width: 88,
        height: 88,
        borderRadius: 44,
        backgroundColor: colors.protection,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.md,
    },
    avatarImage: {
        width: '100%',
        height: '100%',
    },
    avatarPlaceholder: {
        width: '100%',
        height: '100%',
        alignItems: 'center',
        justifyContent: 'center',
    },
    avatarText: {
        fontSize: 32,
        color: colors.primary,
        fontWeight: '700',
    },
    photoActions: {
        flexDirection: 'row',
        gap: spacing.sm,
        width: '100%',
        justifyContent: 'center',
    },
    photoButton: {
        flex: 1,
        maxWidth: 140,
    },
    form: {
        width: '100%',
    },
    saveButton: {
        marginTop: spacing.sm,
        marginBottom: spacing.md,
    },
    cancelLink: {
        alignItems: 'center',
        paddingVertical: spacing.sm,
    },
    cancelText: {
        color: colors.text,
        fontWeight: '500',
    },
});
