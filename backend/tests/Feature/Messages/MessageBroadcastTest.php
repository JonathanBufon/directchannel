<?php

declare(strict_types=1);

namespace Tests\Feature\Messages;

use App\Actions\Files\DeleteAttachmentAction;
use App\Actions\Files\UpdateAttachmentAction;
use App\Actions\Messages\DeleteMessageAction;
use App\Actions\Messages\SendMessageAction;
use App\Actions\Messages\UpdateMessageAction;
use App\Events\ConversationMessageChanged;
use App\Models\Attachment;
use App\Models\ConversationParticipant;
use App\Models\Message;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\DB;
use Tests\Feature\Admin\AuthenticatesApi;
use Tests\TestCase;

final class MessageBroadcastTest extends TestCase
{
    // Real commits are necessary to verify the observer's after-commit boundary.
    use AuthenticatesApi, DatabaseMigrations;

    public function test_send_edits_deletions_and_attachment_mutations_broadcast_only_invalidation_metadata(): void
    {
        $this->signIn();
        $this->getJson('/api/me')->assertOk();
        $user = auth()->user();
        $participant = ConversationParticipant::factory()->for($user, 'user')->create();
        $events = [];
        Broadcast::shouldReceive('queue')->andReturnUsing(function (ConversationMessageChanged $event) use (&$events): void {
            $events[] = $event;
        });
        config(['broadcasting.default' => 'reverb']);
        $message = $this->app->make(SendMessageAction::class)->execute($participant->conversation, $user, base64_encode('first encrypted envelope'), []);
        $this->assertCount(1, $events);
        $updated = $this->app->make(UpdateMessageAction::class)->execute($message, $user, base64_encode('edited encrypted envelope'), 1);
        $this->app->make(DeleteMessageAction::class)->execute($updated, $user, 2);
        $other = Message::factory()->for($participant, 'sender')->create();
        $attachment = Attachment::factory()->for($other)->create();
        $renamed = $this->app->make(UpdateAttachmentAction::class)->execute($attachment, $user, base64_encode('encrypted filename'), 1);
        $this->app->make(DeleteAttachmentAction::class)->execute($attachment, $user, $renamed->revision);
        $this->assertCount(6, $events);
        foreach ($events as $event) {
            $this->assertSame(['conversation_id', 'message_id', 'revision'], array_keys($event->broadcastWith()));
            $this->assertSame('message.changed', $event->broadcastAs());
        }
        $this->assertSame(3, $events[2]->broadcastWith()['revision']);
        $this->assertSame(3, $events[5]->broadcastWith()['revision']);
    }

    public function test_no_event_is_published_before_commit_or_for_a_rolled_back_mutation(): void
    {
        $this->signIn();
        $this->getJson('/api/me')->assertOk();
        $user = auth()->user();
        $participant = ConversationParticipant::factory()->for($user, 'user')->create();
        $events = [];
        Broadcast::shouldReceive('queue')->andReturnUsing(function (ConversationMessageChanged $event) use (&$events): void {
            $events[] = $event;
        });
        config(['broadcasting.default' => 'reverb']);
        DB::beginTransaction();
        Message::factory()->for($participant, 'sender')->create();
        $this->assertSame([], $events);
        DB::rollBack();
        $this->assertSame([], $events);
        DB::beginTransaction();
        $message = Message::factory()->for($participant, 'sender')->create();
        $this->assertSame([], $events);
        DB::commit();
        $this->assertCount(1, $events);
        $this->assertSame($message->id, $events[0]->broadcastWith()['message_id']);
    }

    public function test_broadcast_outage_does_not_undo_or_fail_a_committed_message(): void
    {
        $this->signIn();
        $this->getJson('/api/me')->assertOk();
        $user = auth()->user();
        $participant = ConversationParticipant::factory()->for($user, 'user')->create();
        Broadcast::shouldReceive('queue')->andThrow(new \RuntimeException('reverb unavailable'));
        config(['broadcasting.default' => 'reverb']);
        $message = $this->app->make(SendMessageAction::class)->execute($participant->conversation, $user, base64_encode('encrypted'), []);
        $this->assertModelExists($message);
    }
}
