import { StyleSheet, TextInputProps, View } from 'react-native';
import { colors } from '../../theme';
import { Icon } from '../atoms/Icon';
import { IconButton } from '../atoms/IconButton';
import { Input } from '../atoms/Input';
export function SearchInput(props: TextInputProps) {
    return (
        <View style={styles.container}>
            <View pointerEvents="none" style={styles.icon}>
                <Icon name="search" color={colors.textSecondary} size={19} />
            </View>
            <Input
                {...props}
                accessibilityLabel={
                    props.accessibilityLabel ?? props.placeholder ?? 'Buscar'
                }
                style={[styles.input, props.style]}
            />
            {!!props.value && (
                <IconButton
                    icon="close"
                    label="Limpar busca"
                    onPress={() => props.onChangeText?.('')}
                    style={styles.clear}
                />
            )}
        </View>
    );
}
const styles = StyleSheet.create({
    container: { position: 'relative' },
    icon: { position: 'absolute', left: 14, top: 15, zIndex: 1 },
    input: { paddingLeft: 43, paddingRight: 46 },
    clear: { position: 'absolute', right: 3, top: 3 },
});
