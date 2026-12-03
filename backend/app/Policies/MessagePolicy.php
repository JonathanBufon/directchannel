<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\Conversation;
use App\Models\Message;
use App\Models\User;
use Illuminate\Auth\Access\Response;

final class MessagePolicy
{
    public function viewAny(User $user, Conversation $conversation): Response
    {
        return $conversation->activeParticipantFor($user) !== null
            ? Response::allow() : Response::denyAsNotFound('Conversa não encontrada.');
    }

    public function create(User $user, Conversation $conversation): Response
    {
        return $this->viewAny($user, $conversation);
    }

    public function view(User $user, Message $message): Response
    {
        $participant = $message->conversation->activeParticipantFor($user);

        return $participant?->canSee($message) === true
            ? Response::allow() : Response::denyAsNotFound('Mensagem não encontrada.');
    }

    public function update(User $user, Message $message): Response
    {
        $visibility = $this->view($user, $message);
        if ($visibility->denied() || $message->deleted_at !== null) {
            return Response::denyAsNotFound('Mensagem não encontrada.');
        }

        return $message->sender->user_id === $user->id
            ? Response::allow() : Response::deny('Somente o autor pode alterar ou excluir a mensagem.');
    }

    public function delete(User $user, Message $message): Response
    {
        return $this->update($user, $message);
    }
}
