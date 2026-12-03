import nacl from 'tweetnacl';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { decodeUTF8 } from 'tweetnacl-util';
import { ApiScope, sessionScope, API_URL } from './api';
import { ApiError } from './http';
import { getAuthToken, getUserProfile } from './storage';
import {
    decodeBase64,
    createIdentity,
    publicKeys,
    encodeBase64,
    Identity,
    openMessage,
    sealMessage,
    senderKeyOf,
} from './envelope';
import type { Message, MessageContent } from '../types/api';

// No Math.random fallback: all NaCl keys/nonces use the native secure generator.
nacl.setPRNG((target, length) => {
    target.set(Crypto.getRandomValues(new Uint8Array(length)));
});
const namespace = Array.from(nacl.hash(decodeUTF8(API_URL)).slice(0, 12), (b) =>
    b.toString(16).padStart(2, '0'),
).join('');
const identityKey = (id: string) => `dc.identity.${namespace}.${id}`;
const pinsKey = (id: string, peer: string) =>
    `dc.pins.${namespace}.${id}.${peer}`;
export async function currentUserId() {
    const user = await getUserProfile();
    if (!user) throw new Error('Entre novamente para acessar suas chaves.');
    return Number(user.id);
}
const identitiesInFlight = new Map<number, Promise<Identity>>();
export function getIdentity(id: number): Promise<Identity> {
    const pending = identitiesInFlight.get(id);
    if (pending) return pending;
    const operation = (async () => {
        const stored = await SecureStore.getItemAsync(identityKey(String(id)));
        const previous = stored ? JSON.parse(stored) : undefined;
        if (previous?.signingSeed) return previous as Identity;
        const identity = previous
            ? createIdentity(decodeBase64(previous.secretKey))
            : createIdentity();
        await SecureStore.setItemAsync(
            identityKey(String(id)),
            JSON.stringify(identity),
            { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY },
        );
        return identity;
    })().finally(() => {
        identitiesInFlight.delete(id);
    });
    identitiesInFlight.set(id, operation);
    return operation;
}
const initialization = new Map<string, Promise<void>>();
export async function initializeIdentity(context?: ApiScope): Promise<void> {
    const scope = context ?? (await sessionScope());
    const id = scope.userId;
    const pending = initialization.get(scope.token);
    if (pending) return pending;
    const operation = (async () => {
        const identity = await getIdentity(id);
        try {
            const current = await scope.api.publicKey(id);
            if (current.public_payload === identity.publicKey) return;
        } catch (error) {
            if (!(error instanceof ApiError) || error.status !== 404)
                throw error;
        }
        await scope.assertCurrent();
        await scope.api.publishKey(identity.publicKey);
    })().finally(() => {
        initialization.delete(scope.token);
    });
    initialization.set(scope.token, operation);
    return operation;
}
export class KeyChangedError extends Error {
    constructor(public userId: number) {
        super(
            'O código de segurança mudou. Verifique a chave do contato antes de continuar.',
        );
    }
}
export async function trustedKey(
    userId: number,
    acceptChange = false,
    expectedKey?: string,
    context?: ApiScope,
): Promise<string> {
    const scope = context ?? (await sessionScope());
    const me = scope.userId;
    if (userId === me) return (await getIdentity(me)).publicKey;
    let current;
    try {
        current = await scope.api.publicKey(userId);
    } catch (error) {
        if (error instanceof ApiError && error.status === 404)
            throw new Error(
                'Um participante ainda não ativou sua chave de segurança. Peça para ele entrar novamente no app.',
            );
        throw error;
    }
    publicKeys(current.public_payload);
    if (expectedKey && current.public_payload !== expectedKey)
        throw new Error(
            'A chave mudou durante a verificação. Atualize o código e compare novamente.',
        );
    const storageKey = pinsKey(String(me), String(userId));
    const pins: string[] = JSON.parse(
        (await AsyncStorage.getItem(storageKey)) ?? '[]',
    );
    if (
        pins.length &&
        pins[pins.length - 1] !== current.public_payload &&
        !acceptChange
    )
        throw new KeyChangedError(userId);
    await scope.assertCurrent();
    if (pins[pins.length - 1] !== current.public_payload)
        await AsyncStorage.setItem(
            storageKey,
            JSON.stringify([...pins, current.public_payload]),
        );
    return current.public_payload;
}
export async function encryptMessage(
    content: MessageContent,
    conversationId: number,
    memberIds: number[],
    context?: ApiScope,
) {
    const scope = context ?? (await sessionScope());
    await initializeIdentity(scope);
    const id = scope.userId,
        identity = await getIdentity(id);
    const keys = await Promise.all(
        [...new Set([...memberIds, id])].map(
            async (member) =>
                [
                    String(member),
                    await trustedKey(member, false, undefined, scope),
                ] as const,
        ),
    );
    return sealMessage(
        content,
        conversationId,
        id,
        identity,
        Object.fromEntries(keys),
    );
}
const firstTrust = new Map<string, Promise<string>>();
export async function decryptMessage(
    message: Message,
    context?: ApiScope,
): Promise<MessageContent> {
    const scope = context ?? (await sessionScope());
    const id = scope.userId,
        identity = await getIdentity(id);
    const senderKey = senderKeyOf(message.encrypted_body);
    const known: string[] =
        message.sender.id === id
            ? [identity.publicKey]
            : JSON.parse(
                  (await AsyncStorage.getItem(
                      pinsKey(String(id), String(message.sender.id)),
                  )) ?? '[]',
              );
    if (!known.includes(senderKey)) {
        const lookup = `${scope.token}:${message.sender.id}`;
        let pending = firstTrust.get(lookup);
        if (!pending) {
            pending = trustedKey(
                message.sender.id,
                false,
                undefined,
                scope,
            ).finally(() => {
                firstTrust.delete(lookup);
            });
            firstTrust.set(lookup, pending);
        }
        if ((await pending) !== senderKey)
            throw new KeyChangedError(message.sender.id);
    }
    return openMessage(
        message.encrypted_body,
        message.conversation_id,
        message.sender.id,
        id,
        identity,
        senderKey,
    );
}
