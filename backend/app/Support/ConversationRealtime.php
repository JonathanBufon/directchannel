<?php

declare(strict_types=1);

namespace App\Support;

use App\Models\AccessGrantToken;
use App\Models\Conversation;
use App\Models\User;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Support\Facades\Gate;
use Laravel\Sanctum\PersonalAccessToken;

final class ConversationRealtime
{
    public function name(int $conversationId, int $participantId, int $tokenId): string
    {
        return 'conversation.'.$conversationId.'.participant.'.$participantId.'.access.'.$tokenId;
    }

    public function authorized(User $user, int $conversationId, int $participantId, int $tokenId): bool
    {
        $token = $user->currentAccessToken();
        if (! $token instanceof PersonalAccessToken || $token->getKey() !== $tokenId) {
            return false;
        }
        $link = AccessGrantToken::with('accessGrant')->find($tokenId);
        if ($link?->accessGrant?->isActive() !== true || $link->accessGrant->user_id !== $user->id) {
            return false;
        }

        return $user->participations()->active()->whereKey($participantId)->where('conversation_id', $conversationId)->exists();
    }

    /** @return array{enabled: bool, url: ?string, channel: ?string} */
    public function configuration(Conversation $conversation, User $user): array
    {
        Gate::forUser($user)->authorize('view', $conversation);
        $token = $user->currentAccessToken();
        $participant = $conversation->activeParticipantFor($user);
        $key = (string) config('broadcasting.connections.reverb.key');
        $baseUrl = rtrim((string) config('reverb.client_url'), '/');
        $enabled = config('broadcasting.default') === 'reverb' && $key !== ''
            && preg_match('#^wss?://[^/]+$#', $baseUrl) === 1
            && $token instanceof PersonalAccessToken;

        return [
            'enabled' => $enabled,
            'url' => $enabled ? $baseUrl.'/app/'.rawurlencode($key).'?protocol=7&client=directchannel&version=1&flash=false' : null,
            'channel' => $enabled ? 'private-'.$this->name($conversation->id, $participant->id, $token->getKey()) : null,
        ];
    }

    /**
     * Recompute recipients after commit. Previously authorized sockets for removed
     * memberships, expired tokens or revoked access grants are never targeted.
     *
     * @return list<PrivateChannel>
     */
    public function channels(int $conversationId): array
    {
        $conversation = Conversation::find($conversationId);
        if ($conversation === null) {
            return [];
        }
        $participants = $conversation->participants()->active()
            ->whereHas('user', fn ($query) => $query->whereDoesntHave('accountBlocks', fn ($blocks) => $blocks->open()))
            ->get()->keyBy('user_id');
        $expiration = config('sanctum.expiration');
        $tokens = AccessGrantToken::query()
            ->whereHas('accessGrant', fn ($query) => $query->active()->whereIn('user_id', $participants->keys()))
            ->whereHas('personalAccessToken', function ($query) use ($expiration): void {
                $query->where(fn ($query) => $query->whereNull('expires_at')->orWhere('expires_at', '>', now()));
                if ($expiration) {
                    $query->where('created_at', '>', now()->subMinutes((int) $expiration));
                }
            })->with(['accessGrant', 'personalAccessToken'])->get();
        $channels = [];
        foreach ($tokens as $token) {
            $participant = $participants->get($token->accessGrant->user_id);
            if ($token->personalAccessToken->tokenable_type !== User::class || $token->personalAccessToken->tokenable_id !== $participant->user_id) {
                continue;
            }
            $channels[] = new PrivateChannel($this->name($conversationId, $participant->id, $token->personal_access_token_id));
        }

        return $channels;
    }
}
