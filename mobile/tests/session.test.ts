import assert from 'node:assert/strict';
import test from 'node:test';
import { createSessionStore, UserProfile } from '../src/services/session';
const user = (id: string): UserProfile => ({
    id,
    name: id,
    username: id,
    email: `${id}@example.test`,
});
function store() {
    let token: string | null = null,
        profile: UserProfile | null = null;
    const persistence = {
        readToken: async () => token,
        readProfile: async () => profile,
        writeToken: async (value: string) => {
            token = value;
        },
        writeProfile: async (value: UserProfile) => {
            profile = value;
        },
        clear: async () => {
            token = null;
            profile = null;
        },
    };
    return { sessions: createSessionStore(persistence), persistence };
}
test('late unauthorized responses cannot clear a newer login', async () => {
    const { sessions } = store();
    await sessions.replace('alice-token', user('alice'));
    await sessions.replace('bob-token', user('bob'));
    assert.equal(await sessions.clear('alice-token'), false);
    assert.equal((await sessions.snapshot()).token, 'bob-token');
});
test('a pending session clear is serialized with a subsequent login', async () => {
    const { sessions, persistence } = store();
    await sessions.replace('alice-token', user('alice'));
    let release!: () => void;
    const clear = persistence.clear;
    persistence.clear = async () => {
        await new Promise<void>((resolve) => {
            release = resolve;
        });
        await clear();
    };
    const clearing = sessions.clear('alice-token');
    await new Promise((resolve) => setImmediate(resolve));
    const replacement = sessions.replace('bob-token', user('bob'));
    release();
    await clearing;
    await replacement;
    assert.deepEqual(await sessions.snapshot(), {
        token: 'bob-token',
        user: { ...user('bob'), avatarUri: null },
    });
});
test('late profile responses cannot overwrite a different account or recreate logout state', async () => {
    const { sessions } = store();
    await sessions.replace('alice-token', user('alice'));
    await sessions.replace('bob-token', user('bob'));
    assert.equal(await sessions.update('alice-token', user('alice')), false);
    await sessions.clear('bob-token');
    assert.equal(await sessions.update('bob-token', user('bob')), false);
    assert.deepEqual(await sessions.snapshot(), { token: null, user: null });
});
test('profile updates preserve local avatars and account changes do not inherit them', async () => {
    const { sessions } = store();
    await sessions.replace('a', user('alice'));
    await sessions.update('a', {
        ...user('alice'),
        avatarUri: 'file://avatar',
    });
    await sessions.update('a', { ...user('alice'), name: 'Updated' });
    assert.equal((await sessions.snapshot()).user?.avatarUri, 'file://avatar');
    await sessions.replace('b', user('bob'));
    assert.equal((await sessions.snapshot()).user?.avatarUri, null);
});
test('partially failed logins do not expose mismatched tokens and profiles', async () => {
    const { sessions, persistence } = store();
    await sessions.replace('a', user('alice'));
    persistence.writeToken = async () => {
        throw new Error('Keychain unavailable');
    };
    await assert.rejects(sessions.replace('b', user('bob')));
    assert.deepEqual(await sessions.snapshot(), { token: null, user: null });
});

test('server profile photo restores on a fresh device and overrides obsolete temporary paths', async () => {
    const { sessions } = store();
    const photo = 'data:image/jpeg;base64,compressed-photo';
    await sessions.replace('a', { ...user('alice'), avatarUri: photo });
    assert.equal((await sessions.snapshot()).user?.avatarUri, photo);
    await sessions.update('a', {
        ...user('alice'),
        avatarUri: 'file:///old-cache.jpg',
    });
    await sessions.replace('new-login', { ...user('alice'), avatarUri: photo });
    assert.equal((await sessions.snapshot()).user?.avatarUri, photo);
    await sessions.replace('removed-on-server', {
        ...user('alice'),
        avatarUri: null,
    });
    assert.equal((await sessions.snapshot()).user?.avatarUri, null);
});
