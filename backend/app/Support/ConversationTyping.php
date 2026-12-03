<?php

declare(strict_types=1);

namespace App\Support;

use App\Models\Block;
use App\Models\Conversation;
use App\Models\ConversationParticipant;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Gate;

final class ConversationTyping
{
    private const LIFETIME_SECONDS = 7;

    public function update(Conversation $conversation, User $actor, bool $typing): void
    {
        Gate::forUser($actor)->authorize('view', $conversation);
        $participant = $conversation->activeParticipantFor($actor);
        $key = $this->key($participant);
        if (! $typing) {
            Cache::forget($key);

            return;
        }
        abort_if($this->blocked($conversation, $actor), 403, 'Não é possível indicar digitação entre contatos bloqueados.');
        Cache::put($key, true, self::LIFETIME_SECONDS);
    }

    /** @return list<array{id: int, name: string}> */
    public function participants(Conversation $conversation, User $actor): array
    {
        Gate::forUser($actor)->authorize('view', $conversation);
        if ($this->blocked($conversation, $actor)) {
            return [];
        }
        $participants = $conversation->participants()->active()->where('user_id', '!=', $actor->id)
            ->whereHas('user', fn ($query) => $query->whereDoesntHave('accountBlocks', fn ($blocks) => $blocks->open()))
            ->with('user:id,name')->orderBy('id')->get();
        $states = Cache::many($participants->map(fn ($participant): string => $this->key($participant))->all());

        return $participants->filter(fn ($participant): bool => ($states[$this->key($participant)] ?? false) === true)
            ->map(fn ($participant): array => ['id' => $participant->user_id, 'name' => $participant->user->name])
            ->values()->all();
    }

    private function key(ConversationParticipant $participant): string
    {
        return 'typing:'.$participant->conversation_id.':'.$participant->id;
    }

    private function blocked(Conversation $conversation, User $actor): bool
    {
        if ($conversation->isGroup()) {
            return false;
        }
        $peers = $conversation->participants()->active()->where('user_id', '!=', $actor->id)->pluck('user_id');

        return Block::query()->where(function ($query) use ($actor, $peers): void {
            $query->where('blocker_user_id', $actor->id)->whereIn('blocked_user_id', $peers);
        })->orWhere(function ($query) use ($actor, $peers): void {
            $query->where('blocked_user_id', $actor->id)->whereIn('blocker_user_id', $peers);
        })->exists();
    }
}
