import React, { useCallback } from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';
import { GroupChatRouteProp, RootNavigationProp } from '../../types/navigation';
import { ConversationChat } from '../../components/organisms/ConversationChat';
import { api } from '../../services/api';
export const GroupChatScreen = () => {
    const navigation = useNavigation<RootNavigationProp>(),
        { params } = useRoute<GroupChatRouteProp>();
    const resolve = useCallback(
        async () =>
            api.conversation((await api.group(params.groupId)).conversation_id),
        [params.groupId],
    );
    return (
        <ConversationChat
            key={params.groupId}
            title={params.groupName}
            resolve={resolve}
            onInfo={() => navigation.navigate('GroupInfo', params)}
        />
    );
};
