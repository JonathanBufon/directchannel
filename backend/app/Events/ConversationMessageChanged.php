<?php

declare(strict_types=1);

namespace App\Events;

use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;

final class ConversationMessageChanged implements ShouldBroadcastNow
{
    /** @param list<PrivateChannel> $channels */
    public function __construct(
        private readonly int $conversationId,
        private readonly int $messageId,
        private readonly int $revision,
        private readonly array $channels,
    ) {}

    /** @return list<PrivateChannel> */
    public function broadcastOn(): array
    {
        return $this->channels;
    }

    public function broadcastAs(): string
    {
        return 'message.changed';
    }

    /** @return array{conversation_id: int, message_id: int, revision: int} */
    public function broadcastWith(): array
    {
        return ['conversation_id' => $this->conversationId, 'message_id' => $this->messageId, 'revision' => $this->revision];
    }
}
