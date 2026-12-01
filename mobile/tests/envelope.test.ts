import assert from 'node:assert/strict';
import test from 'node:test';
import nacl from 'tweetnacl';
import {
    decodeBase64,
    decodeJson,
    decryptFile,
    encodeBase64,
    encodeJson,
    encryptFile,
    Identity,
    openMessage,
    sealMessage,
} from '../src/services/envelope';
function identity(): Identity {
    const pair = nacl.box.keyPair();
    return {
        publicKey: encodeBase64(pair.publicKey),
        secretKey: encodeBase64(pair.secretKey),
    };
}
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
