import React from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../../theme';
import { IconButton } from '../atoms/IconButton';
import { Label } from '../atoms/Label';
export function ScreenHeader({
    title,
    subtitle,
    onBack,
    backDisabled,
    action,
}: {
    title: string;
    subtitle?: string;
    onBack?: () => void;
    backDisabled?: boolean;
    action?: React.ReactNode;
}) {
    return (
        <View style={styles.header}>
            {onBack && (
                <IconButton
                    icon="back"
                    label="Voltar"
                    disabled={backDisabled}
                    onPress={onBack}
                />
            )}
            <View style={styles.text}>
                <Label
                    accessibilityRole="header"
                    variant={onBack ? 'subtitle' : 'title'}
                    style={styles.title}
                >
                    {title}
                </Label>
                {subtitle && (
                    <Label variant="caption" style={styles.subtitle}>
                        {subtitle}
                    </Label>
                )}
            </View>
            {action}
        </View>
    );
}
const styles = StyleSheet.create({
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        minHeight: 52,
        marginBottom: spacing.md,
    },
    text: { flex: 1, minWidth: 0 },
    title: { letterSpacing: -0.7, flexShrink: 1 },
    subtitle: { marginTop: 3 },
});
