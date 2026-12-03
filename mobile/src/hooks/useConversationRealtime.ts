import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { sessionScope } from '../services/api';
import {
    connectConversationRealtime,
    type RealtimeConfiguration,
} from '../services/realtime';

export function useConversationRealtime(
    conversationId: number | undefined,
    onChanged: () => void,
) {
    const callback = useRef(onChanged);
    callback.current = onChanged;
    const [connected, setConnected] = useState(false);
    useFocusEffect(
        useCallback(() => {
            let active = true;
            let disconnect: (() => void) | undefined;
            const start = () => {
                disconnect?.();
                setConnected(false);
                if (!conversationId || AppState.currentState !== 'active')
                    return;
                const scope = sessionScope();
                void scope.catch(() => undefined);
                disconnect = connectConversationRealtime({
                    conversationId,
                    configuration: async (signal) => {
                        const context = await scope;
                        const response = await context.request<{
                            data: RealtimeConfiguration;
                        }>(`/conversations/${conversationId}/realtime`, {
                            signal,
                        });
                        return response.data;
                    },
                    authorize: async (socketId, channel, signal) => {
                        const context = await scope;
                        return context.request<{ auth: string }>(
                            '/broadcasting/auth',
                            {
                                method: 'POST',
                                body: {
                                    socket_id: socketId,
                                    channel_name: channel,
                                },
                                signal,
                            },
                        );
                    },
                    assertCurrent: async () => {
                        await (await scope).assertCurrent();
                    },
                    onChanged: () => {
                        if (active) callback.current();
                    },
                    onState: (value) => {
                        if (active) setConnected(value);
                    },
                });
            };
            start();
            const subscription = AppState.addEventListener(
                'change',
                (state) => {
                    if (state === 'active') start();
                    else {
                        disconnect?.();
                        disconnect = undefined;
                    }
                },
            );
            return () => {
                active = false;
                subscription.remove();
                disconnect?.();
            };
        }, [conversationId]),
    );
    return { connected };
}
