import { IconButton } from '../../components/atoms/IconButton';
import { SectionLabel } from '../../components/atoms/SectionLabel';
import { EmptyState } from '../../components/molecules/EmptyState';
import { ScreenHeader } from '../../components/molecules/ScreenHeader';
import { SearchInput } from '../../components/molecules/SearchInput';
import { SecurityNotice } from '../../components/molecules/SecurityNotice';
// mobile/src/screens/groups/GroupsScreen.tsx
import { useNavigation } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { FlatList, StyleSheet } from 'react-native';
import { GroupData, GroupRow } from '../../components/molecules/GroupRow';
import { RemoteState } from '../../components/molecules/RemoteState';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { listVirtualizationConfig } from '../../constants/list';
import { useRemote } from '../../hooks/useRemote';
import { api } from '../../services/api';
import { RootNavigationProp } from '../../types/navigation';

export const GroupsScreen: React.FC = () => {
    const navigation = useNavigation<RootNavigationProp>();
    const [query, setQuery] = useState('');
    const remote = useRemote(useCallback(() => api.groups(), []));
    const groups: GroupData[] =
        remote.data?.data
            .filter((g) =>
                g.name
                    .toLocaleLowerCase('pt-BR')
                    .includes(query.trim().toLocaleLowerCase('pt-BR')),
            )
            .map((g) => ({
                id: String(g.id),
                name: g.name,
                memberCount: g.member_count,
            })) ?? [];

    const handleOpenGroup = useCallback(
        (group: GroupData) => {
            navigation.navigate('GroupChat', {
                groupId: group.id,
                groupName: group.name,
                memberCount: group.memberCount,
            });
        },
        [navigation],
    );

    const renderItem = useCallback(
        ({ item }: { item: GroupData }) => (
            <GroupRow group={item} onPress={handleOpenGroup} />
        ),
        [handleOpenGroup],
    );

    const keyExtractor = useCallback((item: GroupData) => item.id, []);

    return (
        <ScreenTemplate scrollable={false}>
            <ScreenHeader
                title="Grupos"
                subtitle="DirectChannel"
                action={
                    <IconButton
                        icon="plus"
                        label="Criar grupo"
                        variant="primary"
                        onPress={() => navigation.navigate('CreateGroup')}
                    />
                }
            />
            <SecurityNotice
                title="Conversas em grupo, com privacidade"
                description="As chaves das mensagens são compartilhadas com os participantes ativos."
            />
            <SearchInput
                placeholder="Buscar grupos"
                value={query}
                onChangeText={setQuery}
            />
            <SectionLabel>Seus grupos</SectionLabel>
            <RemoteState {...remote} retry={remote.refresh} />
            {/* Lista de Grupos Virtualizada */}
            <FlatList
                data={groups}
                renderItem={renderItem}
                keyExtractor={keyExtractor}
                contentContainerStyle={styles.listContent}
                {...listVirtualizationConfig}
                refreshing={remote.loading && !!remote.data}
                automaticallyAdjustContentInsets={false}
                contentInsetAdjustmentBehavior="never"
                onRefresh={remote.refresh}
                ListEmptyComponent={
                    remote.loading || remote.error ? undefined : (
                        <EmptyState
                            icon="group"
                            title={
                                query
                                    ? 'Nenhum grupo encontrado'
                                    : 'Converse com o seu grupo'
                            }
                            description={
                                query
                                    ? 'Tente buscar por outro nome.'
                                    : 'Crie um grupo para trocar mensagens e arquivos com privacidade.'
                            }
                        />
                    )
                }
            />
        </ScreenTemplate>
    );
};

const styles = StyleSheet.create({
    listContent: {
        flexGrow: 1,
    },
});
