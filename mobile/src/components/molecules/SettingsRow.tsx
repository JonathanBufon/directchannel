import { Pressable, StyleSheet, View } from 'react-native';
import { colors, spacing } from '../../theme';
import { Icon, IconName } from '../atoms/Icon';
import { Label } from '../atoms/Label';
export function SettingsRow({
    icon,
    title,
    description,
    onPress,
    danger = false,
    last = false,
}: {
    icon: IconName;
    title: string;
    description?: string;
    onPress: () => void;
    danger?: boolean;
    last?: boolean;
}) {
    const color = danger ? colors.error : colors.primary;
    return (
        <Pressable
            accessibilityRole="button"
            onPress={onPress}
            style={({ pressed }) => [
                styles.row,
                !last && styles.border,
                pressed && styles.pressed,
            ]}
        >
            <Icon name={icon} size={20} color={color} />
            <View style={styles.text}>
                <Label style={[styles.title, danger && { color }]}>
                    {title}
                </Label>
                {description && (
                    <Label variant="caption" style={styles.description}>
                        {description}
                    </Label>
                )}
            </View>
            <Icon name="right" size={17} color={colors.textSecondary} />
        </Pressable>
    );
}
const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: spacing.md,
        minHeight: 56,
    },
    border: { borderBottomWidth: 1, borderBottomColor: colors.border },
    pressed: { backgroundColor: colors.background },
    text: { flex: 1 },
    title: { fontWeight: '500', fontSize: 14 },
    description: { marginTop: 3, lineHeight: 18 },
});
