import { createApiClient } from './http';
import { clearUserSession, getAuthToken } from './storage';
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
        if ((await getAuthToken()) === token) {
            await clearUserSession();
            sessionExpired?.();
        }
    },
});
export const api = createEndpoints(request);
