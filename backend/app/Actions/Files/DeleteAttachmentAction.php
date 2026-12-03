<?php

declare(strict_types=1);

namespace App\Actions\Files;

use App\Models\Attachment;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

final class DeleteAttachmentAction
{
    public function execute(Attachment $attachment, User $actor, int $revision): Message
    {
        return DB::transaction(function () use ($attachment, $actor, $revision): Message {
            Conversation::whereKey($attachment->message->conversation_id)->lockForUpdate()->firstOrFail();
            $message = Message::whereKey($attachment->message_id)->lockForUpdate()->firstOrFail();
            $locked = Attachment::whereKey($attachment->id)->lockForUpdate()->firstOrFail();
            Gate::forUser($actor)->authorize('delete', $locked);
            abort_unless($message->revision === $revision, 409, 'A mensagem foi alterada. Atualize a conversa e tente novamente.');
            $locked->delete();
            $message->forceFill(['revision' => $revision + 1, 'edited_at' => now()])->save();

            return $message->load(['sender.user', 'attachments', 'messageReceipts' => fn ($query) => $query->where('recipient_participant_id', $message->sender_participant_id)]);
        }, 3);
    }
}
