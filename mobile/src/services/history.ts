import type { Message, Page } from '../types/api';
export async function catchUpMessages(
    fetchPage: (before?: number) => Promise<Page<Message>>,
    latestSeenId?: number,
    oldestLoadedId?: number,
) {
    const first = await fetchPage();
    const messages = [...first.data];
    let page = first;
    const boundary = oldestLoadedId ?? latestSeenId;
    while (
        boundary &&
        page.data.length === 30 &&
        page.data.every((m) => m.id > boundary) &&
        page.meta?.next_before_id
    ) {
        const cursor = page.meta.next_before_id;
        page = await fetchPage(cursor);
        if (page.meta?.next_before_id && page.meta.next_before_id >= cursor)
            throw new Error(
                'O servidor retornou um cursor de histórico inválido.',
            );
        messages.push(...page.data);
    }
    return {
        messages,
        latestId: first.data[0]?.id,
        oldestId: messages[messages.length - 1]?.id,
        hasMore: page.data.length === 30,
    };
}

export function mergeMessageHistory<T extends { id: string; source: Message }>(
    previous: T[],
    incoming: T[],
): T[] {
    const merged = new Map(previous.map((item) => [item.id, item]));
    for (const item of incoming) {
        const current = merged.get(item.id);
        if (
            !current ||
            (item.source.revision ?? 1) >= (current.source.revision ?? 1)
        )
            merged.set(item.id, item);
    }
    return [...merged.values()].sort((a, b) => b.source.id - a.source.id);
}

export function sameMessageContent(a: Message, b: Message): boolean {
    return (
        a.encrypted_body === b.encrypted_body &&
        a.deleted_at === b.deleted_at &&
        (a.revision ?? 1) === (b.revision ?? 1) &&
        a.attachments.map((file) => file.id).join(',') ===
            b.attachments.map((file) => file.id).join(',')
    );
}
