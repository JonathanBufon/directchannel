import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radii } from '../../theme';
import { Icon } from '../atoms/Icon';
import { Label } from '../atoms/Label';
export interface MessageAttachment {
    name: string;
    size: string;
    type: string;
}
export interface ChatMessage {
    id: string;
    text?: string;
    isMine: boolean;
    time: string;
    authorName?: string;
    attachment?: MessageAttachment;
    receipt?: 'sent' | 'delivered' | 'read';
}
export interface MessageBubbleProps {
    message: ChatMessage;
    onOptions?: () => void;
    onOpenAttachment?: (attachment: MessageAttachment) => void;
}
export const MessageBubble = memo<MessageBubbleProps>(
    ({ message, onOpenAttachment, onOptions }) => {
        const { isMine, text, time, authorName, attachment, receipt } = message;
        return (
            <View style={[styles.wrapper, isMine && styles.wrapperMine]}>
                <Pressable
                    accessible={!!onOptions}
                    accessibilityRole={onOptions ? 'button' : undefined}
                    accessibilityLabel={
                        onOptions
                            ? [authorName, text, attachment?.name, time]
                                  .filter(Boolean)
                                  .join('. ')
                            : undefined
                    }
                    accessibilityHint={
                        onOptions
                            ? 'Toque duas vezes e segure para ver as opções da mensagem.'
                            : undefined
                    }
                    accessibilityActions={
                        onOptions
                            ? [
                                  {
                                      name: 'longpress',
                                      label: 'Opções da mensagem',
                                  },
                                  ...(attachment
                                      ? [
                                            {
                                                name: 'activate' as const,
                                                label: 'Abrir anexo',
                                            },
                                        ]
                                      : []),
                              ]
                            : undefined
                    }
                    onAccessibilityAction={({ nativeEvent }) => {
                        if (nativeEvent.actionName === 'longpress')
                            onOptions?.();
                        if (nativeEvent.actionName === 'activate' && attachment)
                            onOpenAttachment?.(attachment);
                    }}
                    onLongPress={onOptions}
                    style={[
                        styles.bubble,
                        isMine ? styles.mine : styles.theirs,
                    ]}
                >
                    {!isMine && authorName && (
                        <Label variant="caption" style={styles.author}>
                            {authorName}
                        </Label>
                    )}
                    {attachment && (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Abrir arquivo ${attachment.name}`}
                            disabled={!onOpenAttachment}
                            onLongPress={onOptions}
                            onPress={() => onOpenAttachment?.(attachment)}
                            style={styles.file}
                        >
                            <View style={styles.fileIcon}>
                                <Icon name="file" size={24} />
                            </View>
                            <View style={styles.fileText}>
                                <Label
                                    numberOfLines={2}
                                    style={styles.fileName}
                                >
                                    {attachment.name}
                                </Label>
                                <Label variant="caption">
                                    {attachment.size} · Toque para abrir
                                </Label>
                            </View>
                            <Icon
                                name="lock"
                                size={15}
                                color={colors.textSecondary}
                            />
                        </Pressable>
                    )}
                    {!!text && <Label style={styles.message}>{text}</Label>}
                    <View style={styles.footer}>
                        <Label variant="caption" style={styles.time}>
                            {time}
                        </Label>
                        {isMine && receipt && (
                            <View
                                accessible
                                accessibilityLabel={
                                    receipt === 'read'
                                        ? 'Lida'
                                        : receipt === 'delivered'
                                          ? 'Entregue'
                                          : 'Enviada'
                                }
                            >
                                <Icon
                                    name="check"
                                    size={13}
                                    color={
                                        receipt === 'read'
                                            ? colors.primary
                                            : colors.textSecondary
                                    }
                                />
                            </View>
                        )}
                    </View>
                </Pressable>
            </View>
        );
    },
);
MessageBubble.displayName = 'MessageBubble';
const styles = StyleSheet.create({
    wrapper: {
        width: '100%',
        marginVertical: 6,
        flexDirection: 'row',
        justifyContent: 'flex-start',
    },
    wrapperMine: { justifyContent: 'flex-end' },
    bubble: {
        maxWidth: '86%',
        minWidth: 72,
        paddingHorizontal: 13,
        paddingTop: 11,
        paddingBottom: 7,
        borderRadius: radii.lg,
        borderWidth: 1,
    },
    mine: {
        backgroundColor: colors.outgoing,
        borderColor: colors.outgoing,
        borderTopRightRadius: radii.xs,
    },
    theirs: {
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderTopLeftRadius: radii.xs,
    },
    author: { color: colors.primary, fontWeight: '600', marginBottom: 5 },
    message: { lineHeight: 22 },
    footer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: 4,
        marginTop: 4,
    },
    time: { fontSize: 10, lineHeight: 14 },
    file: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 5,
        minHeight: 52,
    },
    fileIcon: {
        width: 38,
        height: 44,
        backgroundColor: colors.protection,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radii.sm,
    },
    fileText: { flexShrink: 1, gap: 3 },
    fileName: { fontSize: 13, fontWeight: '600' },
});
