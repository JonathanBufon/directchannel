// A cancelled screen lifetime stays cancelled even after the same screen regains focus.
export function createActivityGate() {
    let active: AbortController | undefined;
    return {
        begin() {
            active?.abort();
            const controller = new AbortController();
            active = controller;
            return {
                signal: controller.signal,
                isCurrent: () =>
                    active === controller && !controller.signal.aborted,
                cancel: () => controller.abort(),
            };
        },
    };
}
