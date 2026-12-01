import { useCallback, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { createActivityGate } from '../services/activity';
export function useScreenActivity() {
    const gate = useRef(createActivityGate());
    const current = useRef<
        ReturnType<ReturnType<typeof createActivityGate>['begin']> | undefined
    >(undefined);
    useFocusEffect(
        useCallback(() => {
            const activity = gate.current.begin();
            current.current = activity;
            return activity.cancel;
        }, []),
    );
    return current;
}
