import { useNavigation, useRoute } from '@react-navigation/native';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar } from '../../components/atoms/Avatar';
import { Button } from '../../components/atoms/Button';
import { Label } from '../../components/atoms/Label';
import { SectionLabel } from '../../components/atoms/SectionLabel';
import { ScreenHeader } from '../../components/molecules/ScreenHeader';
import { SecurityNotice } from '../../components/molecules/SecurityNotice';
import { SettingsRow } from '../../components/molecules/SettingsRow';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { colors, radii, spacing } from '../../theme';
import {
    ContactInfoRouteProp,
    RootNavigationProp,
} from '../../types/navigation';
export const ContactInfoScreen: React.FC = () => {
    const navigation = useNavigation<RootNavigationProp>();
    const { userId, name, username } = useRoute<ContactInfoRouteProp>().params;
    return (
        <ScreenTemplate>
            <ScreenHeader
                title="Informações do contato"
                onBack={() => navigation.goBack()}
            />
            <View style={styles.profile}>
                <Avatar name={name} size={80} />
                <Label variant="title" style={styles.name}>
                    {name}
                </Label>
                <Label variant="caption">@{username.replace(/^@/, '')}</Label>
            </View>
            <Button
                title="Enviar mensagem"
                icon="chat"
                onPress={() => navigation.goBack()}
            />
            <SectionLabel>Segurança</SectionLabel>
            <View style={styles.card}>
                <SettingsRow
                    icon="key"
                    title="Verificar contato"
                    description="Compare o código de segurança entre os aparelhos."
                    last
                    onPress={() =>
                        navigation.navigate('VerifyContact', {
                            userId,
                            name,
                            username,
                        })
                    }
                />
            </View>
            <View style={{ marginTop: spacing.md }}>
                <SecurityNotice
                    title="Conversa protegida"
                    description="Somente os participantes têm as chaves para ler as mensagens e os arquivos."
                />
            </View>
            <SectionLabel>Controle de contato</SectionLabel>
            <View style={styles.card}>
                <SettingsRow
                    icon="flag"
                    title="Denunciar usuário"
                    description="Relatar spam, assédio ou contato indesejado."
                    danger
                    onPress={() =>
                        navigation.navigate('ReportUser', { userId, username })
                    }
                />
                <SettingsRow
                    icon="ban"
                    title="Bloquear contato"
                    description="Impede novas mensagens diretas deste contato."
                    danger
                    last
                    onPress={() =>
                        navigation.navigate('BlockContact', { userId, name })
                    }
                />
            </View>
        </ScreenTemplate>
    );
};
const styles = StyleSheet.create({
    profile: { alignItems: 'center', paddingVertical: spacing.lg },
    name: {
        marginTop: spacing.md,
        marginBottom: 4,
        fontSize: 24,
        textAlign: 'center',
    },
    card: {
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radii.lg,
        overflow: 'hidden',
    },
});
