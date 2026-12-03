import {
    createContext,
    useContext,
    useEffect,
    useState,
    useSyncExternalStore,
    type ReactNode,
} from 'react';
import {
    Keyboard,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { createDialogStore, type DialogRequest } from '../../services/dialogs';
import { colors, radii, spacing } from '../../theme';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { IconButton } from '../atoms/IconButton';
import { Label } from '../atoms/Label';
import { ErrorMessage } from '../molecules/ErrorMessage';
import { FormField } from '../molecules/FormField';

type DialogStore = ReturnType<typeof createDialogStore>;
const Context = createContext<DialogStore | null>(null);
export function useDialog() {
    const dialog = useContext(Context);
    if (!dialog) throw new Error('DialogProvider não está disponível.');
    return dialog;
}
export function DialogProvider({ children }: { children: ReactNode }) {
    const [store] = useState(createDialogStore);
    const state = useSyncExternalStore(store.subscribe, store.getSnapshot);
    const current = state.queue[0];
    useEffect(() => {
        // iOS must finish dismissing its view controller before a native picker can open.
        if (Platform.OS === 'ios' || current || !state.awaitingDismissal)
            return;
        const frame = requestAnimationFrame(store.didDismiss);
        return () => cancelAnimationFrame(frame);
    }, [current, state.awaitingDismissal, store]);
    return (
        <Context.Provider value={store}>
            {children}
            <Modal
                transparent
                visible={!!current}
                animationType={
                    current?.afterDismiss || state.awaitingDismissal
                        ? 'none'
                        : 'fade'
                }
                onDismiss={store.didDismiss}
                presentationStyle="overFullScreen"
                onShow={() => Keyboard.dismiss()}
                onRequestClose={store.dismiss}
                statusBarTranslucent
            >
                <SafeAreaView style={styles.safeArea}>
                    <KeyboardAvoidingView
                        style={styles.center}
                        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    >
                        <Pressable
                            style={StyleSheet.absoluteFill}
                            onPress={store.dismiss}
                            accessible={false}
                        />
                        {current && (
                            <DialogContent
                                key={current.id}
                                request={current}
                                store={store}
                            />
                        )}
                    </KeyboardAvoidingView>
                </SafeAreaView>
            </Modal>
        </Context.Provider>
    );
}
function DialogContent({
    request,
    store,
}: {
    request: DialogRequest;
    store: DialogStore;
}) {
    const state = useSyncExternalStore(store.subscribe, store.getSnapshot);
    const [value, setValue] = useState(request.input?.initialValue ?? '');
    const destructive = request.buttons.some(
        (button) => button.style === 'destructive',
    );
    const choices = request.buttons.filter(
        (button) => button.style !== 'cancel',
    ).length;
    const ordered = request.buttons
        .map((button, index) => ({ button, index }))
        .sort(
            (a, b) =>
                Number(a.button.style === 'cancel') -
                Number(b.button.style === 'cancel'),
        );
    return (
        <View
            style={styles.card}
            accessibilityViewIsModal
            onAccessibilityEscape={store.dismiss}
        >
            <ScrollView
                keyboardShouldPersistTaps="handled"
                automaticallyAdjustContentInsets={false}
                contentInsetAdjustmentBehavior="never"
                contentContainerStyle={styles.content}
            >
                <View style={styles.heading}>
                    <View
                        style={[
                            styles.badge,
                            destructive && styles.dangerBadge,
                        ]}
                    >
                        <Icon
                            name={
                                destructive
                                    ? 'alert'
                                    : request.input
                                      ? 'edit'
                                      : 'chat'
                            }
                            size={25}
                            color={destructive ? colors.error : colors.primary}
                        />
                    </View>
                    <IconButton
                        icon="close"
                        label="Fechar diálogo"
                        disabled={state.busy}
                        onPress={store.dismiss}
                    />
                </View>
                <Label
                    variant="subtitle"
                    accessibilityRole="header"
                    style={styles.title}
                >
                    {request.title}
                </Label>
                {!!request.message && (
                    <Label style={styles.message}>{request.message}</Label>
                )}
                {request.input && (
                    <FormField
                        label={request.input.label}
                        value={value}
                        onChangeText={setValue}
                        maxLength={request.input.maxLength}
                        editable={!state.busy}
                        autoCapitalize="sentences"
                    />
                )}
                <ErrorMessage message={state.error ?? null} />
                <View style={styles.actions}>
                    {ordered.map(({ button, index }) => (
                        <Button
                            key={index}
                            title={button.text ?? 'OK'}
                            variant={
                                button.style === 'destructive'
                                    ? 'danger'
                                    : button.style === 'cancel' || choices > 1
                                      ? 'secondary'
                                      : 'primary'
                            }
                            disabled={state.busy}
                            isLoading={state.busy && state.selected === index}
                            onPress={() => {
                                Keyboard.dismiss();
                                void store.choose(index, value);
                            }}
                        />
                    ))}
                </View>
            </ScrollView>
        </View>
    );
}
const styles = StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: 'rgba(15, 35, 30, 0.48)' },
    center: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: spacing.md,
    },
    card: {
        width: '100%',
        maxWidth: 420,
        maxHeight: '90%',
        backgroundColor: colors.surface,
        borderRadius: radii.xl,
        borderWidth: 1,
        borderColor: colors.border,
        overflow: 'hidden',
    },
    content: { padding: spacing.lg },
    heading: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.md,
    },
    badge: {
        width: 48,
        height: 48,
        borderRadius: radii.md,
        backgroundColor: colors.protection,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dangerBadge: { backgroundColor: colors.errorSurface },
    title: { marginBottom: spacing.sm },
    message: {
        color: colors.textSecondary,
        lineHeight: 23,
        marginBottom: spacing.lg,
    },
    actions: { gap: spacing.sm },
});
