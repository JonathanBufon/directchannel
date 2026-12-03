import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '../../services/api';
import { errorMessage } from '../../services/http';
import type { Page, PublicUser } from '../../types/api';
import { Avatar } from '../atoms/Avatar';
import { Button } from '../atoms/Button';
import { Label } from '../atoms/Label';
import { ApiRow } from './ApiRow';
import { RemoteState } from './RemoteState';
import { SearchInput } from './SearchInput';
export function UserSearch({
    onSelect,
    selected = [],
    exclude = [],
}: {
    onSelect: (user: PublicUser) => void;
    selected?: number[];
    exclude?: number[];
}) {
    const [search, setSearch] = useState(''),
        [page, setPage] = useState(1),
        [retry, setRetry] = useState(0);
    const [result, setResult] = useState<Page<PublicUser>>({ data: [] });
    const [loading, setLoading] = useState(false),
        [error, setError] = useState<string | null>(null);
    const clean = search.trim().replace(/^@/, '');
    useEffect(() => {
        const controller = new AbortController();
        if (clean.length < 2) {
            setResult({ data: [] });
            setError(null);
            setLoading(false);
            return;
        }
        setLoading(true);
        setError(null);
        const timer = setTimeout(() => {
            api.users(clean, page, controller.signal)
                .then((value) => {
                    if (!controller.signal.aborted) setResult(value);
                })
                .catch((err) => {
                    if (!controller.signal.aborted) {
                        setResult({ data: [] });
                        setError(errorMessage(err));
                    }
                })
                .finally(() => {
                    if (!controller.signal.aborted) setLoading(false);
                });
        }, 300);
        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [clean, page, retry]);
    return (
        <View style={{ gap: 8 }}>
            <SearchInput
                placeholder="Buscar nome ou @identificador"
                value={search}
                onChangeText={(value) => {
                    setSearch(value);
                    setPage(1);
                    setResult({ data: [] });
                }}
                autoCapitalize="none"
            />
            <RemoteState
                loading={loading}
                error={error}
                retry={() => setRetry((n) => n + 1)}
            />
            {clean.length < 2 ? (
                <Label variant="caption">
                    Digite pelo menos dois caracteres.
                </Label>
            ) : !loading && !error && result.data.length === 0 ? (
                <Label>Nenhum usuário encontrado.</Label>
            ) : null}
            {!loading &&
                !error &&
                result.data
                    .filter((u) => !exclude.includes(u.id))
                    .map((u) => (
                        <ApiRow
                            key={u.id}
                            title={u.name}
                            leading={<Avatar name={u.name} size={42} />}
                            selected={selected.includes(u.id)}
                            detail={`@${u.username}`}
                            onPress={() => onSelect(u)}
                        />
                    ))}
            {page > 1 && (
                <Button
                    title="Página anterior"
                    variant="secondary"
                    disabled={loading}
                    onPress={() => setPage((n) => n - 1)}
                />
            )}
            {!!result.links?.next && (
                <Button
                    title="Próxima página"
                    variant="secondary"
                    disabled={loading}
                    onPress={() => setPage((n) => n + 1)}
                />
            )}
        </View>
    );
}
