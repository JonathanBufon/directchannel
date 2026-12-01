import { initializeIdentity } from './crypto';
import { Platform } from 'react-native';
import { api } from './api';
import {
    clearUserSession,
    getUserProfile,
    saveAuthToken,
    saveUserProfile,
} from './storage';
import type { User } from '../types/api';
export const deviceName = `DirectChannel ${Platform.OS}`;
export async function cacheUser(user: User) {
    const previous = await getUserProfile();
    await saveUserProfile({
        id: String(user.id),
        name: user.name,
        username: user.username,
        email: user.email,
        isAdmin: user.is_admin,
        avatarUri: previous?.id === String(user.id) ? previous.avatarUri : null,
    });
}
export async function persistSession(session: { token: string; user: User }) {
    try {
        await saveAuthToken(session.token);
        await cacheUser(session.user);
    } catch (error) {
        await clearUserSession();
        throw error;
    }
    await initializeIdentity();
    return session.user;
}
export async function logout() {
    // Keep the session available for retry if revocation fails offline.
    await api.logout();
    await clearUserSession();
}
