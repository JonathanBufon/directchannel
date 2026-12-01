import React, { useCallback } from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';
import { GroupInfoRouteProp, RootNavigationProp } from '../../types/navigation';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { Button } from '../../components/atoms/Button';
import { Label } from '../../components/atoms/Label';
import { ApiRow } from '../../components/molecules/ApiRow';
import { RemoteState } from '../../components/molecules/RemoteState';
import { api } from '../../services/api';
import { useRemote } from '../../hooks/useRemote';
export const GroupInfoScreen = () => {
    const navigation = useNavigation<RootNavigationProp>(),
        { params } = useRoute<GroupInfoRouteProp>();
    const remote = useRemote(
        useCallback(() => api.group(params.groupId), [params.groupId]),
    );
    const g = remote.data;
    return (
        <ScreenTemplate title={g?.name ?? params.groupName}>
            <Button
                title="Voltar"
                variant="secondary"
                onPress={() => navigation.goBack()}
            />
            <RemoteState {...remote} retry={remote.refresh} />
            {g && (
                <>
                    <Label>{g.member_count} participantes</Label>
                    {g.members.map((m) => (
                        <ApiRow
                            key={m.id}
                            title={m.name}
                            detail={`@${m.username}${m.is_responsible ? ' · Responsável' : ''}`}
                        />
                    ))}
                    {g.is_responsible && (
                        <Button
                            title="Gerenciar grupo"
                            onPress={() =>
                                navigation.navigate('ManageGroup', {
                                    groupId: String(g.id),
                                    groupName: g.name,
                                })
                            }
                        />
                    )}
                    <Button
                        title="Sair do grupo"
                        variant="danger"
                        onPress={() =>
                            navigation.navigate('LeaveGroup', {
                                groupId: String(g.id),
                                groupName: g.name,
                            })
                        }
                    />
                </>
            )}
        </ScreenTemplate>
    );
};
