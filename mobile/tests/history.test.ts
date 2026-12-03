import assert from 'node:assert/strict';
import test from 'node:test';
import { createActivityGate } from '../src/services/activity';
import { catchUpMessages } from '../src/services/history';
import type { Message } from '../src/types/api';

test('an old screen lifetime remains invalid after blur and refocus', () => {
    const gate = createActivityGate(),
        first = gate.begin();
    first.cancel();
    const second = gate.begin();
    assert.equal(first.isCurrent(), false);
    assert.equal(first.signal.aborted, true);
    assert.equal(second.isCurrent(), true);
    const third = gate.begin();
    assert.equal(second.isCurrent(), false);
    assert.equal(third.isCurrent(), true);
});
test('history catch-up bridges multiple pages after backgrounding', async () => {
    const calls: (number | undefined)[] = [];
    const result = await catchUpMessages(async (before) => {
        calls.push(before);
        const top = before ? before - 1 : 100;
        const data = Array.from(
            { length: 30 },
            (_, i) => ({ id: top - i }) as Message,
        );
        return { data, meta: { next_before_id: data.at(-1)!.id } };
    }, 35);
    assert.deepEqual(calls, [undefined, 71, 41]);
    assert.equal(result.messages.length, 90);
    assert.equal(result.latestId, 100);
    assert.equal(result.oldestId, 11);
});
test('a failed older-page fetch does not advance the callers saved cursor', async () => {
    let cursor = 35;
    await assert.rejects(async () => {
        const window = await catchUpMessages(async (before) => {
            if (before) throw new Error('offline');
            return {
                data: Array.from(
                    { length: 30 },
                    (_, i) => ({ id: 100 - i }) as Message,
                ),
                meta: { next_before_id: 71 },
            };
        }, cursor);
        cursor = window.latestId!;
    });
    assert.equal(cursor, 35);
});
test('a non-advancing server cursor cannot cause an infinite fetch loop', async () => {
    await assert.rejects(
        catchUpMessages(
            async () => ({
                data: Array.from(
                    { length: 30 },
                    (_, i) => ({ id: 100 - i }) as Message,
                ),
                meta: { next_before_id: 71 },
            }),
            35,
        ),
        /cursor/,
    );
});

test('polling revisits loaded older messages so edits and deletions propagate', async () => {
    const calls: (number | undefined)[] = [];
    const result = await catchUpMessages(
        async (before) => {
            calls.push(before);
            const top = before ? before - 1 : 100;
            const data = Array.from(
                { length: 30 },
                (_, i) => ({ id: top - i }) as Message,
            );
            return { data, meta: { next_before_id: data.at(-1)!.id } };
        },
        100,
        20,
    );
    assert.deepEqual(calls, [undefined, 71, 41]);
    assert.ok(result.messages.some((message) => message.id === 20));
});

test('an older response cannot overwrite an edited message or deletion marker', async () => {
    const { mergeMessageHistory, sameMessageContent } =
        await import('../src/services/history');
    const original = {
        id: 1,
        encrypted_body: 'old',
        attachments: [],
        revision: 1,
    } as unknown as Message;
    const edited = { ...original, encrypted_body: 'new', revision: 2 };
    const deleted = {
        ...edited,
        encrypted_body: '',
        revision: 3,
        deleted_at: '2026-12-03T00:00:00Z',
    };
    const previous = [{ id: '1', source: deleted }];
    assert.equal(
        mergeMessageHistory(previous, [{ id: '1', source: edited }])[0].source,
        deleted,
    );
    assert.equal(sameMessageContent(original, edited), false);
    assert.equal(sameMessageContent(edited, deleted), false);
    assert.equal(
        sameMessageContent(edited, {
            ...edited,
            attachments: [{ id: 1, size_bytes: 10 }],
        }),
        false,
    );
    assert.equal(sameMessageContent(edited, { ...edited }), true);
});
