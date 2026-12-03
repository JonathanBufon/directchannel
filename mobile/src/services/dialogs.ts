export type DialogButton = {
    text?: string;
    style?: 'default' | 'cancel' | 'destructive';
    onPress?: (value: string) => void | Promise<void>;
};
export type DialogInput = {
    label: string;
    initialValue?: string;
    maxLength?: number;
    submitText?: string;
    onSubmit: (value: string) => void | Promise<void>;
};
export type DialogRequest = {
    id: number;
    title: string;
    message?: string;
    buttons: DialogButton[];
    input?: DialogInput;
};

// One queue keeps nested error/confirmation dialogs from replacing each other.
export function createDialogStore() {
    let nextId = 0;
    let state: {
        queue: DialogRequest[];
        busy: boolean;
        selected?: number;
        error?: string;
    } = { queue: [], busy: false };
    const listeners = new Set<() => void>();
    const update = (next: typeof state) => {
        state = next;
        listeners.forEach((listener) => listener());
    };
    const enqueue = (request: Omit<DialogRequest, 'id'>) => {
        update({
            ...state,
            queue: [...state.queue, { ...request, id: ++nextId }],
        });
    };
    const choose = async (index: number, value = '') => {
        const current = state.queue[0];
        const button = current?.buttons[index];
        if (!current || !button || state.busy) return;
        update({ ...state, busy: true, selected: index, error: undefined });
        try {
            await button.onPress?.(value);
            update({
                queue: state.queue.filter((item) => item.id !== current.id),
                busy: false,
            });
        } catch (error) {
            update({
                ...state,
                busy: false,
                selected: undefined,
                error:
                    error instanceof Error
                        ? error.message
                        : 'Não foi possível concluir a operação.',
            });
        }
    };
    return {
        subscribe: (listener: () => void) => {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        getSnapshot: () => state,
        alert: (
            title: string,
            message?: string,
            buttons: DialogButton[] = [{ text: 'OK' }],
        ) => {
            enqueue({
                title,
                message,
                buttons: buttons.length ? buttons : [{ text: 'OK' }],
            });
        },
        prompt: (title: string, message: string, input: DialogInput) => {
            enqueue({
                title,
                message,
                input,
                buttons: [
                    { text: 'Cancelar', style: 'cancel' },
                    {
                        text: input.submitText ?? 'Salvar',
                        onPress: input.onSubmit,
                    },
                ],
            });
        },
        choose,
        dismiss: () => {
            if (state.busy) return;
            const current = state.queue[0];
            if (!current) return;
            const cancel = current.buttons.findIndex(
                (button) => button.style === 'cancel',
            );
            if (cancel >= 0) void choose(cancel);
            else update({ queue: state.queue.slice(1), busy: false });
        },
    };
}
