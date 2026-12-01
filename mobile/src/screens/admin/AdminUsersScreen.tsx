import React, { useCallback, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { RootNavigationProp } from '../../types/navigation';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { Button } from '../../components/atoms/Button';
import { Input } from '../../components/atoms/Input';
import { Label } from '../../components/atoms/Label';
import { ApiRow } from '../../components/molecules/ApiRow';
import { RemoteState } from '../../components/molecules/RemoteState';
import { api } from '../../services/api';
import { useRemote } from '../../hooks/useRemote';
export const AdminUsersScreen = () => {
    const navigation = useNavigation<RootNavigationProp>();
    const [search, setSearch] = useState(''),
        [term, setTerm] = useState(''),
        [status, setStatus] = useState(''),
        [page, setPage] = useState(1);
    const remote = useRemote(
        useCallback(
            () => api.adminUsers(term, status, page),
            [term, status, page],
        ),
    );
    return (
        <ScreenTemplate title="Contas">
            <Button
                title="Voltar"
                variant="secondary"
                onPress={() => navigation.goBack()}
            />
            <Input
                placeholder="Buscar conta"
                value={search}
                onChangeText={setSearch}
            />
            <Button
                title="Buscar"
                onPress={() => {
                    setTerm(search.trim());
                    setPage(1);
                }}
            />
            {['', 'ativos', 'bloqueados', 'desativados'].map((s) => (
                <Button
                    key={s}
                    title={`${status === s ? '✓ ' : ''}${s || 'Todas'}`}
                    variant="secondary"
                    onPress={() => {
                        setStatus(s);
                        setPage(1);
                    }}
                />
            ))}
            <RemoteState {...remote} retry={remote.refresh} />
            {remote.data?.data.map((u) => (
                <ApiRow
                    key={u.id}
                    title={u.name}
                    detail={`@${u.username} · ${u.status}`}
                    onPress={() =>
                        navigation.navigate('AdminManageAccount', {
                            userId: String(u.id),
                            name: u.name,
                            username: u.username,
                            initialStatus: u.is_blocked ? 'Bloqueada' : 'Ativa',
                        })
                    }
                />
            ))}
            {!remote.loading && !remote.error && !remote.data?.data.length && (
                <Label>Nenhuma conta encontrada.</Label>
            )}
            {page > 1 && (
                <Button
                    title="Página anterior"
                    variant="secondary"
                    disabled={remote.loading}
                    onPress={() => setPage((p) => p - 1)}
                />
            )}
            {!!remote.data?.links?.next && (
                <Button
                    title="Próxima página"
                    variant="secondary"
                    disabled={remote.loading}
                    onPress={() => setPage((p) => p + 1)}
                />
            )}
        </ScreenTemplate>
    );
};
