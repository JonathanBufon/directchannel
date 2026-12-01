import React, { useCallback } from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';
import { ChatRouteProp, RootNavigationProp } from '../../types/navigation';
import { ConversationChat } from '../../components/organisms/ConversationChat';
import { createEndpoints } from '../../services/endpoints';
export const ChatScreen = () => {
    const navigation = useNavigation<RootNavigationProp>(),
        { params } = useRoute<ChatRouteProp>();
    const resolve = useCallback(
        (api: ReturnType<typeof createEndpoints>) =>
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
