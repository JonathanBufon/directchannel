import assert from 'node:assert/strict';
import test from 'node:test';
import { departureMode, departGroup } from '../src/services/groups';
import type { Group } from '../src/types/api';
const group = (
    members: { id: number; is_responsible: boolean }[],
    responsible = true,
) =>
    ({
        id: 42,
        is_responsible: responsible,
        member_count: members.length,
        members,
    }) as Group;
test('the final participant closes the group instead of calling the transfer-only leave endpoint', async () => {
    const g = group([{ id: 1, is_responsible: true }]),
        actions: unknown[] = [];
    assert.equal(departureMode(g), 'close');
    await departGroup(
        {
            closeGroup: async (id) => {
                actions.push(['close', id]);
            },
            leaveGroup: async () => {
                assert.fail('leave is invalid for the final responsible');
            },
        },
        g,
    );
    assert.deepEqual(actions, [['close', 42]]);
});
test('the final responsible transfers to an active successor', async () => {
    const g = group([
        { id: 1, is_responsible: true },
        { id: 2, is_responsible: false },
    ]);
    assert.equal(departureMode(g), 'transfer');
    const actions: unknown[] = [];
    const api = {
        closeGroup: async () => {
            assert.fail('must transfer');
        },
        leaveGroup: async (id: number, successor?: number) => {
            actions.push([id, successor]);
        },
    };
    await assert.rejects(departGroup(api, g), /Escolha/);
    await assert.rejects(departGroup(api, g, 99), /Escolha/);
    await departGroup(api, g, 2);
    assert.deepEqual(actions, [[42, 2]]);
});
test('ordinary members and one of multiple responsibles leave without transferring', () => {
    const members = [
        { id: 1, is_responsible: true },
        { id: 2, is_responsible: true },
    ];
    assert.equal(departureMode(group(members)), 'leave');
    assert.equal(departureMode(group(members, false)), 'leave');
});
