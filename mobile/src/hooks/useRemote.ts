import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { errorMessage } from '../services/http';

// Invalidate outstanding requests on blur so old screens cannot overwrite fresh data.
export function useRemote<T>(load: () => Promise<T>) {
    const [data, setData] = useState<T>();
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const generation = useRef(0);
    const refresh = useCallback(async () => {
        const current = ++generation.current;
        setLoading(true);
        setError(null);
        try {
            const value = await load();
            if (current === generation.current) setData(value);
        } catch (err) {
            if (current === generation.current) setError(errorMessage(err));
        } finally {
            if (current === generation.current) setLoading(false);
        }
    }, [load]);
    useFocusEffect(
        useCallback(() => {
            void refresh();
            return () => {
                generation.current++;
            };
        }, [refresh]),
    );
    return { data, error, loading, refresh, setData };
}
