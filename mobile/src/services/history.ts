import type { Message, Page } from '../types/api';
export async function catchUpMessages(
    fetchPage: (before?: number) => Promise<Page<Message>>,
    latestSeenId?: number,
) {
    const first = await fetchPage();
    const messages = [...first.data];
    let page = first;
    while (
        latestSeenId &&
        page.data.length === 30 &&
        page.data.every((m) => m.id > latestSeenId) &&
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
