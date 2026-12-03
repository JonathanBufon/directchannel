import assert from 'node:assert/strict';
import test from 'node:test';
import nacl from 'tweetnacl';
import {
    decodeBase64,
    decodeJson,
    decryptFile,
    createIdentity,
    encodeBase64,
    encodeJson,
    encryptFile,
    Identity,
    openMessage,
    sealMessage,
    messageRecipientIds,
} from '../src/services/envelope';
function identity(): Identity {
    return createIdentity();
}
test('editing keeps the original recipients and does not disclose history to new group members', () => {
    const alice = identity(),
        bob = identity(),
        newcomer = identity();
    const original = sealMessage({ text: 'original' }, 9, 1, alice, {
        1: alice.publicKey,
        2: bob.publicKey,
    });
    const currentKeys: Record<number, string> = {
        1: alice.publicKey,
        2: bob.publicKey,
        3: newcomer.publicKey,
    };
    const recipients = Object.fromEntries(
        messageRecipientIds(original).map((id) => [
            String(id),
            currentKeys[id],
        ]),
    );
    const edited = sealMessage({ text: 'editada' }, 9, 1, alice, recipients);
    assert.deepEqual(messageRecipientIds(edited), [1, 2]);
    assert.equal(
        openMessage(edited, 9, 1, 2, bob, alice.publicKey).text,
        'editada',
    );
    assert.throws(
        () => openMessage(edited, 9, 1, 3, newcomer, alice.publicKey),
        /não possui a chave/,
    );
});
test('sender and each intended group member can open an envelope, outsiders cannot', () => {
    const users = [identity(), identity(), identity(), identity()];
    const content = { text: 'Olá, grupo! 🔐' };
    const encrypted = sealMessage(content, 72, 10, users[0], {
        10: users[0].publicKey,
        20: users[1].publicKey,
        30: users[2].publicKey,
    });
    assert.ok(
        !Buffer.from(encrypted, 'base64').toString().includes(content.text),
    );
    for (let i = 0; i < 3; i++)
        assert.deepEqual(
            openMessage(
                encrypted,
                72,
                10,
                (i + 1) * 10,
                users[i],
                users[0].publicKey,
            ),
            content,
        );
    assert.throws(() =>
        openMessage(encrypted, 72, 10, 40, users[3], users[0].publicKey),
    );
    assert.throws(() =>
        openMessage(encrypted, 72, 10, 20, users[3], users[0].publicKey),
    );
    assert.throws(() =>
        openMessage(encrypted, 73, 10, 20, users[1], users[0].publicKey),
    );
    assert.throws(() =>
        openMessage(encrypted, 72, 11, 20, users[1], users[0].publicKey),
    );
    assert.throws(() =>
        openMessage(encrypted, 72, 10, 20, users[1], users[3].publicKey),
    );
});
test('ciphertext tampering is rejected and repeated plaintext uses fresh randomness', () => {
    const alice = identity(),
        bob = identity();
    const first = sealMessage({ text: 'segredo' }, 1, 1, alice, {
        2: bob.publicKey,
    });
    assert.notEqual(
        first,
        sealMessage({ text: 'segredo' }, 1, 1, alice, { 2: bob.publicKey }),
    );
    const envelope = decodeJson<any>(first),
        bytes = decodeBase64(envelope.body);
    bytes[0] ^= 1;
    envelope.body = encodeBase64(bytes);
    assert.throws(() =>
        openMessage(encodeJson(envelope), 1, 1, 2, bob, alice.publicKey),
    );
});
test('files and their private metadata round-trip; a modified file fails authentication', () => {
    const original = new Uint8Array([0, 255, 12, 1]);
    const file = encryptFile(original);
    assert.deepEqual(decryptFile(file.bytes, file.key, file.nonce), original);
    file.bytes[0] ^= 1;
    assert.throws(() => decryptFile(file.bytes, file.key, file.nonce));
});
test('oversized envelopes are rejected before any API submission', () => {
    const alice = identity();
    assert.throws(
        () =>
            sealMessage({ text: 'x'.repeat(65536) }, 1, 1, alice, {
                1: alice.publicKey,
            }),
        /64 KB/,
    );
});

test('a group recipient cannot impersonate the sender by re-encrypting shared content', () => {
    const alice = identity(),
        bob = identity(),
        carol = identity();
    const encoded = sealMessage({ text: 'original' }, 7, 1, alice, {
        2: bob.publicKey,
        3: carol.publicKey,
    });
    const envelope = decodeJson<any>(encoded),
        sender = decodeJson<any>(alice.publicKey);
    const wrapped = envelope.recipients['2'];
    const messageKey = nacl.box.open(
        decodeBase64(wrapped.key),
        decodeBase64(wrapped.nonce),
        decodeBase64(sender.box),
        decodeBase64(bob.secretKey),
    )!;
    const forged = new TextEncoder().encode(
        JSON.stringify({
            conversationId: 7,
            senderId: 1,
            content: { text: 'forged by Bob' },
        }),
    );
    envelope.body = encodeBase64(
        nacl.secretbox(forged, decodeBase64(envelope.nonce), messageKey),
    );
    assert.throws(
        () =>
            openMessage(encodeJson(envelope), 7, 1, 3, carol, alice.publicKey),
        /assinatura/,
    );
});

test('recipient boxes are authenticated and unsigned legacy envelopes are rejected', () => {
    const alice = identity(),
        bob = identity();
    const envelope = decodeJson<any>(
        sealMessage({ text: 'original' }, 7, 1, alice, {
            1: alice.publicKey,
            2: bob.publicKey,
        }),
    );
    delete envelope.recipients['2'];
    assert.throws(
        () =>
            openMessage(encodeJson(envelope), 7, 1, 1, alice, alice.publicKey),
        /assinatura/,
    );
    envelope.v = 1;
    assert.throws(
        () =>
            openMessage(encodeJson(envelope), 7, 1, 1, alice, alice.publicKey),
        /Formato/,
    );
});

test('invalid private file metadata is rejected before sending', () => {
    const alice = identity();
    assert.throws(
        () =>
            sealMessage({ file: { name: 12 } } as any, 1, 1, alice, {
                1: alice.publicKey,
            }),
        /Metadados/,
    );
});
