import { initializeIdentity } from './crypto';
import { Platform } from 'react-native';
import { sessionScope } from './api';
import {
    clearUserSession,
    getUserProfile,
    replaceSession,
    updateSessionUser,
} from './storage';
import { ApiError } from './http';
import type { User } from '../types/api';
export const deviceName = `DirectChannel ${Platform.OS}`;
const profileOf = (user: User) => ({
    id: String(user.id),
    name: user.name,
    username: user.username,
    email: user.email,
    isAdmin: user.is_admin,
    ...(user.avatar_base64 !== undefined
        ? {
              avatarUri: user.avatar_base64
                  ? `data:image/jpeg;base64,${user.avatar_base64}`
                  : null,
          }
        : {}),
});
export async function cacheUser(
    user: User,
    token: string,
    avatarUri?: string | null,
) {
    if (
        !(await updateSessionUser(token, {
            ...profileOf(user),
            ...(avatarUri !== undefined ? { avatarUri } : {}),
        }))
    )
        throw new ApiError('A sessão mudou. Entre novamente.', 0);
}
export async function refreshProfile() {
    const scope = await sessionScope();
    await cacheUser(await scope.api.me(), scope.token);
    const profile = await getUserProfile();
    await scope.assertCurrent();
    return profile;
}
export async function persistSession(
    session: { token: string; user: User },
    signal?: AbortSignal,
) {
    if (signal?.aborted) throw new ApiError('Operação cancelada.', 0);
    await replaceSession(session.token, profileOf(session.user));
    try {
        if (signal?.aborted) throw new ApiError('Operação cancelada.', 0);
        await initializeIdentity(await sessionScope(signal));
        if (signal?.aborted) throw new ApiError('Operação cancelada.', 0);
    } catch (error) {
        await clearUserSession(session.token);
        throw error;
    }
    return session.user;
}
export async function logout() {
    const scope = await sessionScope();
    // Keep the session available for retry if revocation fails offline.
    await scope.api.logout();
    await clearUserSession(scope.token);
}
