import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radii, spacing } from '../../theme';
import { Avatar } from '../atoms/Avatar';
import { Icon } from '../atoms/Icon';
import { Label } from '../atoms/Label';
export interface GroupData {
    id: string;
    name: string;
    memberCount: number;
}
export interface GroupRowProps {
    group: GroupData;
    onPress: (group: GroupData) => void;
}
export const GroupRow = memo<GroupRowProps>(({ group, onPress }) => (
    <Pressable
        accessibilityRole="button"
        onPress={() => onPress(group)}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
        <Avatar name={group.name} group />
        <View style={styles.text}>
            <Label numberOfLines={1} style={styles.name}>
                {group.name}
            </Label>
            <Label variant="caption" style={styles.detail}>
                {group.memberCount} participantes
            </Label>
        </View>
        <Icon name="right" size={18} color={colors.textSecondary} />
    </Pressable>
));
GroupRow.displayName = 'GroupRow';
const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 14,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radii.lg,
        gap: 12,
        marginBottom: spacing.sm,
        minHeight: 80,
    },
    text: { flex: 1, minWidth: 0 },
    name: { fontWeight: '600', fontSize: 14 },
    detail: { marginTop: 3 },
    pressed: { opacity: 0.7 },
});
