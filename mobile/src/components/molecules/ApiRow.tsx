import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Label } from '../atoms/Label';
import { colors, spacing, radii } from '../../theme';
export function ApiRow({
    title,
    detail,
    onPress,
}: {
    title: string;
    detail?: string;
    onPress?: () => void;
}) {
    return (
        <Pressable onPress={onPress} disabled={!onPress} style={styles.row}>
            <Label variant="body" style={{ fontWeight: '600' }}>
                {title}
            </Label>
            {detail && <Label variant="caption">{detail}</Label>}
        </Pressable>
    );
}
const styles = StyleSheet.create({
    row: {
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: 1,
        borderRadius: radii.md,
        padding: spacing.md,
        marginVertical: spacing.xs,
        gap: spacing.xs,
    },
});
