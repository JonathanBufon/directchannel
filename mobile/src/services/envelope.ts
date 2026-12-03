import nacl from 'tweetnacl';
import {
    decodeBase64,
    encodeBase64,
    decodeUTF8,
    encodeUTF8,
} from 'tweetnacl-util';
import type { MessageContent } from '../types/api';
export { decodeBase64, encodeBase64 };
export const encodeJson = (value: unknown) =>
    encodeBase64(decodeUTF8(JSON.stringify(value)));
export const decodeJson = <T>(value: string): T =>
    JSON.parse(encodeUTF8(decodeBase64(value)));
export interface Identity {
    publicKey: string;
    secretKey: string;
    signingSeed: string;
}
interface PublicKeys {
    v: 2;
    box: string;
    sign: string;
}
interface Envelope {
    v: 2;
    senderKey: string;
    nonce: string;
    body: string;
    recipients: Record<string, { nonce: string; key: string }>;
    signature: string;
}

export function createIdentity(
    secretKey = nacl.randomBytes(nacl.box.secretKeyLength),
    signingSeed = nacl.randomBytes(nacl.sign.seedLength),
): Identity {
    const box = nacl.box.keyPair.fromSecretKey(secretKey),
        signing = nacl.sign.keyPair.fromSeed(signingSeed);
    return {
        publicKey: encodeJson({
            v: 2,
            box: encodeBase64(box.publicKey),
            sign: encodeBase64(signing.publicKey),
        }),
        secretKey: encodeBase64(secretKey),
        signingSeed: encodeBase64(signingSeed),
    };
}
export function publicKeys(payload: string): PublicKeys {
    let keys: PublicKeys;
    try {
        keys = decodeJson<PublicKeys>(payload);
    } catch {
        throw new Error(
            'A chave do contato usa uma versão anterior. Peça para atualizar o app e entrar novamente.',
        );
    }
    if (
        keys?.v !== 2 ||
        typeof keys.box !== 'string' ||
        typeof keys.sign !== 'string' ||
        decodeBase64(keys.box).length !== nacl.box.publicKeyLength ||
        decodeBase64(keys.sign).length !== nacl.sign.publicKeyLength
    )
        throw new Error('Formato de chave pública incompatível.');
    return keys;
}
// Sign all transport fields, including every recipient's wrapped key, in a stable order.
function signingBytes(e: Omit<Envelope, 'signature'>): Uint8Array {
    return decodeUTF8(
        JSON.stringify([
            e.v,
            e.senderKey,
            e.nonce,
            e.body,
            Object.entries(e.recipients)
                .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
                .map(([id, box]) => [id, box.nonce, box.key]),
        ]),
    );
}
function envelopeOf(encoded: string): Envelope {
    const bytes = decodeBase64(encoded);
    if (bytes.length > 65536)
        throw new Error('A mensagem excede o limite de 64 KB.');
    const e = JSON.parse(encodeUTF8(bytes)) as Envelope;
    if (
        e?.v !== 2 ||
        typeof e.senderKey !== 'string' ||
        typeof e.body !== 'string' ||
        typeof e.nonce !== 'string' ||
        typeof e.signature !== 'string' ||
        !e.recipients ||
        typeof e.recipients !== 'object' ||
        Array.isArray(e.recipients)
    )
        throw new Error(
            'Formato de mensagem não suportado. Atualize o app nos dois aparelhos.',
        );
    publicKeys(e.senderKey);
    if (
        decodeBase64(e.nonce).length !== nacl.secretbox.nonceLength ||
        decodeBase64(e.signature).length !== nacl.sign.signatureLength
    )
        throw new Error('Envelope de mensagem inválido.');
    for (const [id, box] of Object.entries(e.recipients)) {
        if (
            !/^[1-9]\d*$/.test(id) ||
            !box ||
            typeof box.nonce !== 'string' ||
            typeof box.key !== 'string' ||
            decodeBase64(box.nonce).length !== nacl.box.nonceLength ||
            decodeBase64(box.key).length !==
                nacl.secretbox.keyLength + nacl.box.overheadLength
        )
            throw new Error('Envelope de destinatário inválido.');
    }
    return e;
}
function validateContent(content: MessageContent) {
    if (
        !content ||
        typeof content !== 'object' ||
        Array.isArray(content) ||
        (content.text !== undefined && typeof content.text !== 'string') ||
        (!content.text?.trim() && !content.file)
    )
        throw new Error('Conteúdo de mensagem inválido.');
    const file = content.file;
    if (
        file &&
        (typeof file !== 'object' ||
            typeof file.name !== 'string' ||
            !file.name ||
            file.name.length > 255 ||
            typeof file.mimeType !== 'string' ||
            !file.mimeType ||
            file.mimeType.length > 255 ||
            !Number.isSafeInteger(file.size) ||
            file.size < 0 ||
            file.size > 25 * 1024 * 1024 ||
            !Number.isSafeInteger(file.uploadId) ||
            file.uploadId <= 0 ||
            typeof file.key !== 'string' ||
            typeof file.nonce !== 'string' ||
            decodeBase64(file.key).length !== nacl.secretbox.keyLength ||
            decodeBase64(file.nonce).length !== nacl.secretbox.nonceLength)
    )
        throw new Error('Metadados de arquivo inválidos.');
}
export function sealMessage(
    content: MessageContent,
    conversationId: number,
    senderId: number,
    identity: Identity,
    recipients: Record<string, string>,
): string {
    validateContent(content);
    const key = nacl.randomBytes(nacl.secretbox.keyLength),
        nonce = nacl.randomBytes(nacl.secretbox.nonceLength);
    const envelope: Envelope = {
        v: 2,
        senderKey: identity.publicKey,
        nonce: encodeBase64(nonce),
        body: encodeBase64(
            nacl.secretbox(
                decodeUTF8(
                    JSON.stringify({ content, conversationId, senderId }),
                ),
                nonce,
                key,
            ),
        ),
        recipients: {},
        signature: '',
    };
    for (const [id, payload] of Object.entries(recipients)) {
        const boxNonce = nacl.randomBytes(nacl.box.nonceLength);
        envelope.recipients[id] = {
            nonce: encodeBase64(boxNonce),
            key: encodeBase64(
                nacl.box(
                    key,
                    boxNonce,
                    decodeBase64(publicKeys(payload).box),
                    decodeBase64(identity.secretKey),
                ),
            ),
        };
    }
    const signing = nacl.sign.keyPair.fromSeed(
        decodeBase64(identity.signingSeed),
    );
    envelope.signature = encodeBase64(
        nacl.sign.detached(signingBytes(envelope), signing.secretKey),
    );
    const encoded = encodeJson(envelope);
    envelopeOf(encoded);
    return encoded;
}
export function senderKeyOf(encrypted: string): string {
    return envelopeOf(encrypted).senderKey;
}
export function messageRecipientIds(encrypted: string): number[] {
    return Object.keys(envelopeOf(encrypted).recipients).map(Number);
}
export function openMessage(
    encrypted: string,
    conversationId: number,
    senderId: number,
    userId: number,
    identity: Identity,
    trustedSenderKey: string,
): MessageContent {
    const envelope = envelopeOf(encrypted);
    if (envelope.senderKey !== trustedSenderKey)
        throw new Error('A chave do remetente não foi verificada.');
    const keys = publicKeys(trustedSenderKey);
    if (
        !nacl.sign.detached.verify(
            signingBytes(envelope),
            decodeBase64(envelope.signature),
            decodeBase64(keys.sign),
        )
    )
        throw new Error('A assinatura da mensagem é inválida.');
    const entry = envelope.recipients[String(userId)];
    if (!entry)
        throw new Error('Este aparelho não possui a chave desta mensagem.');
    const key = nacl.box.open(
        decodeBase64(entry.key),
        decodeBase64(entry.nonce),
        decodeBase64(keys.box),
        decodeBase64(identity.secretKey),
    );
    if (!key)
        throw new Error('Não foi possível autenticar a chave da mensagem.');
    const bytes = nacl.secretbox.open(
        decodeBase64(envelope.body),
        decodeBase64(envelope.nonce),
        key,
    );
    if (!bytes)
        throw new Error('Não foi possível autenticar o conteúdo da mensagem.');
    const payload = JSON.parse(encodeUTF8(bytes));
    if (
        payload.conversationId !== conversationId ||
        payload.senderId !== senderId
    )
        throw new Error('A mensagem não pertence a esta conversa.');
    validateContent(payload.content);
    return payload.content;
}
export function encryptFile(bytes: Uint8Array) {
    const key = nacl.randomBytes(nacl.secretbox.keyLength),
        nonce = nacl.randomBytes(nacl.secretbox.nonceLength);
    return {
        bytes: nacl.secretbox(bytes, nonce, key),
        key: encodeBase64(key),
        nonce: encodeBase64(nonce),
    };
}
export function decryptFile(bytes: Uint8Array, key: string, nonce: string) {
    const result = nacl.secretbox.open(
        bytes,
        decodeBase64(nonce),
        decodeBase64(key),
    );
    if (!result)
        throw new Error('O arquivo foi alterado ou a chave é inválida.');
    return result;
}
