import React, { useCallback } from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';
import { ChatRouteProp, RootNavigationProp } from '../../types/navigation';
import { ConversationChat } from '../../components/organisms/ConversationChat';
import { api } from '../../services/api';
export const ChatScreen = () => {
    const navigation = useNavigation<RootNavigationProp>(),
        { params } = useRoute<ChatRouteProp>();
    const resolve = useCallback(
        () =>
            params.conversationId
                ? api.conversation(params.conversationId)
                : api.createConversation(Number(params.userId)),
        [params.conversationId, params.userId],
    );
    return (
        <ConversationChat
            key={params.conversationId ?? params.userId}
            title={params.name}
            resolve={resolve}
            onInfo={() => navigation.navigate('ContactInfo', params)}
        />
    );
};
