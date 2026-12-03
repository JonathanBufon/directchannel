import assert from 'node:assert/strict';
import test from 'node:test';
import nacl from 'tweetnacl';
import { ApiError, createApiClient } from '../src/services/http';
import { createEndpoints } from '../src/services/endpoints';
import {
    decryptFile,
    createIdentity,
    encodeBase64,
    encryptFile,
    Identity,
    openMessage,
    sealMessage,
} from '../src/services/envelope';
import {
    connectConversationRealtime,
    type RealtimeConfiguration,
} from '../src/services/realtime';
import { departGroup } from '../src/services/groups';
import type { Message } from '../src/types/api';

// Run only against the dedicated local server documented in readme.md.
const baseUrl = process.env.DIRECTCHANNEL_TEST_API_URL;
if (
    baseUrl &&
    !['localhost', '127.0.0.1', '[::1]'].includes(new URL(baseUrl).hostname)
)
    throw new Error(
        'Use exclusivamente uma API local ligada ao banco de testes.',
    );
function client() {
    let token: string | null = null;
    const request = createApiClient({
        baseUrl: baseUrl!,
        getToken: async () => token,
        onUnauthorized: async () => {
            token = null;
        },
    });
    const identity = createIdentity();
    return {
        request,
        api: createEndpoints(request),
        identity,
        setToken: (value: string | null) => {
            token = value;
        },
    };
}
const forbidden = (status: number) => (error: unknown) =>
    error instanceof ApiError && error.status === status;
test(
    'mobile endpoint contracts against Laravel, including encrypted round trips',
    { skip: !baseUrl },
    async (t) => {
        const suffix = Date.now().toString(36),
            password = 'integration-password-2026';
        const clients = [client(), client(), client()];
        const users: { id: number; email: string; username: string }[] = [];
        const [alice, bob, charlie] = clients;
        const createdGroups: number[] = [];
        try {
            await t.test(
                'registration, real Sanctum login, me, published keys and search',
                async () => {
                    for (let i = 0; i < clients.length; i++) {
                        const username = `it_${suffix}_${i}`,
                            email = `${username}@example.test`;
                        const result = await clients[i].api.register({
                            name: `Integração ${i}`,
                            username,
                            email,
                            password,
                            password_confirmation: password,
                            device_name: 'Node integration',
                        });
                        assert.ok(result.token.includes('|'));
                        assert.equal(result.user.is_admin, false);
                        clients[i].setToken(result.token);
                        users.push(result.user);
                        assert.equal(
                            (await clients[i].api.me()).id,
                            result.user.id,
                        );
                        const published = await clients[i].api.publishKey(
                            clients[i].identity.publicKey,
                        );
                        assert.equal(
                            published.public_payload,
                            clients[i].identity.publicKey,
                        );
                    }
                    const search = await alice.api.users(users[1].username);
                    assert.ok(search.data.some((u) => u.id === users[1].id));
                    assert.equal(
                        (await alice.api.publicKey(users[1].id)).public_payload,
                        bob.identity.publicKey,
                    );
                    await assert.rejects(alice.api.users('x'), forbidden(422));
                },
            );
            let conversationId = 0,
                message: Message;
            await t.test(
                'profile, private email update, privacy and direct conversation',
                async () => {
                    assert.equal(
                        (
                            await alice.api.updateProfile({
                                name: 'Nome atualizado',
                                username: users[0].username,
                                email: users[0].email,
                            })
                        ).name,
                        'Nome atualizado',
                    );
                    const changedEmail = `changed_${suffix}@example.test`;
                    await assert.rejects(
                        alice.api.updateProfile({
                            name: 'Nome atualizado',
                            username: users[0].username,
                            email: changedEmail,
                        }),
                        forbidden(422),
                    );
                    await alice.api.updateProfile({
                        name: 'Nome atualizado',
                        username: users[0].username,
                        email: changedEmail,
                        current_password: password,
                    });
                    users[0].email = changedEmail;
                    const privacy = await bob.api.updatePrivacy({
                        read_receipts_enabled: true,
                        notification_preview_enabled: false,
                    });
                    assert.equal(privacy.read_receipts_enabled, true);
                    assert.equal(
                        (await bob.api.privacy()).notification_preview_enabled,
                        false,
                    );
                    const direct = await alice.api.createConversation(
                        users[1].id,
                    );
                    conversationId = direct.id;
                    assert.equal(
                        (await alice.api.createConversation(users[1].id)).id,
                        direct.id,
                    );
                    assert.equal(
                        (await bob.api.conversation(direct.id)).participants[0]
                            .user_id,
                        users[0].id,
                    );
                    assert.ok(
                        (await alice.api.conversations()).data.some(
                            (c) => c.id === direct.id,
                        ),
                    );
                },
            );
            await t.test(
                'typing is visible to peers, excludes the sender and stops explicitly',
                async () => {
                    await alice.api.setTyping(conversationId, true);
                    assert.deepEqual(
                        await alice.api.typing(conversationId),
                        [],
                    );
                    const typing = await bob.api.typing(conversationId);
                    assert.deepEqual(
                        typing.map((person) => person.id),
                        [users[0].id],
                    );
                    await assert.rejects(
                        charlie.api.typing(conversationId),
                        forbidden(404),
                    );
                    await alice.api.setTyping(conversationId, false);
                    assert.deepEqual(await bob.api.typing(conversationId), []);
                },
            );
            const recipients = () =>
                Object.fromEntries(
                    users
                        .slice(0, 2)
                        .map((u, i) => [
                            String(u.id),
                            clients[i].identity.publicKey,
                        ]),
                );
            await t.test(
                'real Reverb private subscription receives create, edit and delete invalidations',
                { skip: process.env.DIRECTCHANNEL_TEST_WEBSOCKETS !== '1' },
                async () => {
                    const direct = await alice.api.createConversation(
                        users[2].id,
                    );
                    const keys = {
                        [String(users[0].id)]: alice.identity.publicKey,
                        [String(users[2].id)]: charlie.identity.publicKey,
                    };
                    let listener: (() => void) | undefined;
                    const timers = new Set<ReturnType<typeof setTimeout>>();
                    const next = () =>
                        new Promise<void>((resolve, reject) => {
                            const timer = setTimeout(() => {
                                timers.delete(timer);
                                reject(
                                    new Error(
                                        'WebSocket invalidation timed out',
                                    ),
                                );
                            }, 10000);
                            timers.add(timer);
                            listener = () => {
                                clearTimeout(timer);
                                timers.delete(timer);
                                listener = undefined;
                                resolve();
                            };
                        });
                    const ready = next();
                    const disconnect = connectConversationRealtime({
                        conversationId: direct.id,
                        configuration: async (signal) => {
                            const response = await charlie.request<{
                                data: RealtimeConfiguration;
                            }>(`/conversations/${direct.id}/realtime`, {
                                signal,
                            });
                            assert.equal(response.data.enabled, true);
                            assert.equal(
                                new URL(response.data.url!).hostname,
                                '127.0.0.1',
                            );
                            return response.data;
                        },
                        authorize: (socketId, channel, signal) =>
                            charlie.request('/broadcasting/auth', {
                                method: 'POST',
                                body: {
                                    socket_id: socketId,
                                    channel_name: channel,
                                },
                                signal,
                            }),
                        assertCurrent: async () => {},
                        onChanged: () => listener?.(),
                    });
                    try {
                        await ready;
                        let changed = next();
                        let message = await alice.api.sendMessage(
                            direct.id,
                            sealMessage(
                                { text: 'WS create' },
                                direct.id,
                                users[0].id,
                                alice.identity,
                                keys,
                            ),
                        );
                        await changed;
                        assert.equal(
                            (await charlie.api.messages(direct.id)).data[0].id,
                            message.id,
                        );
                        changed = next();
                        message = await alice.api.editMessage(
                            message.id,
                            sealMessage(
                                { text: 'WS edit' },
                                direct.id,
                                users[0].id,
                                alice.identity,
                                keys,
                            ),
                            message.revision ?? 1,
                        );
                        await changed;
                        assert.equal(
                            (await charlie.api.message(message.id)).revision,
                            message.revision,
                        );
                        changed = next();
                        await alice.api.deleteMessage(
                            message.id,
                            message.revision ?? 1,
                        );
                        await changed;
                        assert.ok(
                            (await charlie.api.message(message.id)).deleted_at,
                        );
                    } finally {
                        disconnect();
                        timers.forEach(clearTimeout);
                    }
                },
            );
            await t.test(
                'encrypted Unicode message, receipt and encrypted attachment download',
                async () => {
                    const text =
                        'Olá, esta mensagem veio do cliente mobile! 🔐';
                    message = await alice.api.sendMessage(
                        conversationId,
                        sealMessage(
                            { text },
                            conversationId,
                            users[0].id,
                            alice.identity,
                            recipients(),
                        ),
                    );
                    const history = await bob.api.messages(conversationId);
                    assert.equal(history.data[0].id, message.id);
                    assert.equal(
                        openMessage(
                            history.data[0].encrypted_body,
                            conversationId,
                            users[0].id,
                            users[1].id,
                            bob.identity,
                            alice.identity.publicKey,
                        ).text,
                        text,
                    );
                    await bob.api.receipt(message.id, true);
                    assert.ok(
                        (await bob.api.messages(conversationId)).data[0].receipt
                            ?.read_at,
                    );
                    const plain = new TextEncoder().encode(
                            'Arquivo confidencial\n',
                        ),
                        encrypted = encryptFile(plain);
                    const form = new FormData();
                    form.append(
                        'file',
                        new Blob([Uint8Array.from(encrypted.bytes).buffer], {
                            type: 'application/octet-stream',
                        }),
                        'encrypted.bin',
                    );
                    const upload = await alice.api.upload(conversationId, form);
                    const file = {
                        name: 'privado.txt',
                        mimeType: 'text/plain',
                        size: plain.length,
                        key: encrypted.key,
                        nonce: encrypted.nonce,
                        uploadId: upload.id,
                    };
                    const sent = await alice.api.sendMessage(
                        conversationId,
                        sealMessage(
                            { file },
                            conversationId,
                            users[0].id,
                            alice.identity,
                            recipients(),
                        ),
                        [upload.id],
                    );
                    const received = (
                        await bob.api.messages(conversationId)
                    ).data.find((m) => m.id === sent.id)!;
                    const content = openMessage(
                        received.encrypted_body,
                        conversationId,
                        users[0].id,
                        users[1].id,
                        bob.identity,
                        alice.identity.publicKey,
                    );
                    assert.equal(content.file?.name, 'privado.txt');
                    const downloaded = await bob.request<Uint8Array>(
                        `/attachments/${received.attachments[0].id}/download`,
                        { responseType: 'bytes' },
                    );
                    assert.deepEqual(
                        decryptFile(
                            downloaded,
                            content.file!.key,
                            content.file!.nonce,
                        ),
                        plain,
                    );
                    await assert.rejects(
                        charlie.request(
                            `/attachments/${received.attachments[0].id}/download`,
                        ),
                        forbidden(404),
                    );
                    const disposable = new FormData();
                    disposable.append(
                        'file',
                        new Blob(['encrypted']),
                        'encrypted.bin',
                    );
                    await alice.api.deleteUpload(
                        (await alice.api.upload(conversationId, disposable)).id,
                    );
                },
            );
            await t.test(
                'history cursors, archive and explicit reopen',
                async () => {
                    for (let i = 0; i < 31; i++)
                        await alice.api.sendMessage(
                            conversationId,
                            sealMessage(
                                { text: `Paginação ${i}` },
                                conversationId,
                                users[0].id,
                                alice.identity,
                                recipients(),
                            ),
                        );
                    const recent = await bob.api.messages(conversationId);
                    assert.equal(recent.data.length, 30);
                    const older = await bob.api.messages(
                        conversationId,
                        recent.meta!.next_before_id!,
                    );
                    assert.ok(older.data.length > 0);
                    assert.ok(
                        older.data.every(
                            (m) => m.id < recent.meta!.next_before_id!,
                        ),
                    );
                    await alice.api.archive(conversationId);
                    assert.ok(
                        !(await alice.api.conversations()).data.some(
                            (c) => c.id === conversationId,
                        ),
                    );
                    await bob.api.sendMessage(
                        conversationId,
                        sealMessage(
                            { text: 'Conversa reaberta' },
                            conversationId,
                            users[1].id,
                            bob.identity,
                            recipients(),
                        ),
                    );
                    assert.ok(
                        !(await alice.api.conversations()).data.some(
                            (c) => c.id === conversationId,
                        ),
                    );
                    assert.equal(
                        (await alice.api.createConversation(users[1].id)).id,
                        conversationId,
                    );
                    assert.ok(
                        (await alice.api.conversations()).data.some(
                            (c) => c.id === conversationId,
                        ),
                    );
                },
            );
            await t.test(
                'conversation aliases, encrypted edits, attachment metadata and deletion',
                async () => {
                    const conversation = await alice.api.updateConversation(
                        conversationId,
                        'Meu teste',
                    );
                    assert.equal(conversation.alias, 'Meu teste');
                    assert.equal(
                        (await bob.api.conversation(conversationId)).alias,
                        null,
                    );
                    const original = await alice.api.sendMessage(
                        conversationId,
                        sealMessage(
                            { text: 'texto original' },
                            conversationId,
                            users[0].id,
                            alice.identity,
                            recipients(),
                        ),
                    );
                    const editedBody = sealMessage(
                        { text: 'texto editado' },
                        conversationId,
                        users[0].id,
                        alice.identity,
                        recipients(),
                    );
                    const edited = await alice.api.editMessage(
                        original.id,
                        editedBody,
                        original.revision ?? 1,
                    );
                    assert.equal(edited.revision, 2);
                    const received = await bob.api.message(original.id);
                    assert.equal(
                        openMessage(
                            received.encrypted_body,
                            conversationId,
                            users[0].id,
                            users[1].id,
                            bob.identity,
                            alice.identity.publicKey,
                        ).text,
                        'texto editado',
                    );
                    await assert.rejects(
                        alice.api.editMessage(original.id, editedBody, 1),
                        forbidden(409),
                    );
                    await assert.rejects(
                        bob.api.deleteMessage(original.id, 2),
                        forbidden(403),
                    );
                    await assert.rejects(
                        charlie.api.message(original.id),
                        forbidden(404),
                    );

                    const plain = new TextEncoder().encode(
                        'arquivo cifrado de teste',
                    );
                    const encrypted = encryptFile(plain);
                    const form = new FormData();
                    form.append(
                        'file',
                        new Blob([Uint8Array.from(encrypted.bytes).buffer]),
                        'encrypted.bin',
                    );
                    const uploaded = await alice.api.upload(
                        conversationId,
                        form,
                    );
                    const metadata = {
                        name: 'original.txt',
                        mimeType: 'text/plain',
                        size: plain.length,
                        key: encrypted.key,
                        nonce: encrypted.nonce,
                        uploadId: uploaded.id,
                    };
                    const attached = await alice.api.sendMessage(
                        conversationId,
                        sealMessage(
                            { file: metadata },
                            conversationId,
                            users[0].id,
                            alice.identity,
                            recipients(),
                        ),
                        [uploaded.id],
                    );
                    const attachmentId = attached.attachments[0].id;
                    const renamed = await alice.api.updateAttachment(
                        attachmentId,
                        sealMessage(
                            { file: { ...metadata, name: 'renomeado.txt' } },
                            conversationId,
                            users[0].id,
                            alice.identity,
                            recipients(),
                        ),
                        attached.revision ?? 1,
                    );
                    const renamedContent = openMessage(
                        renamed.encrypted_body,
                        conversationId,
                        users[0].id,
                        users[1].id,
                        bob.identity,
                        alice.identity.publicKey,
                    );
                    assert.equal(renamedContent.file?.name, 'renomeado.txt');
                    const bytes = await bob.request<Uint8Array>(
                        `/attachments/${attachmentId}/download`,
                        { responseType: 'bytes' },
                    );
                    assert.deepEqual(
                        decryptFile(
                            bytes,
                            renamedContent.file!.key,
                            renamedContent.file!.nonce,
                        ),
                        plain,
                    );
                    await assert.rejects(
                        bob.api.updateAttachment(attachmentId, editedBody, 2),
                        forbidden(403),
                    );
                    const removed = await alice.api.deleteAttachment(
                        attachmentId,
                        renamed.revision!,
                    );
                    assert.equal(removed.attachments.length, 0);
                    await assert.rejects(
                        bob.api.attachment(attachmentId),
                        forbidden(404),
                    );
                    await assert.rejects(
                        bob.request(`/attachments/${attachmentId}/download`),
                        forbidden(404),
                    );
                    const tombstone = await alice.api.deleteMessage(
                        original.id,
                        edited.revision!,
                    );
                    assert.ok(tombstone.deleted_at);
                    assert.equal(
                        (await bob.api.message(original.id)).encrypted_body,
                        '',
                    );
                    assert.equal(
                        (await bob.api.messages(conversationId)).data.find(
                            (m) => m.id === original.id,
                        )?.encrypted_body,
                        '',
                    );
                },
            );
            await t.test(
                'group creation, rename, add/remove member, roles, leave and close',
                async () => {
                    const group = await alice.api.createGroup(
                        'Grupo de integração',
                        [users[1].id],
                    );
                    createdGroups.push(group.id);
                    assert.equal(group.is_responsible, true);
                    assert.equal(
                        (await bob.api.group(group.id)).is_responsible,
                        false,
                    );
                    assert.ok(
                        (await bob.api.groups()).data.some(
                            (g) => g.id === group.id,
                        ),
                    );
                    await alice.api.renameGroup(group.id, 'Grupo renomeado');
                    await alice.api.addMembers(group.id, [users[2].id]);
                    const allRecipients = Object.fromEntries(
                        users.map((u, i) => [
                            String(u.id),
                            clients[i].identity.publicKey,
                        ]),
                    );
                    const sent = await alice.api.sendMessage(
                        group.conversation_id,
                        sealMessage(
                            { text: 'Olá, grupo' },
                            group.conversation_id,
                            users[0].id,
                            alice.identity,
                            allRecipients,
                        ),
                    );
                    for (const index of [1, 2]) {
                        const m = (
                            await clients[index].api.messages(
                                group.conversation_id,
                            )
                        ).data.find((m) => m.id === sent.id)!;
                        assert.equal(
                            openMessage(
                                m.encrypted_body,
                                group.conversation_id,
                                users[0].id,
                                users[index].id,
                                clients[index].identity,
                                alice.identity.publicKey,
                            ).text,
                            'Olá, grupo',
                        );
                    }
                    await alice.api.removeMember(group.id, users[2].id);
                    await assert.rejects(
                        charlie.api.group(group.id),
                        forbidden(404),
                    );
                    await alice.api.responsible(group.id, users[1].id, true);
                    assert.equal(
                        (await bob.api.group(group.id)).is_responsible,
                        true,
                    );
                    await alice.api.responsible(group.id, users[1].id, false);
                    await assert.rejects(
                        alice.api.leaveGroup(group.id),
                        forbidden(422),
                    );
                    await alice.api.leaveGroup(group.id, users[1].id);
                    assert.equal(
                        (await bob.api.group(group.id)).is_responsible,
                        true,
                    );
                    const soleMember = await bob.api.group(group.id);
                    assert.equal(soleMember.member_count, 1);
                    await departGroup(bob.api, soleMember);
                    await assert.rejects(
                        bob.api.group(group.id),
                        forbidden(404),
                    );
                },
            );
            let reportId = 0;
            await t.test(
                'block, unblock, reports and non-admin authorization',
                async () => {
                    await alice.api.block(users[1].id);
                    assert.ok(
                        (await alice.api.blocks()).data.some(
                            (u) => u.id === users[1].id,
                        ),
                    );
                    await assert.rejects(
                        alice.api.sendMessage(
                            conversationId,
                            sealMessage(
                                { text: 'Bloqueada' },
                                conversationId,
                                users[0].id,
                                alice.identity,
                                recipients(),
                            ),
                        ),
                        forbidden(403),
                    );
                    await alice.api.unblock(users[1].id);
                    reportId = (
                        await alice.api.report(
                            users[1].id,
                            'Spam ou mensagens repetitivas',
                            'Relato de teste de integração.',
                        )
                    ).id;
                    await assert.rejects(alice.api.dashboard(), forbidden(403));
                    await alice.api.forgot(
                        `nonexistent_${suffix}@example.test`,
                    );
                    await assert.rejects(
                        alice.api.reset({
                            email: users[0].email,
                            code: '000000',
                            password,
                            password_confirmation: password,
                        }),
                        forbidden(422),
                    );
                },
            );
            await t.test(
                'admin counters, filters, block/unblock, conclude/archive, settings',
                async () => {
                    const admin = client();
                    const session = await admin.api.login({
                        email: 'admin@example.com',
                        password: 'password',
                        device_name: 'integration admin',
                    });
                    admin.setToken(session.token);
                    try {
                        assert.equal(session.user.is_admin, true);
                        assert.equal(
                            typeof (await admin.api.dashboard()).active_users,
                            'number',
                        );
                        assert.ok(
                            (
                                await admin.api.adminUsers(users[1].username)
                            ).data.some((u) => u.id === users[1].id),
                        );
                        await admin.api.blockAccount(
                            String(users[1].id),
                            'Bloqueio de teste',
                        );
                        assert.equal(
                            (await admin.api.adminUser(String(users[1].id)))
                                .is_blocked,
                            true,
                        );
                        assert.equal((await bob.api.me()).id, users[1].id);
                        await assert.rejects(
                            bob.api.login({
                                email: users[1].email,
                                password,
                                device_name: 'blocked login',
                            }),
                            forbidden(403),
                        );
                        await admin.api.unblockAccount(String(users[1].id));
                        bob.setToken(
                            (
                                await bob.api.login({
                                    email: users[1].email,
                                    password,
                                    device_name: 'unblocked',
                                })
                            ).token,
                        );
                        assert.ok(
                            (
                                await admin.api.adminReports('recebida')
                            ).data.some((r) => r.id === reportId),
                        );
                        assert.equal(
                            (await admin.api.adminReport(String(reportId)))
                                .reported_user_id,
                            users[1].id,
                        );
                        await admin.api.concludeReport(
                            String(reportId),
                            'Relato analisado.',
                        );
                        assert.equal(
                            (await admin.api.adminReport(String(reportId)))
                                .status,
                            'concluida',
                        );
                        await admin.api.archiveReport(String(reportId));
                        assert.ok(
                            (await admin.api.settings()).max_upload_bytes > 0,
                        );
                    } finally {
                        await admin.api.logout();
                    }
                },
            );
            await t.test(
                'logout revokes access and login creates a valid new session',
                async () => {
                    await charlie.api.logout();
                    await assert.rejects(charlie.api.me(), forbidden(401));
                    charlie.setToken(
                        (
                            await charlie.api.login({
                                email: users[2].email,
                                password,
                                device_name: 'relogin',
                            })
                        ).token,
                    );
                    assert.equal((await charlie.api.me()).id, users[2].id);
                },
            );
        } finally {
            for (const id of createdGroups)
                for (const c of clients)
                    await c.api.closeGroup(id).catch(() => undefined);
            for (let i = 0; i < users.length; i++)
                await clients[i].api.deleteAccount(password).catch((error) => {
                    console.error(
                        'Limpeza de conta de teste falhou:',
                        error.message,
                    );
                });
        }
    },
);
