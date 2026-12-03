import { ActivityIndicator, View } from 'react-native';
import { colors } from '../../theme';
import { Button } from '../atoms/Button';
import { ErrorMessage } from './ErrorMessage';
export function RemoteState({
    loading,
    error,
    retry,
}: {
    loading: boolean;
    error: string | null;
    retry: () => void;
}) {
    if (!loading && !error) return null;
    return (
        <View style={{ gap: 8, paddingVertical: 12 }}>
            {loading && (
                <ActivityIndicator
                    color={colors.primary}
                    accessibilityLabel="Carregando"
                />
            )}
            {error && (
                <>
                    <ErrorMessage message={error} />
                    <Button
                        title="Tentar novamente"
                        icon="refresh"
                        variant="secondary"
                        onPress={retry}
                    />
                </>
            )}
        </View>
    );
}
