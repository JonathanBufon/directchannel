import type { Group } from '../types/api';
import type { createEndpoints } from './endpoints';
export function departureMode(group: Group): 'close' | 'transfer' | 'leave' {
    if (!group.is_responsible) return 'leave';
    if (group.member_count === 1) return 'close';
    return group.members.filter((m) => m.is_responsible).length === 1
        ? 'transfer'
        : 'leave';
}
export async function departGroup(
    api: Pick<ReturnType<typeof createEndpoints>, 'closeGroup' | 'leaveGroup'>,
    group: Group,
    successor?: number,
) {
    const mode = departureMode(group);
    if (mode === 'close') return api.closeGroup(group.id);
    if (mode === 'transfer' && !group.members.some((m) => m.id === successor))
        throw new Error(
            'Escolha outro participante ativo para assumir a responsabilidade.',
        );
    return api.leaveGroup(
        group.id,
        mode === 'transfer' ? successor : undefined,
    );
}
