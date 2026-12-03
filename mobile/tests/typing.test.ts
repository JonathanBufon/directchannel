import assert from 'node:assert/strict';
import test from 'node:test';
import { createTypingReporter } from '../src/services/typing';
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

test('typing heartbeats are throttled and expire after a pause', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 10000 });
    const sent: boolean[] = [];
    const reporter = createTypingReporter(async (typing) => {
        sent.push(typing);
    });
    reporter.changed(true);
    await settle();
    for (let i = 0; i < 5; i++) reporter.changed(true);
    await settle();
    assert.deepEqual(sent, [true]);
    t.mock.timers.tick(2000);
    reporter.changed(true);
    await settle();
    assert.deepEqual(sent, [true, true]);
    t.mock.timers.tick(3000);
    await settle();
    assert.deepEqual(sent, [true, true, false]);
    reporter.dispose();
});
test('clear, blur and dispose stop typing, and disposed screens never publish again', async () => {
    const sent: boolean[] = [];
    const reporter = createTypingReporter(async (typing) => {
        sent.push(typing);
    });
    reporter.changed(true);
    await settle();
    reporter.changed(false);
    await settle();
    reporter.changed(true);
    await settle();
    reporter.stop();
    await settle();
    reporter.changed(true);
    await settle();
    reporter.dispose();
    await settle();
    reporter.changed(true);
    await settle();
    assert.deepEqual(sent, [true, false, true, false, true, false]);
});
test('a stop is sent after a slow in-flight heartbeat, without overlapping requests', async () => {
    const sent: boolean[] = [];
    let finish!: () => void;
    const reporter = createTypingReporter(async (typing) => {
        sent.push(typing);
        if (typing)
            await new Promise<void>((resolve) => {
                finish = resolve;
            });
    });
    reporter.changed(true);
    reporter.dispose();
    assert.deepEqual(sent, [true]);
    finish();
    await settle();
    assert.deepEqual(sent, [true, false]);
});
