import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { colors, spacing } from '../../theme';
export function SectionLabel({ children }: { children: React.ReactNode }) {
    return (
        <Text accessibilityRole="header" style={styles.label}>
            {children}
        </Text>
    );
}
const styles = StyleSheet.create({
    label: {
        fontSize: 10,
        fontWeight: '700',
        letterSpacing: 1.2,
        textTransform: 'uppercase',
        color: colors.textSecondary,
        marginTop: spacing.lg,
        marginBottom: spacing.sm,
    },
});
