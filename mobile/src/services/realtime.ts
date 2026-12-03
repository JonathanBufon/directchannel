export type RealtimeConfiguration = {
    enabled: boolean;
    url: string | null;
    channel: string | null;
};
export interface RealtimeSocket {
    readyState: number;
    send(data: string): void;
    close(): void;
    onmessage: ((event: { data: unknown }) => void) | null;
    onerror: (() => void) | null;
    onclose: (() => void) | null;
}
export interface RealtimeOptions {
    conversationId: number;
    configuration(signal: AbortSignal): Promise<RealtimeConfiguration>;
    authorize(
        socketId: string,
        channel: string,
        signal: AbortSignal,
    ): Promise<{ auth: string }>;
    assertCurrent(): Promise<void>;
    onChanged(): void;
    onState?(connected: boolean): void;
    socket?: (url: string) => RealtimeSocket;
}

// Reverb speaks the Pusher protocol. Only invalidation metadata travels here;
// message bodies are fetched through the existing authorized/encrypted REST path.
export function connectConversationRealtime(options: RealtimeOptions) {
    let stopped = false;
    let generation = 0;
    let failures = 0;
    let socket: RealtimeSocket | undefined;
    let controller: AbortController | undefined;
    let reconnect: ReturnType<typeof setTimeout> | undefined;
    let handshake: ReturnType<typeof setTimeout> | undefined;
    let heartbeat: ReturnType<typeof setInterval> | undefined;
    let pong: ReturnType<typeof setTimeout> | undefined;
    const clearConnection = () => {
        clearTimeout(handshake);
        clearInterval(heartbeat);
        clearTimeout(pong);
        controller?.abort();
        const previous = socket;
        socket = undefined;
        if (previous) {
            previous.onclose = previous.onerror = previous.onmessage = null;
            previous.close();
        }
    };
    const retry = () => {
        if (stopped) return;
        generation++;
        clearConnection();
        options.onState?.(false);
        clearTimeout(reconnect);
        reconnect = setTimeout(
            () => {
                void connect();
            },
            Math.min(30000, 1000 * 2 ** Math.min(failures++, 5)),
        );
    };
    const connect = async () => {
        const current = ++generation;
        const request = new AbortController();
        controller = request;
        const valid = () =>
            !stopped && current === generation && !request.signal.aborted;
        try {
            const configuration = await options.configuration(request.signal);
            await options.assertCurrent();
            if (!valid()) return;
            if (
                !configuration.enabled ||
                !configuration.url ||
                !configuration.channel
            ) {
                retry();
                return;
            }
            if (
                !/^wss?:\/\//.test(configuration.url) ||
                !configuration.channel.startsWith('private-conversation.')
            ) {
                retry();
                return;
            }
            const connection = (
                options.socket ??
                ((url) => new WebSocket(url) as unknown as RealtimeSocket)
            )(configuration.url);
            socket = connection;
            let subscribed = false;
            let authenticating = false;
            const send = (event: string, data: unknown) => {
                if (valid() && connection.readyState === 1)
                    try {
                        connection.send(JSON.stringify({ event, data }));
                    } catch {
                        retry();
                    }
            };
            handshake = setTimeout(retry, 15000);
            connection.onerror = connection.onclose = () => {
                if (valid()) retry();
            };
            connection.onmessage = (message) => {
                if (!valid() || typeof message.data !== 'string') return;
                let frame: { event?: string; channel?: string; data?: any };
                try {
                    frame = JSON.parse(message.data);
                } catch {
                    return;
                }
                if (
                    !frame ||
                    typeof frame !== 'object' ||
                    typeof frame.event !== 'string'
                )
                    return;
                if (typeof frame.data === 'string') {
                    try {
                        frame.data = JSON.parse(frame.data);
                    } catch {
                        return;
                    }
                }
                if (frame.event === 'pusher:ping') {
                    send('pusher:pong', {});
                    return;
                }
                if (frame.event === 'pusher:pong') {
                    clearTimeout(pong);
                    return;
                }
                if (frame.event === 'pusher:error') {
                    retry();
                    return;
                }
                if (frame.event === 'pusher:connection_established') {
                    if (
                        authenticating ||
                        typeof frame.data?.socket_id !== 'string'
                    )
                        return;
                    authenticating = true;
                    void (async () => {
                        try {
                            const auth = await options.authorize(
                                frame.data.socket_id,
                                configuration.channel!,
                                request.signal,
                            );
                            await options.assertCurrent();
                            if (!valid()) return;
                            if (typeof auth.auth !== 'string' || !auth.auth) {
                                retry();
                                return;
                            }
                            send('pusher:subscribe', {
                                channel: configuration.channel,
                                auth: auth.auth,
                            });
                        } catch {
                            if (valid()) retry();
                        }
                    })();
                    return;
                }
                if (frame.channel !== configuration.channel) return;
                if (frame.event === 'pusher_internal:subscription_succeeded') {
                    if (subscribed) return;
                    subscribed = true;
                    clearInterval(heartbeat);
                    clearTimeout(handshake);
                    failures = 0;
                    options.onState?.(true);
                    heartbeat = setInterval(() => {
                        send('pusher:ping', {});
                        clearTimeout(pong);
                        pong = setTimeout(retry, 10000);
                    }, 20000);
                    // Reconcile messages missed before subscription or during a disconnection.
                    void options
                        .assertCurrent()
                        .then(() => {
                            if (valid()) options.onChanged();
                        })
                        .catch(() => {
                            if (valid()) retry();
                        });
                    return;
                }
                if (
                    !subscribed ||
                    frame.event !== 'message.changed' ||
                    frame.data?.conversation_id !== options.conversationId
                )
                    return;
                void options
                    .assertCurrent()
                    .then(() => {
                        if (valid()) options.onChanged();
                    })
                    .catch(() => {
                        if (valid()) retry();
                    });
            };
        } catch {
            if (valid()) retry();
        }
    };
    void connect();
    return () => {
        stopped = true;
        generation++;
        clearTimeout(reconnect);
        clearConnection();
        options.onState?.(false);
    };
}
