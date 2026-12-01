import React, { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import {
    ManageGroupRouteProp,
    RootNavigationProp,
} from '../../types/navigation';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { Button } from '../../components/atoms/Button';
import { Label } from '../../components/atoms/Label';
import { FormField } from '../../components/molecules/FormField';
import { ApiRow } from '../../components/molecules/ApiRow';
import { UserSearch } from '../../components/molecules/UserSearch';
import { RemoteState } from '../../components/molecules/RemoteState';
import { api, sessionScope } from '../../services/api';
import { errorMessage } from '../../services/http';
import { useRemote } from '../../hooks/useRemote';
export const ManageGroupScreen = () => {
    const navigation = useNavigation<RootNavigationProp>(),
        { params } = useRoute<ManageGroupRouteProp>();
    const remote = useRemote(
        useCallback(async () => {
            const scope = await sessionScope();
            return {
                group: await scope.api.group(params.groupId),
                me: scope.userId,
            };
        }, [params.groupId]),
    );
    const [name, setName] = useState(''),
        [busy, setBusy] = useState(false);
    const g = remote.data?.group;
    useEffect(() => {
        if (g) setName(g.name);
    }, [g?.name]);
    const mutate = async (action: () => Promise<unknown>) => {
        if (busy) return;
        setBusy(true);
        try {
            await action();
            await remote.refresh();
        } catch (error) {
            Alert.alert('Erro', errorMessage(error));
        } finally {
            setBusy(false);
        }
    };
    const close = () =>
        Alert.alert(
            'Encerrar grupo?',
            'Os participantes perderão acesso ao grupo.',
            [
                { text: 'Cancelar' },
                {
                    text: 'Encerrar',
                    style: 'destructive',
                    onPress: () =>
                        mutate(async () => {
                            await api.closeGroup(g!.id);
                            navigation.reset({
                                index: 0,
                                routes: [{ name: 'Main' }],
                            });
                        }),
                },
            ],
        );
    return (
        <ScreenTemplate title="Gerenciar grupo">
            <Button
                title="Voltar"
                variant="secondary"
                onPress={() => navigation.goBack()}
            />
            <RemoteState {...remote} retry={remote.refresh} />
            {g && !g.is_responsible && (
                <Label>Somente responsáveis podem gerenciar este grupo.</Label>
            )}
            {g?.is_responsible && (
                <>
                    <FormField
                        label="Nome do grupo"
                        value={name}
                        onChangeText={setName}
                        maxLength={100}
                    />
                    <Button
                        title="Salvar nome"
                        disabled={busy || name.trim().length < 3}
                        onPress={() =>
                            mutate(() => api.renameGroup(g.id, name.trim()))
                        }
                    />
                    {g.members.map((m) => (
                        <React.Fragment key={m.id}>
                            <ApiRow
                                title={m.name}
                                detail={`@${m.username}${m.is_responsible ? ' · Responsável' : ''}`}
                            />
                            <Button
                                title={
                                    m.is_responsible
                                        ? 'Remover responsabilidade'
                                        : 'Tornar responsável'
                                }
                                variant="secondary"
                                disabled={busy}
                                onPress={() =>
                                    mutate(() =>
                                        api.responsible(
                                            g.id,
                                            m.id,
                                            !m.is_responsible,
                                        ),
                                    )
                                }
                            />
                            <Button
                                title={
                                    m.id === remote.data?.me
                                        ? 'Sair do grupo'
                                        : 'Remover participante'
                                }
                                variant="danger"
                                disabled={busy}
                                onPress={() => {
                                    if (m.id === remote.data?.me) {
                                        navigation.navigate('LeaveGroup', {
                                            groupId: String(g.id),
                                            groupName: g.name,
                                        });
                                        return;
                                    }
                                    Alert.alert(
                                        `Remover ${m.name}?`,
                                        'A pessoa deixará de receber novas mensagens do grupo.',
                                        [
                                            { text: 'Cancelar' },
                                            {
                                                text: 'Remover',
                                                style: 'destructive',
                                                onPress: () =>
                                                    mutate(() =>
                                                        api.removeMember(
                                                            g.id,
                                                            m.id,
                                                        ),
                                                    ),
                                            },
                                        ],
                                    );
                                }}
                            />
                        </React.Fragment>
                    ))}
                    <Label>Adicionar participante</Label>
                    <UserSearch
                        exclude={g.members.map((m) => m.id)}
                        onSelect={(u) => {
                            if (!busy)
                                Alert.alert(
                                    `Adicionar ${u.name}?`,
                                    'A pessoa terá acesso às próximas mensagens.',
                                    [
                                        { text: 'Cancelar' },
                                        {
                                            text: 'Adicionar',
                                            onPress: () =>
                                                mutate(() =>
                                                    api.addMembers(g.id, [
                                                        u.id,
                                                    ]),
                                                ),
                                        },
                                    ],
                                );
                        }}
                    />
                    <Button
                        title="Encerrar grupo"
                        variant="danger"
                        disabled={busy}
                        onPress={close}
                    />
                </>
            )}
        </ScreenTemplate>
    );
};
