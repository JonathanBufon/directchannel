<?php

declare(strict_types=1);

namespace App\Broadcasting;

use App\Models\User;
use App\Support\ConversationRealtime;

final class ConversationChannel
{
    public function __construct(private readonly ConversationRealtime $realtime) {}

    public function join(User $user, string $conversationId, string $participantId, string $tokenId): bool
    {
        return ctype_digit($conversationId) && ctype_digit($participantId) && ctype_digit($tokenId)
            && $this->realtime->authorized($user, (int) $conversationId, (int) $participantId, (int) $tokenId);
    }
}
