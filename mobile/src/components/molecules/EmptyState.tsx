import { StyleSheet, View } from 'react-native';
import { colors, radii, spacing } from '../../theme';
import { Icon, IconName } from '../atoms/Icon';
import { Label } from '../atoms/Label';
export function EmptyState({
    icon = 'chat',
    title,
    description,
}: {
    icon?: IconName;
    title: string;
    description?: string;
}) {
    return (
        <View style={styles.container}>
            <View style={styles.icon}>
                <Icon name={icon} size={30} />
            </View>
            <Label style={styles.title}>{title}</Label>
            {description && (
                <Label variant="caption" style={styles.description}>
                    {description}
                </Label>
            )}
        </View>
    );
}
const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        padding: spacing.lg,
        paddingVertical: 40,
    },
    icon: {
        width: 68,
        height: 68,
        borderRadius: radii.xl,
        backgroundColor: colors.protection,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.md,
    },
    title: { textAlign: 'center', fontWeight: '600' },
    description: {
        textAlign: 'center',
        marginTop: spacing.sm,
        lineHeight: 19,
        maxWidth: 280,
    },
});
