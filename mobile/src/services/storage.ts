// mobile/src/services/storage.ts
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEYS = {
    AUTH_TOKEN: 'directchannel_auth_token',
    USER_PROFILE: 'directchannel_user_profile',
    PREFERENCES_PREFIX: 'directchannel_pref_',
} as const;

import { createSessionStore, UserProfile } from './session';
export type { UserProfile } from './session';

const sessions = createSessionStore({
    readToken: () => SecureStore.getItemAsync(STORAGE_KEYS.AUTH_TOKEN),
    readProfile: async () => {
        const raw = await AsyncStorage.getItem(STORAGE_KEYS.USER_PROFILE);
        try {
            return raw ? (JSON.parse(raw) as UserProfile) : null;
        } catch {
            return null;
        }
    },
    writeToken: (token) =>
        SecureStore.setItemAsync(STORAGE_KEYS.AUTH_TOKEN, token, {
            keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
        }),
    writeProfile: (profile) =>
        AsyncStorage.setItem(
            STORAGE_KEYS.USER_PROFILE,
            JSON.stringify(profile),
        ),
    clear: async () => {
        await Promise.all([
            SecureStore.deleteItemAsync(STORAGE_KEYS.AUTH_TOKEN),
            AsyncStorage.removeItem(STORAGE_KEYS.USER_PROFILE),
        ]);
    },
});
export const getSessionSnapshot = sessions.snapshot;
export const replaceSession = sessions.replace;
export const updateSessionUser = sessions.update;
export const clearUserSession = sessions.clear;
export const getAuthToken = async () => (await sessions.snapshot()).token;
export const getUserProfile = async () => (await sessions.snapshot()).user;

// Salva preferências gerais do aplicativo (ex.: notificações ativas).
export async function savePreference<T>(key: string, value: T): Promise<void> {
    const jsonValue = JSON.stringify(value);
    await AsyncStorage.setItem(
        `${STORAGE_KEYS.PREFERENCES_PREFIX}${key}`,
        jsonValue,
    );
}

// Recupera preferência com suporte a valor padrão.
export async function getPreference<T>(
    key: string,
    defaultValue: T,
): Promise<T> {
    const jsonValue = await AsyncStorage.getItem(
        `${STORAGE_KEYS.PREFERENCES_PREFIX}${key}`,
    );
    if (jsonValue === null) {
        return defaultValue;
    }
    try {
        return JSON.parse(jsonValue) as T;
    } catch {
        return defaultValue;
    }
}
