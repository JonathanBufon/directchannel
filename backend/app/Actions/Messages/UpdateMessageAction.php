<?php

declare(strict_types=1);

namespace App\Actions\Messages;

use App\Models\Block;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

final class UpdateMessageAction
{
    public function execute(Message $message, User $actor, string $encryptedBody, int $revision): Message
    {
        return DB::transaction(function () use ($message, $actor, $encryptedBody, $revision): Message {
            Conversation::whereKey($message->conversation_id)->lockForUpdate()->firstOrFail();
            $locked = Message::whereKey($message->id)->lockForUpdate()->firstOrFail();
            Gate::forUser($actor)->authorize('update', $locked);
            if (! $locked->conversation->isGroup()) {
                $peers = $locked->conversation->participants()->active()->where('user_id', '!=', $actor->id)->pluck('user_id');
                $blocked = Block::where(fn ($query) => $query->where('blocker_user_id', $actor->id)->whereIn('blocked_user_id', $peers))
                    ->orWhere(fn ($query) => $query->where('blocked_user_id', $actor->id)->whereIn('blocker_user_id', $peers))->exists();
                abort_if($blocked, 403, 'Não é possível editar mensagens enquanto houver bloqueio entre os contatos.');
            }
            abort_unless($locked->revision === $revision, 409, 'A mensagem foi alterada. Atualize a conversa e tente novamente.');
            $locked->forceFill(['encrypted_body' => base64_decode($encryptedBody, true), 'revision' => $revision + 1, 'edited_at' => now()])->save();

            return $locked->load(['sender.user', 'attachments', 'messageReceipts' => fn ($query) => $query->where('recipient_participant_id', $locked->sender_participant_id)]);
        }, 3);
    }
}
