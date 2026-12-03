import { useDialog } from '../../components/organisms/DialogProvider';
// mobile/src/screens/profile/ProfileScreen.tsx
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar } from '../../components/atoms/Avatar';
import { Icon } from '../../components/atoms/Icon';
import { IconButton } from '../../components/atoms/IconButton';
import { Label } from '../../components/atoms/Label';
import { SectionLabel } from '../../components/atoms/SectionLabel';
import { ScreenHeader } from '../../components/molecules/ScreenHeader';
import { SettingsRow } from '../../components/molecules/SettingsRow';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { logout, refreshProfile } from '../../services/auth';
import { errorMessage } from '../../services/http';
import { UserProfile } from '../../services/storage';
import { colors, radii, spacing } from '../../theme';
import { RootNavigationProp } from '../../types/navigation';

export const ProfileScreen: React.FC = () => {
    const dialog = useDialog();
    const navigation = useNavigation<RootNavigationProp>();
    const [user, setUser] = useState<UserProfile | null>(null);

    // Recarrega os dados do AsyncStorage sempre que a tela ganha foco
    useFocusEffect(
        useCallback(() => {
            async function loadProfile() {
                const storedProfile = await refreshProfile();
                if (storedProfile) {
                    setUser(storedProfile);
                }
            }
            loadProfile().catch((error) =>
                dialog.alert('Erro', errorMessage(error)),
            );
        }, []),
    );

    const handleLogout = async () => {
        dialog.alert(
            'Sair da conta',
            'Deseja realmente encerrar sua sessão neste aparelho?',
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Sair',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await logout();
                            navigation.reset({
                                index: 0,
                                routes: [{ name: 'Login' }],
                            });
                        } catch (error) {
                            dialog.alert(
                                'Não foi possível sair',
                                errorMessage(error),
                            );
                        }
                    },
                },
            ],
        );
    };

    return (
        <ScreenTemplate scrollable>
            <ScreenHeader
                title="Perfil"
                subtitle="Sua conta"
                action={
                    <IconButton
                        icon="edit"
                        label="Editar perfil"
                        variant="soft"
                        onPress={() => navigation.navigate('EditProfile')}
                    />
                }
            />
            <View style={styles.summary}>
                <Avatar
                    name={user?.name ?? 'Seu perfil'}
                    size={80}
                    uri={user?.avatarUri}
                />
                <Label variant="title" style={styles.name}>
                    {user?.name ?? 'Seu perfil'}
                </Label>
                <Label variant="caption">
                    {user?.username
                        ? `@${user.username.replace(/^@/, '')}`
                        : '@seuusuario'}
                </Label>
                <View style={styles.pill}>
                    <Icon name="lock" size={13} />
                    <Label variant="caption" style={styles.pillText}>
                        Seu conteúdo é privado
                    </Label>
                </View>
            </View>
            <SectionLabel>Conta</SectionLabel>
            <View style={styles.card}>
                <SettingsRow
                    icon="user"
                    title="Editar perfil"
                    onPress={() => navigation.navigate('EditProfile')}
                />
                <SettingsRow
                    icon="shield"
                    title="Privacidade"
                    onPress={() => navigation.navigate('Privacy')}
                />
                <SettingsRow
                    icon="ban"
                    title="Contatos bloqueados"
                    last
                    onPress={() => navigation.navigate('BlockedContacts')}
                />
            </View>
            <SectionLabel>Sessão</SectionLabel>
            <View style={styles.card}>
                <SettingsRow
                    icon="logout"
                    title="Sair da conta"
                    danger
                    last
                    onPress={handleLogout}
                />
            </View>
            <Label variant="caption" style={styles.footnote}>
                DirectChannel · Conversas com privacidade
            </Label>
        </ScreenTemplate>
    );
};

const styles = StyleSheet.create({
    summary: { alignItems: 'center', paddingTop: 20, paddingBottom: 12 },
    name: {
        marginTop: spacing.md,
        marginBottom: 3,
        fontSize: 24,
        textAlign: 'center',
    },
    pill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        backgroundColor: colors.protection,
        borderRadius: radii.full,
        paddingHorizontal: 10,
        paddingVertical: 5,
        marginTop: 12,
    },
    pillText: { color: colors.primary, fontSize: 11, fontWeight: '600' },
    card: {
        backgroundColor: colors.surface,
        borderRadius: radii.lg,
        borderWidth: 1,
        borderColor: colors.border,
        overflow: 'hidden',
    },
    footnote: { textAlign: 'center', marginTop: spacing.xl, fontSize: 11 },
});
