import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { Button } from '../../components/atoms/Button';
import { ErrorMessage } from '../../components/molecules/ErrorMessage';
import { ScreenHeader } from '../../components/molecules/ScreenHeader';
import { UserSearch } from '../../components/molecules/UserSearch';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { api } from '../../services/api';
import { errorMessage } from '../../services/http';
import type { PublicUser } from '../../types/api';
import { RootNavigationProp } from '../../types/navigation';
export const SearchUsersScreen = () => {
    const navigation = useNavigation<RootNavigationProp>();
    const [busy, setBusy] = useState(false),
        [error, setError] = useState<string | null>(null);
    const select = async (user: PublicUser) => {
        if (busy) return;
        setBusy(true);
        setError(null);
        try {
            const conversation = await api.createConversation(user.id);
            navigation.replace('Chat', {
                conversationId: conversation.id,
                userId: String(user.id),
                name: user.name,
                username: user.username,
            });
        } catch (err) {
            setError(errorMessage(err));
        } finally {
            setBusy(false);
        }
    };
    return (
        <ScreenTemplate>
            <ScreenHeader
                title="Buscar usuários"
                subtitle="Encontre alguém para conversar"
                onBack={() => navigation.goBack()}
            />
            <ErrorMessage message={error} />
            <UserSearch onSelect={select} />
            {busy && <Button title="Abrindo conversa" isLoading />}
        </ScreenTemplate>
    );
};
