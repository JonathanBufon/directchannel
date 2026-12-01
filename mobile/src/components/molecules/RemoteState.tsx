import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { ErrorMessage } from './ErrorMessage';
import { Button } from '../atoms/Button';
export function RemoteState({
    loading,
    error,
    retry,
}: {
    loading: boolean;
    error: string | null;
    retry: () => void;
}) {
    return (
        <View style={{ gap: 8 }}>
            {loading && <ActivityIndicator accessibilityLabel="Carregando" />}
            {error && (
                <>
                    <ErrorMessage message={error} />
                    <Button
                        title="Tentar novamente"
                        variant="secondary"
                        onPress={retry}
                    />
                </>
            )}
        </View>
    );
}
