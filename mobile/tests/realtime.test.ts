import assert from 'node:assert/strict';
import test from 'node:test';
import {
    connectConversationRealtime,
    type RealtimeSocket,
    type RealtimeOptions,
} from '../src/services/realtime';

class Socket implements RealtimeSocket {
    readyState = 1;
    sent: any[] = [];
    closed = false;
    onmessage: RealtimeSocket['onmessage'] = null;
    onerror: RealtimeSocket['onerror'] = null;
    onclose: RealtimeSocket['onclose'] = null;
    send(data: string) {
        this.sent.push(JSON.parse(data));
    }
    close() {
        this.closed = true;
    }
    receive(event: string, data: unknown = {}, channel?: string) {
        this.onmessage?.({
            data: JSON.stringify({
                event,
                data: JSON.stringify(data),
                channel,
            }),
        });
    }
}
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));
const channel = 'private-conversation.3.participant.5.access.7';
function setup(extras: Partial<RealtimeOptions> = {}) {
    const sockets: Socket[] = [];
    const states: boolean[] = [];
    let changed = 0;
    const stop = connectConversationRealtime({
        conversationId: 3,
        configuration: async () => ({
            enabled: true,
            url: 'wss://api.example.test/app/key?protocol=7',
            channel,
        }),
        authorize: async (id, requestedChannel) => {
            assert.equal(id, '123.456');
            assert.equal(requestedChannel, channel);
            return { auth: 'public-key:signed-authorization' };
        },
        assertCurrent: async () => {},
        onChanged: () => {
            changed++;
        },
        onState: (value) => {
            states.push(value);
        },
        socket: () => {
            const socket = new Socket();
            sockets.push(socket);
            return socket;
        },
        ...extras,
    });
    return { sockets, states, stop, changed: () => changed };
}
async function subscribe(socket: Socket) {
    socket.receive('pusher:connection_established', { socket_id: '123.456' });
    await settle();
    socket.receive('pusher_internal:subscription_succeeded', {}, channel);
    await settle();
}
test('private auth and subscription reconcile state; only events for this conversation invalidate history', async () => {
    const runtime = setup();
    await settle();
    const socket = runtime.sockets[0];
    socket.receive('message.changed', { conversation_id: 3 }, channel);
    assert.equal(runtime.changed(), 0);
    await subscribe(socket);
    assert.deepEqual(socket.sent[0], {
        event: 'pusher:subscribe',
        data: { channel, auth: 'public-key:signed-authorization' },
    });
    assert.equal(runtime.changed(), 1);
    socket.receive('pusher_internal:subscription_succeeded', {}, channel);
    socket.receive('message.changed', { conversation_id: 4 }, channel);
    socket.receive(
        'message.changed',
        { conversation_id: 3 },
        'private-some-other-channel',
    );
    socket.onmessage?.({ data: 'null' });
    socket.onmessage?.({ data: 'not JSON' });
    await settle();
    assert.equal(runtime.changed(), 1);
    socket.receive(
        'message.changed',
        { conversation_id: 3, message_id: 8, revision: 2 },
        channel,
    );
    await settle();
    assert.equal(runtime.changed(), 2);
    socket.receive('pusher:ping');
    assert.equal(socket.sent.at(-1).event, 'pusher:pong');
    runtime.stop();
    assert.equal(socket.closed, true);
});
test('reconnect resubscribes and triggers catch-up; dispose cancels future retries', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
    const runtime = setup();
    await settle();
    await subscribe(runtime.sockets[0]);
    runtime.sockets[0].onclose?.();
    assert.equal(runtime.sockets[0].closed, true);
    t.mock.timers.tick(1000);
    await settle();
    await subscribe(runtime.sockets[1]);
    assert.equal(runtime.changed(), 2);
    runtime.stop();
    t.mock.timers.tick(60000);
    await settle();
    assert.equal(runtime.sockets.length, 2);
});
test('a late auth response after blur cannot subscribe or update another screen', async () => {
    let authorize!: (value: { auth: string }) => void;
    let signal: AbortSignal | undefined;
    const runtime = setup({
        authorize: async (_id, _channel, currentSignal) => {
            signal = currentSignal;
            return new Promise((resolve) => {
                authorize = resolve;
            });
        },
    });
    await settle();
    const socket = runtime.sockets[0];
    socket.receive('pusher:connection_established', { socket_id: '123.456' });
    await settle();
    runtime.stop();
    authorize({ auth: 'late-signature' });
    await settle();
    assert.equal(signal?.aborted, true);
    assert.deepEqual(socket.sent, []);
    assert.equal(runtime.changed(), 0);
});
test('a changed login cannot process a previously authorized WebSocket event', async () => {
    let current = true;
    const runtime = setup({
        assertCurrent: async () => {
            if (!current) throw new Error('session changed');
        },
    });
    await settle();
    await subscribe(runtime.sockets[0]);
    current = false;
    runtime.sockets[0].receive(
        'message.changed',
        { conversation_id: 3 },
        channel,
    );
    await settle();
    assert.equal(runtime.changed(), 1);
    assert.equal(runtime.sockets[0].closed, true);
    runtime.stop();
});
