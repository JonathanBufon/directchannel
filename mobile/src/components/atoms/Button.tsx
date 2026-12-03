import React from 'react';
import {
    ActivityIndicator,
    Pressable,
    PressableProps,
    StyleProp,
    StyleSheet,
    Text,
    ViewStyle,
} from 'react-native';
import { colors, dimensions, radii, spacing, typography } from '../../theme';
import { Icon, IconName } from './Icon';
export type ButtonVariant = 'primary' | 'secondary' | 'danger';
interface ButtonProps extends Omit<PressableProps, 'style'> {
    title: string;
    variant?: ButtonVariant;
    isLoading?: boolean;
    icon?: IconName;
    style?: StyleProp<ViewStyle>;
}
export const Button: React.FC<ButtonProps> = ({
    title,
    variant = 'primary',
    isLoading = false,
    icon,
    disabled = false,
    style,
    onPress,
    accessibilityLabel,
    ...rest
}) => {
    const inactive = disabled || isLoading;
    const foreground = variant === 'secondary' ? colors.text : colors.surface;
    return (
        <Pressable
            {...rest}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel ?? title}
            accessibilityState={{ disabled: inactive, busy: isLoading }}
            onPress={onPress}
            disabled={inactive}
            style={({ pressed }) => [
                styles.base,
                styles[variant],
                pressed && styles.pressed,
                inactive && styles.disabled,
                style,
            ]}
        >
            {isLoading ? (
                <ActivityIndicator color={foreground} size="small" />
            ) : (
                <>
                    {icon && <Icon name={icon} size={18} color={foreground} />}
                    <Text style={[styles.text, { color: foreground }]}>
                        {title}
                    </Text>
                </>
            )}
        </Pressable>
    );
};
const styles = StyleSheet.create({
    base: {
        minHeight: dimensions.buttonHeight,
        minWidth: dimensions.minTouchArea,
        borderRadius: radii.md,
        flexDirection: 'row',
        gap: spacing.sm,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: spacing.md,
        paddingVertical: 12,
    },
    primary: { backgroundColor: colors.primary },
    secondary: {
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
    },
    danger: { backgroundColor: colors.error },
    pressed: { opacity: 0.78 },
    disabled: { opacity: 0.45 },
    text: {
        fontSize: typography.body,
        fontWeight: '600',
        flexShrink: 1,
        textAlign: 'center',
    },
});
