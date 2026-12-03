import { Pressable, StyleSheet, View } from 'react-native';
import { colors } from '../../theme';
import { Avatar } from '../atoms/Avatar';
import { Icon } from '../atoms/Icon';
import { IconButton } from '../atoms/IconButton';
import { Label } from '../atoms/Label';
export function ConversationRow({
    name,
    detail,
    time,
    group,
    onPress,
    onArchive,
    onRename,
    last,
}: {
    name: string;
    detail: string;
    time?: string;
    group?: boolean;
    onPress: () => void;
    onArchive?: () => void;
    onRename?: () => void;
    last?: boolean;
}) {
    return (
        <View style={[styles.row, !last && styles.border]}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Abrir conversa com ${name}`}
                onPress={onPress}
                style={({ pressed }) => [
                    styles.content,
                    pressed && styles.pressed,
                ]}
            >
                <Avatar name={name} group={group} />
                <View style={styles.text}>
                    <Label numberOfLines={1} style={styles.name}>
                        {name}
                    </Label>
                    <View style={styles.detail}>
                        <Icon
                            name="lock"
                            size={12}
                            color={colors.textSecondary}
                        />
                        <Label
                            numberOfLines={1}
                            variant="caption"
                            style={styles.preview}
                        >
                            {detail}
                        </Label>
                    </View>
                </View>
                {!!time && (
                    <Label variant="caption" style={styles.time}>
                        {time}
                    </Label>
                )}
            </Pressable>
            {onRename && (
                <IconButton
                    icon="edit"
                    label={`Renomear conversa com ${name} para mim`}
                    onPress={onRename}
                />
            )}
            {onArchive && (
                <IconButton
                    icon="archive"
                    label={`Arquivar conversa com ${name}`}
                    onPress={onArchive}
                />
            )}
        </View>
    );
}
const styles = StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', paddingRight: 4 },
    border: { borderBottomWidth: 1, borderBottomColor: colors.border },
    content: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 11,
        paddingVertical: 15,
        paddingLeft: 12,
        minHeight: 82,
    },
    pressed: { opacity: 0.65 },
    text: { flex: 1, minWidth: 0 },
    name: { fontWeight: '600', fontSize: 14 },
    detail: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginTop: 3,
    },
    preview: { flex: 1 },
    time: { fontSize: 10, marginLeft: 4 },
});
