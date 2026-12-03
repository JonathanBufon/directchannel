<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Conversations\TypingRequest;
use App\Models\Conversation;
use App\Support\ConversationTyping;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

final class ConversationTypingController extends Controller
{
    public function index(Request $request, Conversation $conversation, ConversationTyping $typing): JsonResponse
    {
        return response()->json(['data' => $typing->participants($conversation, $request->user())]);
    }

    public function store(TypingRequest $request, Conversation $conversation, ConversationTyping $typing): Response
    {
        $typing->update($conversation, $request->user(), $request->boolean('is_typing'));

        return response()->noContent();
    }
}
