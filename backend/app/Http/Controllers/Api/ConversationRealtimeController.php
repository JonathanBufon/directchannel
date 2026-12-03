<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Conversation;
use App\Support\ConversationRealtime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class ConversationRealtimeController extends Controller
{
    public function __invoke(Request $request, Conversation $conversation, ConversationRealtime $realtime): JsonResponse
    {
        return response()->json(['data' => $realtime->configuration($conversation, $request->user())]);
    }
}
