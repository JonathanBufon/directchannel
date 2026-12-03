import { ApiError, type createApiClient } from './http';
import type {
    AdminUser,
    Conversation,
    Group,
    Message,
    Page,
    Privacy,
    PublicKey,
    PublicUser,
    Report,
    User,
    TypingParticipant,
} from '../types/api';

export function createEndpoints(request: ReturnType<typeof createApiClient>) {
    const data = async <T>(promise: Promise<{ data: T }>) =>
        (await promise).data;
    const post = <T>(path: string, body?: unknown) =>
        data<T>(request(path, { method: 'POST', body }));
    const patch = <T>(path: string, body: unknown) =>
        data<T>(request(path, { method: 'PATCH', body }));
    const query = (values: Record<string, string | number | undefined>) =>
        Object.entries(values)
            .filter(([, v]) => v !== undefined && v !== '')
            .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
            .join('&');
    return {
        login: (
            body: {
                email: string;
                password: string;
                device_name: string;
            },
            signal?: AbortSignal,
        ) =>
            data<{ token: string; user: User }>(
                request('/login', {
                    method: 'POST',
                    body,
                    authenticated: false,
                    signal,
                }),
            ),
        register: (
            body: {
                name: string;
                username: string;
                email: string;
                password: string;
                password_confirmation: string;
                device_name: string;
            },
            signal?: AbortSignal,
        ) =>
            data<{ token: string; user: User }>(
                request('/register', {
                    method: 'POST',
                    body,
                    authenticated: false,
                    signal,
                }),
            ),
        me: () => data<User>(request('/me')),
        logout: () => request('/logout', { method: 'POST' }),
        forgot: (email: string) =>
            request('/password/forgot', {
                method: 'POST',
                body: { email },
                authenticated: false,
            }),
        reset: (body: {
            email: string;
            code: string;
            password: string;
            password_confirmation: string;
        }) =>
            request('/password/reset', {
                method: 'POST',
                body,
                authenticated: false,
            }),
        updateProfile: (body: {
            avatar_base64?: string | null;
            name: string;
            username: string;
            email: string;
            current_password?: string;
        }) => patch<User>('/me', body),
        changePassword: (body: {
            current_password: string;
            password: string;
            password_confirmation: string;
        }) => patch('/me/password', body),
        deleteAccount: (password: string) =>
            request('/me', { method: 'DELETE', body: { password } }),
        privacy: () => data<Privacy>(request('/me/privacy')),
        updatePrivacy: (body: Partial<Privacy>) =>
            patch<Privacy>('/me/privacy', body),
        users: (search: string, page = 1, signal?: AbortSignal) =>
            request<Page<PublicUser>>(
                `/users?${query({ search: search.replace(/^@/, ''), page })}`,
                { signal },
            ),
        user: (id: string | number) =>
            data<PublicUser>(request(`/users/${id}`)),
        blocks: (page = 1) => request<Page<PublicUser>>(`/blocks?page=${page}`),
        block: (user_id: number) => post<PublicUser>('/blocks', { user_id }),
        unblock: (id: number) => request(`/blocks/${id}`, { method: 'DELETE' }),
        conversations: (page = 1) =>
            request<Page<Conversation>>(`/conversations?page=${page}`),
        conversation: (id: number) =>
            data<Conversation>(request(`/conversations/${id}`)),
        createConversation: (user_id: number) =>
            post<Conversation>('/conversations', { user_id }),
        archive: (id: number) =>
            request(`/conversations/${id}`, { method: 'DELETE' }),
        updateConversation: (id: number, alias: string | null) =>
            patch<Conversation>(`/conversations/${id}`, { alias }),
        message: (id: number) => data<Message>(request(`/messages/${id}`)),
        editMessage: (
            id: number,
            encrypted_body: string,
            expected_revision: number,
        ) =>
            patch<Message>(`/messages/${id}`, {
                encrypted_body,
                expected_revision,
            }),
        deleteMessage: (id: number, expected_revision: number) =>
            data<Message>(
                request(`/messages/${id}`, {
                    method: 'DELETE',
                    body: { expected_revision },
                }),
            ),
        attachment: (id: number) =>
            data<{ id: number; message_id: number; size_bytes: number }>(
                request(`/attachments/${id}`),
            ),
        updateAttachment: (
            id: number,
            encrypted_body: string,
            expected_revision: number,
        ) =>
            patch<Message>(`/attachments/${id}`, {
                encrypted_body,
                expected_revision,
            }),
        deleteAttachment: (id: number, expected_revision: number) =>
            data<Message>(
                request(`/attachments/${id}`, {
                    method: 'DELETE',
                    body: { expected_revision },
                }),
            ),
        messages: (id: number, before_id?: number) =>
            request<Page<Message>>(
                `/conversations/${id}/messages?${query({ limit: 30, before_id })}`,
            ),
        sendMessage: (
            id: number,
            encrypted_body: string,
            temporary_upload_ids: number[] = [],
        ) =>
            post<Message>(`/conversations/${id}/messages`, {
                encrypted_body,
                temporary_upload_ids,
            }),
        receipt: (id: number, read: boolean) =>
            request(`/messages/${id}/${read ? 'read' : 'delivered'}`, {
                method: 'POST',
            }),
        groups: () => request<Page<Group>>('/groups'),
        group: (id: string | number) => data<Group>(request(`/groups/${id}`)),
        createGroup: (name: string, member_ids: number[]) =>
            post<Group>('/groups', { name, member_ids }),
        renameGroup: (id: number, name: string) =>
            patch<Group>(`/groups/${id}`, { name }),
        addMembers: (id: number, member_ids: number[]) =>
            post<Group>(`/groups/${id}/members`, { member_ids }),
        removeMember: (id: number, user: number) =>
            request(`/groups/${id}/members/${user}`, { method: 'DELETE' }),
        responsible: (id: number, user: number, promote: boolean) =>
            request(`/groups/${id}/responsibles/${user}`, {
                method: promote ? 'POST' : 'DELETE',
            }),
        leaveGroup: (id: number, successor_user_id?: number) =>
            request(`/groups/${id}/leave`, {
                method: 'POST',
                body: { successor_user_id },
            }),
        closeGroup: (id: number) =>
            request(`/groups/${id}`, { method: 'DELETE' }),
        publicKey: async (id: string | number) => {
            try {
                return await data<PublicKey>(
                    request(`/users/${id}/keys/current`),
                );
            } catch (error) {
                if (error instanceof ApiError && error.status === 404)
                    throw new ApiError(
                        'A chave de segurança deste usuário ainda não está disponível. Ele precisa entrar no app para ativá-la.',
                        404,
                    );
                throw error;
            }
        },
        typing: (conversationId: number, signal?: AbortSignal) =>
            data<TypingParticipant[]>(
                request(`/conversations/${conversationId}/typing`, { signal }),
            ),
        setTyping: (conversationId: number, isTyping: boolean) =>
            request<void>(`/conversations/${conversationId}/typing`, {
                method: 'POST',
                body: { is_typing: isTyping },
            }),
        publishKey: (public_payload: string) =>
            post<PublicKey>('/me/keys', { public_payload }),
        upload: (id: number, body: FormData) =>
            data<{ id: number; size_bytes: number }>(
                request(`/conversations/${id}/uploads`, {
                    method: 'POST',
                    body,
                    timeoutMs: 60000,
                }),
            ),
        deleteUpload: (id: number) =>
            request(`/uploads/${id}`, { method: 'DELETE' }),
        report: (reported_user_id: number, reason: string, narrative: string) =>
            post<Report>('/reports', { reported_user_id, reason, narrative }),
        dashboard: () =>
            data<{
                active_users: number;
                received_reports: number;
                blocked_accounts: number;
            }>(request('/admin/dashboard')),
        adminUsers: (search = '', status = '', page = 1) =>
            request<Page<AdminUser>>(
                `/admin/users?${query({ search, status, page })}`,
            ),
        adminUser: (id: string) =>
            data<AdminUser>(request(`/admin/users/${id}`)),
        blockAccount: (id: string, reason: string) =>
            post(`/admin/users/${id}/block`, { reason }),
        unblockAccount: (id: string) => post(`/admin/users/${id}/unblock`),
        adminReports: (status = '', page = 1) =>
            request<Page<Report>>(`/admin/reports?${query({ status, page })}`),
        adminReport: (id: string) =>
            data<Report>(request(`/admin/reports/${id}`)),
        concludeReport: (id: string, decision: string) =>
            post<Report>(`/admin/reports/${id}/conclude`, { decision }),
        archiveReport: (id: string) =>
            request(`/admin/reports/${id}`, { method: 'DELETE' }),
        settings: () =>
            data<{ max_upload_bytes: number; log_retention_days: number }>(
                request('/admin/settings'),
            ),
    };
}
