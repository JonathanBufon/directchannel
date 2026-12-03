<?php

declare(strict_types=1);

namespace App\Actions\Files;

use App\Actions\Messages\UpdateMessageAction;
use App\Models\Attachment;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

final class UpdateAttachmentAction
{
    public function __construct(private readonly UpdateMessageAction $updateMessage) {}

    public function execute(Attachment $attachment, User $actor, string $encryptedBody, int $revision): Message
    {
        return DB::transaction(function () use ($attachment, $actor, $encryptedBody, $revision): Message {
            Conversation::whereKey($attachment->message->conversation_id)->lockForUpdate()->firstOrFail();
            $message = Message::whereKey($attachment->message_id)->lockForUpdate()->firstOrFail();
            $locked = Attachment::whereKey($attachment->id)->lockForUpdate()->firstOrFail();
            Gate::forUser($actor)->authorize('update', $locked);

            return $this->updateMessage->execute($message, $actor, $encryptedBody, $revision);
        }, 3);
    }
}
