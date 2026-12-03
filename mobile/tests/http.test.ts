import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError, createApiClient } from '../src/services/http';
const client = (fetcher: typeof fetch, extras = {}) =>
    createApiClient({
        baseUrl: 'http://localhost/api/',
        getToken: async () => 'real-sanctum-token',
        onUnauthorized: async () => {},
        fetcher,
        ...extras,
    });
test('sends JSON, Accept and the actual Bearer token', async () => {
    const request = client(async (url, options) => {
        assert.equal(url, 'http://localhost/api/me');
        assert.deepEqual(options?.headers, {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            Authorization: 'Bearer real-sanctum-token',
        });
        assert.equal(options?.body, '{"name":"João"}');
        return new Response('{"data":{"name":"João"}}');
    });
    assert.deepEqual(
        await request('/me', { method: 'PATCH', body: { name: 'João' } }),
        { data: { name: 'João' } },
    );
});
test('login does not send a stale token or clear another session on 401', async () => {
    let expired = false;
    const request = client(
        async (_, options) => {
            assert.equal((options?.headers as any).Authorization, undefined);
            return new Response('{"message":"Credenciais inválidas"}', {
                status: 401,
            });
        },
        {
            onUnauthorized: async () => {
                expired = true;
            },
        },
    );
    await assert.rejects(
        request('/login', { authenticated: false }),
        (e: ApiError) =>
            e.status === 401 && e.message === 'Credenciais inválidas',
    );
    assert.equal(expired, false);
});
test('authenticated 401 invalidates the exact rejected token', async () => {
    let rejected: string | undefined;
    const request = client(async () => new Response('{}', { status: 401 }), {
        onUnauthorized: async (token: string) => {
            rejected = token;
        },
    });
    await assert.rejects(request('/me'), ApiError);
    assert.equal(rejected, 'real-sanctum-token');
});
test('validation errors retain their fields and server messages', async () => {
    const request = client(
        async () =>
            new Response(
                JSON.stringify({
                    message: 'Inválido',
                    errors: {
                        email: ['E-mail já cadastrado.'],
                        password: ['Use oito caracteres.'],
                    },
                }),
                { status: 422 },
            ),
    );
    await assert.rejects(
        request('/register'),
        (e: ApiError) =>
            e.status === 422 &&
            e.errors?.email[0] === 'E-mail já cadastrado.' &&
            e.message.includes('Use oito caracteres.'),
    );
});
test('multipart leaves the boundary to fetch; 204 is accepted', async () => {
    const form = new FormData();
    form.append('file', new Blob(['ciphertext']), 'encrypted.bin');
    const request = client(async (_, options) => {
        assert.equal((options?.headers as any)['Content-Type'], undefined);
        assert.equal(options?.body, form);
        return new Response(null, { status: 204 });
    });
    assert.equal(
        await request('/uploads/1', { method: 'POST', body: form }),
        undefined,
    );
});
test('binary responses preserve exact ciphertext bytes', async () => {
    const request = client(
        async () => new Response(new Uint8Array([0, 255, 13, 10])),
    );
    assert.deepEqual(
        await request('/attachments/1/download', { responseType: 'bytes' }),
        new Uint8Array([0, 255, 13, 10]),
    );
});
test('timeouts and non-JSON proxy failures become useful errors', async () => {
    const request = client(
        async (_, options) =>
            new Promise((_, reject) => {
                options?.signal?.addEventListener('abort', () =>
                    reject(new Error('aborted')),
                );
            }),
        { timeoutMs: 10 },
    );
    await assert.rejects(
        request('/me'),
        (e: ApiError) => e.status === 0 && e.message.includes('demorou'),
    );
    await assert.rejects(
        client(async () => new Response('<html>proxy</html>', { status: 502 }))(
            '/me',
        ),
        (e: ApiError) => e.status === 502,
    );
});
test('external URL paths cannot leak the Bearer token', async () => {
    let called = false;
    const request = client(async () => {
        called = true;
        return new Response('{}');
    });
    await assert.rejects(request('//evil.example/steal'));
    assert.equal(called, false);
});

test('successful responses from a previous session are discarded', async () => {
    let token = 'alice';
    const request = createApiClient({
        baseUrl: 'http://localhost/api',
        getToken: async () => token,
        onUnauthorized: async () => {},
        fetcher: async () => {
            token = 'bob';
            return new Response('{"data":{"id":1}}');
        },
    });
    await assert.rejects(request('/me'), /sessão mudou/);
});

test('a bound request cannot submit an old draft under a new account', async () => {
    let called = false;
    const request = createApiClient({
        baseUrl: 'http://localhost/api',
        getToken: async () => 'bob',
        onUnauthorized: async () => {},
        fetcher: async () => {
            called = true;
            return new Response('{}');
        },
    });
    await assert.rejects(
        request('/conversations/1/messages', {
            method: 'POST',
            body: { draft: 'alice' },
            expectedToken: 'alice',
        }),
        /sessão mudou/,
    );
    assert.equal(called, false);
});

test('leaving a screen cancels its request without an error log', async (t) => {
    const log = t.mock.method(console, 'error', () => {});
    const controller = new AbortController();
    const request = client(
        async (_, options) =>
            new Promise((_, reject) => {
                options?.signal?.addEventListener('abort', () =>
                    reject(new Error('fetch request canceled')),
                );
                controller.abort();
            }),
    );
    await assert.rejects(
        request('/conversations/1/messages', { signal: controller.signal }),
        (error: ApiError) =>
            error.status === 0 && error.message === 'Operação cancelada.',
    );
    assert.equal(log.mock.callCount(), 0);
});
test('an already canceled screen never starts a network request', async (t) => {
    const log = t.mock.method(console, 'error', () => {});
    let fetched = false;
    const controller = new AbortController();
    controller.abort();
    const request = client(async () => {
        fetched = true;
        return new Response('{}');
    });
    await assert.rejects(
        request('/me', { signal: controller.signal }),
        /Operação cancelada/,
    );
    assert.equal(fetched, false);
    assert.equal(log.mock.callCount(), 0);
});
test('missing public keys have a useful message and retain 404 for identity initialization', async (t) => {
    const { createEndpoints } = await import('../src/services/endpoints');
    const log = t.mock.method(console, 'error', () => {});
    const api = createEndpoints(
        client(
            async () =>
                new Response(
                    JSON.stringify({
                        message:
                            'No query results for model [App\\Models\\PublicKeyMaterial].',
                    }),
                    { status: 404 },
                ),
        ),
    );
    await assert.rejects(
        api.publicKey(7),
        (error: ApiError) =>
            error.status === 404 &&
            error.message.includes('chave de segurança') &&
            !error.message.includes('App\\Models'),
    );
    assert.equal(log.mock.callCount(), 0);
});
