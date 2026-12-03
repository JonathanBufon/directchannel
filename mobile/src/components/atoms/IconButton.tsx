import {
    ActivityIndicator,
    Pressable,
    StyleProp,
    StyleSheet,
    ViewStyle,
} from 'react-native';
import { colors, dimensions, radii } from '../../theme';
import { Icon, IconName } from './Icon';
export function IconButton({
    icon,
    label,
    onPress,
    variant = 'plain',
    disabled,
    loading,
    style,
}: {
    icon: IconName;
    label: string;
    onPress: () => void;
    variant?: 'plain' | 'primary' | 'soft';
    disabled?: boolean;
    loading?: boolean;
    style?: StyleProp<ViewStyle>;
}) {
    const color = variant === 'primary' ? colors.surface : colors.primary;
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{
                disabled: !!disabled || !!loading,
                busy: !!loading,
            }}
            disabled={disabled || loading}
            onPress={onPress}
            style={({ pressed }) => [
                styles.base,
                styles[variant],
                pressed && styles.pressed,
                (disabled || loading) && styles.disabled,
                style,
            ]}
        >
            {loading ? (
                <ActivityIndicator color={color} />
            ) : (
                <Icon name={icon} color={color} size={21} />
            )}
        </Pressable>
    );
}
const styles = StyleSheet.create({
    base: {
        width: dimensions.minTouchArea,
        height: dimensions.minTouchArea,
        borderRadius: radii.md,
        alignItems: 'center',
        justifyContent: 'center',
    },
    plain: { backgroundColor: 'transparent' },
    primary: { backgroundColor: colors.primary },
    soft: { backgroundColor: colors.protection },
    pressed: { opacity: 0.7 },
    disabled: { opacity: 0.4 },
});
