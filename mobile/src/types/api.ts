export type Id = number;
export interface PublicUser {
    id: Id;
    name: string;
    username: string;
}
export interface User extends PublicUser {
    avatar_base64?: string | null;
    email: string;
    is_admin: boolean;
}
export interface Page<T> {
    data: T[];
    meta?: {
        current_page?: number;
        last_page?: number;
        next_before_id?: number | null;
    };
    links?: { next?: string | null };
}
export interface Conversation {
    id: Id;
    kind: string;
    created_at: string;
    alias?: string | null;
    group: { id: Id; name: string } | null;
    participants: { user_id: Id; user: PublicUser | null }[];
    latest_message: { id: Id; accepted_at: string } | null;
}
export interface GroupMember extends PublicUser {
    participant_id: Id;
    is_responsible: boolean;
}
export interface Group {
    id: Id;
    conversation_id: Id;
    name: string;
    member_count: number;
    is_responsible: boolean;
    members: GroupMember[];
}
export interface Message {
    id: Id;
    conversation_id: Id;
    encrypted_body: string;
    accepted_at: string;
    revision?: number;
    edited_at?: string | null;
    deleted_at?: string | null;
    sender: PublicUser;
    attachments: { id: Id; size_bytes: number }[];
    receipt: { delivered_at: string | null; read_at: string | null } | null;
}
export interface PublicKey {
    id: Id;
    user_id: Id;
    public_payload: string;
    fingerprint: string;
}
export interface Privacy {
    read_receipts_enabled: boolean;
    notification_preview_enabled: boolean;
}
export interface Report {
    id: Id;
    reported_user_id: Id;
    reporter_user_id: Id;
    reason: string;
    narrative: string | null;
    status: 'recebida' | 'concluida';
    decision: string | null;
    created_at: string;
}
export interface AdminUser extends User {
    is_blocked: boolean;
    status: 'ativos' | 'bloqueados' | 'desativados';
    created_at: string;
}
export interface FileMetadata {
    name: string;
    mimeType: string;
    size: number;
    key: string;
    nonce: string;
    uploadId: Id;
}
export interface MessageContent {
    text?: string;
    file?: FileMetadata;
}

export interface TypingParticipant {
    id: Id;
    name: string;
}
