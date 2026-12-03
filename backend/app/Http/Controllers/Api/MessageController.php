<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Actions\Messages\DeleteMessageAction;
use App\Actions\Messages\ListMessagesAction;
use App\Actions\Messages\MarkMessageReceiptAction;
use App\Actions\Messages\SendMessageAction;
use App\Actions\Messages\UpdateMessageAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Messages\ListMessagesRequest;
use App\Http\Requests\Messages\MessageMutationRequest;
use App\Http\Requests\Messages\SendMessageRequest;
use App\Http\Requests\Messages\UpdateEncryptedContentRequest;
use App\Http\Resources\Messages\MessageResource;
use App\Models\Conversation;
use App\Models\Message;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

final class MessageController extends Controller
{
    public function index(ListMessagesRequest $request, Conversation $conversation, ListMessagesAction $action): AnonymousResourceCollection
    {
        $data = $request->validated();
        $messages = $action->execute($conversation, $request->user(), isset($data['before_id']) ? (int) $data['before_id'] : null, (int) ($data['limit'] ?? 30));

        return MessageResource::collection($messages)->additional(['meta' => ['next_before_id' => $messages->last()?->id]]);
    }

    public function store(SendMessageRequest $request, Conversation $conversation, SendMessageAction $action): JsonResponse
    {
        $data = $request->validated();

        return (new MessageResource($action->execute($conversation, $request->user(), $data['encrypted_body'], $data['temporary_upload_ids'] ?? [])))->response()->setStatusCode(201);
    }

    public function delivered(Request $request, Message $message, MarkMessageReceiptAction $action): Response
    {
        $action->execute($message, $request->user(), false);

        return response()->noContent();
    }

    public function read(Request $request, Message $message, MarkMessageReceiptAction $action): Response
    {
        $action->execute($message, $request->user(), true);

        return response()->noContent();
    }

    public function show(Request $request, Message $message): MessageResource
    {
        Gate::authorize('view', $message);

        return new MessageResource($message->load(['sender.user' => fn ($query) => $query->withTrashed(), 'attachments', 'messageReceipts' => fn ($query) => $query->where('recipient_participant_id', $message->conversation->activeParticipantFor($request->user())->id)]));
    }

    public function update(UpdateEncryptedContentRequest $request, Message $message, UpdateMessageAction $action): MessageResource
    {
        return new MessageResource($action->execute($message, $request->user(), $request->validated('encrypted_body'), (int) $request->validated('expected_revision')));
    }

    public function destroy(MessageMutationRequest $request, Message $message, DeleteMessageAction $action): MessageResource
    {
        return new MessageResource($action->execute($message, $request->user(), (int) $request->validated('expected_revision')));
    }
}
