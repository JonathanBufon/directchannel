<?php

declare(strict_types=1);

namespace App\Observers;

use App\Events\ConversationMessageChanged;
use App\Models\Message;
use App\Support\ConversationRealtime;
use Illuminate\Contracts\Events\ShouldHandleEventsAfterCommit;
use Throwable;

final class MessageObserver implements ShouldHandleEventsAfterCommit
{
    public function __construct(private readonly ConversationRealtime $realtime) {}

    public function saved(Message $message): void
    {
        if (config('broadcasting.default') !== 'reverb' || (! $message->wasRecentlyCreated && ! $message->wasChanged(['revision', 'encrypted_body', 'edited_at', 'deleted_at']))) {
            return;
        }
        try {
            $channels = $this->realtime->channels($message->conversation_id);
            if ($channels !== []) {
                event(new ConversationMessageChanged($message->conversation_id, $message->id, $message->revision ?? 1, $channels));
            }
        } catch (Throwable $exception) {
            // The mutation has committed. A WebSocket outage must not make clients
            // retry a successful send; polling recovers the committed state.
            report($exception);
        }
    }
}
