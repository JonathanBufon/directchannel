export class ApiError extends Error {
    constructor(
        message: string,
        public status: number,
        public errors?: Record<string, string[]>,
    ) {
        super(message);
    }
}
export const errorMessage = (error: unknown) =>
    error instanceof Error
        ? error.message
        : 'Não foi possível concluir a operação.';

export type RequestOptions = {
    expectedToken?: string;
    method?: string;
    body?: unknown;
    authenticated?: boolean;
    signal?: AbortSignal;
    responseType?: 'bytes';
    timeoutMs?: number;
};
interface ClientConfig {
    baseUrl: string;
    getToken: () => Promise<string | null>;
    onUnauthorized: (token: string) => Promise<void>;
    fetcher?: typeof fetch;
    timeoutMs?: number;
}
export function createApiClient(config: ClientConfig) {
    return async function request<T>(
        path: string,
        options: RequestOptions = {},
    ): Promise<T> {
        if (!config.baseUrl)
            throw new ApiError(
                'Configure EXPO_PUBLIC_API_URL no arquivo .env do app.',
                0,
            );
        if (!path.startsWith('/') || path.startsWith('//'))
            throw new Error('Caminho de API inválido.');
        const token =
            options.authenticated === false ? null : await config.getToken();
        if (
            options.expectedToken !== undefined &&
            token !== options.expectedToken
        )
            throw new ApiError('A sessão mudou. Entre novamente.', 0);
        const assertSession = async () => {
            if (token && (await config.getToken()) !== token)
                throw new ApiError('A sessão mudou. Entre novamente.', 0);
        };
        const controller = new AbortController();
        let abortReason: 'caller' | 'timeout' | undefined;
        const abort = () => {
            abortReason ??= 'caller';
            controller.abort();
        };
        options.signal?.addEventListener('abort', abort, { once: true });
        if (options.signal?.aborted) abort();
        const timer = setTimeout(
            () => {
                abortReason ??= 'timeout';
                controller.abort();
            },
            options.timeoutMs ?? config.timeoutMs ?? 20000,
        );
        const multipart =
            typeof FormData !== 'undefined' && options.body instanceof FormData;
        try {
            if (controller.signal.aborted) throw new Error('Request canceled');
            const response = await (config.fetcher ?? fetch)(
                config.baseUrl.replace(/\/$/, '') + path,
                {
                    method: options.method ?? 'GET',
                    signal: controller.signal,
                    headers: {
                        Accept: 'application/json',
                        ...(!multipart && options.body !== undefined
                            ? { 'Content-Type': 'application/json' }
                            : {}),
                        ...(token ? { Authorization: `Bearer ${token}` } : {}),
                    },
                    body:
                        options.body === undefined
                            ? undefined
                            : multipart
                              ? (options.body as FormData)
                              : JSON.stringify(options.body),
                },
            );
            if (response.ok && options.responseType === 'bytes') {
                const bytes = new Uint8Array(await response.arrayBuffer());
                await assertSession();
                return bytes as T;
            }
            const raw = await response.text();
            let payload: any;
            try {
                payload = raw ? JSON.parse(raw) : undefined;
            } catch {
                /* A proxy can return HTML on failure. */
            }
            if (!response.ok) {
                if (response.status === 401 && token)
                    await config.onUnauthorized(token);
                const errors = payload?.errors as
                    Record<string, string[]> | undefined;
                const message = errors
                    ? Object.values(errors).flat().join('\n')
                    : payload?.message;
                throw new ApiError(
                    message ||
                        (response.status === 401
                            ? 'Sua sessão expirou. Entre novamente.'
                            : `O servidor retornou um erro (${response.status}).`),
                    response.status,
                    errors,
                );
            }
            await assertSession();
            if (response.status === 204) return undefined as T;
            if (payload === undefined)
                throw new ApiError(
                    'O servidor retornou uma resposta inválida.',
                    response.status,
                );
            return payload as T;
        } catch (error) {
            // Leaving a screen cancels its requests deliberately; it is not a server failure.
            if (abortReason === 'caller')
                throw new ApiError('Operação cancelada.', 0);
            if (error instanceof ApiError) {
                if (error.status >= 500)
                    console.error('Erro da API:', {
                        path,
                        status: error.status,
                    });
                throw error;
            }
            console.error('Erro original da API:', error);
            console.log({
                path,
                timeoutMs: options.timeoutMs ?? config.timeoutMs ?? 20000,
                aborted: controller.signal.aborted,
                canceledByCaller: false,
            });
            if (abortReason === 'timeout')
                throw new ApiError(
                    'O servidor demorou para responder. Tente novamente.',
                    0,
                );
            throw new ApiError(
                'Não foi possível conectar à API. Confira a conexão e o endereço do servidor.',
                0,
            );
        } finally {
            clearTimeout(timer);
            options.signal?.removeEventListener('abort', abort);
        }
    };
}

export function bindRequest(
    request: ReturnType<typeof createApiClient>,
    token: string,
    signal?: AbortSignal,
): ReturnType<typeof createApiClient> {
    return <T>(path: string, options: RequestOptions = {}) =>
        request<T>(path, {
            ...options,
            expectedToken: token,
            signal: signal ?? options.signal,
        });
}
