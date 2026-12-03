import { useNavigation, useRoute } from '@react-navigation/native';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar } from '../../components/atoms/Avatar';
import { Label } from '../../components/atoms/Label';
import { SectionLabel } from '../../components/atoms/SectionLabel';
import { ApiRow } from '../../components/molecules/ApiRow';
import { RemoteState } from '../../components/molecules/RemoteState';
import { ScreenHeader } from '../../components/molecules/ScreenHeader';
import { SecurityNotice } from '../../components/molecules/SecurityNotice';
import { SettingsRow } from '../../components/molecules/SettingsRow';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { useRemote } from '../../hooks/useRemote';
import { api } from '../../services/api';
import { colors, radii, spacing } from '../../theme';
import { GroupInfoRouteProp, RootNavigationProp } from '../../types/navigation';
export const GroupInfoScreen = () => {
    const navigation = useNavigation<RootNavigationProp>(),
        { params } = useRoute<GroupInfoRouteProp>();
    const remote = useRemote(
        useCallback(() => api.group(params.groupId), [params.groupId]),
    );
    const g = remote.data;
    return (
        <ScreenTemplate>
            <ScreenHeader
                title="Informações do grupo"
                onBack={() => navigation.goBack()}
            />
            <RemoteState {...remote} retry={remote.refresh} />
            <View style={styles.hero}>
                <Avatar name={g?.name ?? params.groupName} group size={80} />
                <Label variant="title" style={styles.name}>
                    {g?.name ?? params.groupName}
                </Label>
                {!!g && (
                    <Label variant="caption">
                        Grupo privado · {g.member_count} participantes
                    </Label>
                )}
            </View>
            <SecurityNotice
                title="Grupo protegido"
                description="Somente os participantes ativos recebem as chaves de novas mensagens."
            />
            {g && (
                <>
                    <SectionLabel>Participantes</SectionLabel>
                    {g.members.map((m) => (
                        <ApiRow
                            key={m.id}
                            title={m.name}
                            leading={<Avatar name={m.name} size={40} />}
                            detail={`@${m.username}${m.is_responsible ? ' · Responsável' : ''}`}
                        />
                    ))}
                    <SectionLabel>Grupo</SectionLabel>
                    <View style={styles.card}>
                        {g.is_responsible && (
                            <SettingsRow
                                icon="group"
                                title="Gerenciar participantes"
                                onPress={() =>
                                    navigation.navigate('ManageGroup', {
                                        groupId: String(g.id),
                                        groupName: g.name,
                                    })
                                }
                            />
                        )}
                        <SettingsRow
                            icon="logout"
                            title="Sair do grupo"
                            danger
                            last
                            onPress={() =>
                                navigation.navigate('LeaveGroup', {
                                    groupId: String(g.id),
                                    groupName: g.name,
                                })
                            }
                        />
                    </View>
                </>
            )}
        </ScreenTemplate>
    );
};
const styles = StyleSheet.create({
    hero: { alignItems: 'center', paddingVertical: spacing.lg, gap: 6 },
    name: { fontSize: 24, textAlign: 'center', marginTop: spacing.sm },
    card: {
        backgroundColor: colors.surface,
        borderRadius: radii.lg,
        borderWidth: 1,
        borderColor: colors.border,
        overflow: 'hidden',
    },
});
