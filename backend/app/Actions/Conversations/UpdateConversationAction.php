<?php

declare(strict_types=1);

namespace App\Actions\Conversations;

use App\Models\Conversation;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

final class UpdateConversationAction
{
    public function __construct(private readonly ShowConversationAction $show) {}

    public function execute(Conversation $conversation, User $actor, ?string $alias): Conversation
    {
        return DB::transaction(function () use ($conversation, $actor, $alias): Conversation {
            $locked = Conversation::whereKey($conversation->id)->lockForUpdate()->firstOrFail();
            Gate::forUser($actor)->authorize('update', $locked);
            $locked->activeParticipantFor($actor)->update(['alias' => $alias]);

            return $this->show->execute($locked, $actor);
        }, 3);
    }
}
