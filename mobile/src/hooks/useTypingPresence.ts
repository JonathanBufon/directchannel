import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { sessionScope } from '../services/api';
import { createTypingReporter } from '../services/typing';
import type { TypingParticipant } from '../types/api';

export function useTypingPresence(conversationId?: number) {
    const [participants, setParticipants] = useState<TypingParticipant[]>([]);
    const reporter = useRef<
        ReturnType<typeof createTypingReporter> | undefined
    >(undefined);
    useFocusEffect(
        useCallback(() => {
            setParticipants([]);
            if (!conversationId) return;
            const controller = new AbortController();
            const scope = sessionScope();
            void scope.catch(() => undefined);
            const activity = createTypingReporter(async (typing) => {
                const context = await scope;
                if (
                    typing &&
                    (controller.signal.aborted ||
                        AppState.currentState !== 'active')
                )
                    return;
                await context.api.setTyping(conversationId, typing);
            });
            reporter.current = activity;
            let polling = false;
            const poll = async () => {
                if (
                    controller.signal.aborted ||
                    polling ||
                    AppState.currentState !== 'active'
                )
                    return;
                polling = true;
                try {
                    const context = await scope;
                    const value = await context.api.typing(
                        conversationId,
                        controller.signal,
                    );
                    if (
                        !controller.signal.aborted &&
                        AppState.currentState === 'active'
                    )
                        setParticipants(value);
                } catch {
                    if (!controller.signal.aborted) setParticipants([]);
                } finally {
                    polling = false;
                }
            };
            void poll();
            const timer = setInterval(poll, 1500);
            const subscription = AppState.addEventListener(
                'change',
                (state) => {
                    if (state === 'active') void poll();
                    else {
                        activity.stop();
                        setParticipants([]);
                    }
                },
            );
            return () => {
                controller.abort();
                clearInterval(timer);
                subscription.remove();
                activity.dispose();
                if (reporter.current === activity) reporter.current = undefined;
            };
        }, [conversationId]),
    );
    return {
        participants,
        changed: (value: string) => reporter.current?.changed(!!value.trim()),
        stop: () => reporter.current?.stop(),
    };
}
