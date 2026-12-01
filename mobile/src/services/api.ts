import { ApiError, bindRequest, createApiClient } from './http';
import { clearUserSession, getAuthToken, getSessionSnapshot } from './storage';
import { createEndpoints } from './endpoints';

let sessionExpired: (() => void) | undefined;
export function onSessionExpired(listener: () => void) {
    sessionExpired = listener;
    return () => {
        sessionExpired = undefined;
    };
}
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? '';
export const request = createApiClient({
    baseUrl: API_URL,
    getToken: getAuthToken,
    onUnauthorized: async (token) => {
        if (await clearUserSession(token)) {
            sessionExpired?.();
        }
    },
});
export const api = createEndpoints(request);

export async function sessionScope(signal?: AbortSignal) {
    const { token, user } = await getSessionSnapshot();
    if (
        !token ||
        !user ||
        !Number.isSafeInteger(Number(user.id)) ||
        Number(user.id) <= 0
    ) {
        if (await clearUserSession(token)) sessionExpired?.();
        throw new ApiError('Sua sessão expirou. Entre novamente.', 401);
    }
    const scopedRequest = bindRequest(request, token, signal);
    return {
        token,
        user,
        userId: Number(user.id),
        api: createEndpoints(scopedRequest),
        request: scopedRequest,
        assertCurrent: async () => {
            if (signal?.aborted || (await getAuthToken()) !== token)
                throw new ApiError('Operação cancelada ou sessão alterada.', 0);
        },
    };
}
export type ApiScope = Awaited<ReturnType<typeof sessionScope>>;
