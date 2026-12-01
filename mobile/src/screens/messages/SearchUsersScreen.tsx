import React, { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { RootNavigationProp } from '../../types/navigation';
import { ScreenTemplate } from '../../components/templates/ScreenTemplate';
import { Button } from '../../components/atoms/Button';
import { UserSearch } from '../../components/molecules/UserSearch';
import { ErrorMessage } from '../../components/molecules/ErrorMessage';
import { api } from '../../services/api';
import { errorMessage } from '../../services/http';
import type { PublicUser } from '../../types/api';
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
        <ScreenTemplate title="Nova conversa">
            <Button
                title="Voltar"
                variant="secondary"
                onPress={() => navigation.goBack()}
            />
            <ErrorMessage message={error} />
            <UserSearch onSelect={select} />
            {busy && <Button title="Abrindo conversa" isLoading />}
        </ScreenTemplate>
    );
};
