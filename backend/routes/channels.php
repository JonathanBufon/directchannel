<?php

declare(strict_types=1);

use App\Broadcasting\ConversationChannel;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('conversation.{conversationId}.participant.{participantId}.access.{tokenId}', ConversationChannel::class, ['guards' => ['sanctum']]);
