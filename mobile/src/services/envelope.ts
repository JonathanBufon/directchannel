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
}
interface Envelope {
    v: 1;
    senderKey: string;
    nonce: string;
    body: string;
    recipients: Record<string, { nonce: string; key: string }>;
}
export function sealMessage(
    content: MessageContent,
    conversationId: number,
    senderId: number,
    identity: Identity,
    recipients: Record<string, string>,
): string {
    const key = nacl.randomBytes(nacl.secretbox.keyLength);
    const nonce = nacl.randomBytes(nacl.secretbox.nonceLength);
    const envelope: Envelope = {
        v: 1,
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
    };
    for (const [id, publicKey] of Object.entries(recipients)) {
        const boxNonce = nacl.randomBytes(nacl.box.nonceLength);
        envelope.recipients[id] = {
            nonce: encodeBase64(boxNonce),
            key: encodeBase64(
                nacl.box(
                    key,
                    boxNonce,
                    decodeBase64(publicKey),
                    decodeBase64(identity.secretKey),
                ),
            ),
        };
    }
    const encoded = encodeJson(envelope);
    if (decodeBase64(encoded).length > 65536)
        throw new Error('A mensagem excede o limite de 64 KB.');
    return encoded;
}
export function senderKeyOf(encrypted: string): string {
    const envelope = decodeJson<Envelope>(encrypted);
    if (
        envelope.v !== 1 ||
        decodeBase64(envelope.senderKey).length !== nacl.box.publicKeyLength
    )
        throw new Error('Formato de mensagem não suportado.');
    return envelope.senderKey;
}
export function openMessage(
    encrypted: string,
    conversationId: number,
    senderId: number,
    userId: number,
    identity: Identity,
    trustedSenderKey: string,
): MessageContent {
    const envelope = decodeJson<Envelope>(encrypted);
    if (envelope.v !== 1 || envelope.senderKey !== trustedSenderKey)
        throw new Error('A chave do remetente não foi verificada.');
    const entry = envelope.recipients[String(userId)];
    if (!entry)
        throw new Error('Este aparelho não possui a chave desta mensagem.');
    const key = nacl.box.open(
        decodeBase64(entry.key),
        decodeBase64(entry.nonce),
        decodeBase64(trustedSenderKey),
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
    if (
        !payload.content ||
        (payload.content.text !== undefined &&
            typeof payload.content.text !== 'string')
    )
        throw new Error('Conteúdo de mensagem inválido.');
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
