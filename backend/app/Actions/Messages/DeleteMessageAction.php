<?php

declare(strict_types=1);

namespace App\Actions\Messages;

use App\Models\Conversation;
use App\Models\Message;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

final class DeleteMessageAction
{
    public function execute(Message $message, User $actor, int $revision): Message
    {
        return DB::transaction(function () use ($message, $actor, $revision): Message {
            Conversation::whereKey($message->conversation_id)->lockForUpdate()->firstOrFail();
            $locked = Message::whereKey($message->id)->lockForUpdate()->firstOrFail();
            Gate::forUser($actor)->authorize('delete', $locked);
            abort_unless($locked->revision === $revision, 409, 'A mensagem foi alterada. Atualize a conversa e tente novamente.');
            $locked->attachments()->delete();
            $locked->forceFill(['deleted_at' => now(), 'revision' => $revision + 1])->save();

            return $locked->load(['sender.user', 'attachments', 'messageReceipts' => fn ($query) => $query->where('recipient_participant_id', $locked->sender_participant_id)]);
        }, 3);
    }
}
