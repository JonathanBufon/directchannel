import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radii, spacing } from '../../theme';
import { Icon } from '../atoms/Icon';
import { Label } from '../atoms/Label';
export function ApiRow({
    title,
    detail,
    onPress,
    leading,
    selected,
}: {
    title: string;
    detail?: string;
    onPress?: () => void;
    leading?: React.ReactNode;
    selected?: boolean;
}) {
    return (
        <Pressable
            accessibilityRole={onPress ? 'button' : undefined}
            accessibilityState={{ selected }}
            onPress={onPress}
            disabled={!onPress}
            style={({ pressed }) => [
                styles.row,
                selected && styles.selected,
                pressed && styles.pressed,
            ]}
        >
            {leading}
            <View style={styles.text}>
                <Label style={styles.title}>{title}</Label>
                {!!detail && (
                    <Label variant="caption" style={styles.detail}>
                        {detail}
                    </Label>
                )}
            </View>
            {onPress && (
                <Icon
                    name={selected ? 'check' : 'right'}
                    size={18}
                    color={selected ? colors.primary : colors.textSecondary}
                />
            )}
        </Pressable>
    );
}
const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: 1,
        borderRadius: radii.lg,
        padding: 13,
        marginVertical: spacing.xs,
        gap: 12,
        minHeight: 64,
    },
    text: { flex: 1 },
    title: { fontWeight: '600', fontSize: 14 },
    detail: { marginTop: 3 },
    selected: {
        borderColor: colors.primary,
        backgroundColor: colors.protection,
    },
    pressed: { opacity: 0.7 },
});
