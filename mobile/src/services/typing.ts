// Publish activity only, never draft text. Serialize requests so a slow "true"
// cannot arrive after "false" and leave a stale indicator behind.
export function createTypingReporter(
    send: (typing: boolean) => Promise<unknown>,
) {
    let desired = false,
        lastSent = false,
        lastAt = -Infinity;
    let sending = false,
        dirty = false,
        disposed = false;
    let idle: ReturnType<typeof setTimeout> | undefined;
    const flush = async () => {
        if (sending) {
            dirty = true;
            return;
        }
        if (desired === lastSent && (!desired || Date.now() - lastAt < 2000))
            return;
        const value = desired;
        lastSent = value;
        lastAt = Date.now();
        sending = true;
        dirty = false;
        try {
            await send(value);
        } catch {
            /* A failed optional update expires server-side; retain the send throttle. */
        } finally {
            sending = false;
            if (
                dirty &&
                (desired !== value || (desired && Date.now() - lastAt >= 2000))
            )
                void flush();
        }
    };
    const stop = () => {
        clearTimeout(idle);
        desired = false;
        void flush();
    };
    return {
        changed: (hasText: boolean) => {
            if (disposed) return;
            clearTimeout(idle);
            if (!hasText) {
                stop();
                return;
            }
            desired = true;
            void flush();
            idle = setTimeout(stop, 3000);
        },
        stop,
        dispose: () => {
            disposed = true;
            stop();
        },
    };
}
