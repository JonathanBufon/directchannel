import { StyleSheet, View } from 'react-native';
import { colors, radii, spacing } from '../../theme';
import { Icon } from '../atoms/Icon';
import { Label } from '../atoms/Label';
export function SecurityNotice({
    title = 'Privacidade por padrão',
    description = 'Suas conversas são protegidas no dispositivo.',
}: {
    title?: string;
    description?: string;
}) {
    return (
        <View style={styles.notice}>
            <Icon name="shield" size={21} />
            <View style={styles.text}>
                <Label variant="caption" style={styles.title}>
                    {title}
                </Label>
                <Label variant="caption" style={styles.description}>
                    {description}
                </Label>
            </View>
        </View>
    );
}
const styles = StyleSheet.create({
    notice: {
        backgroundColor: colors.protection,
        borderRadius: radii.lg,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        padding: 14,
        marginBottom: spacing.md,
    },
    text: { flex: 1 },
    title: { fontWeight: '700', color: colors.primary },
    description: { color: colors.primary, marginTop: 2, lineHeight: 17 },
});
