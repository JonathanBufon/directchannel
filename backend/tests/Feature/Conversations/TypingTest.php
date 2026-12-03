<?php

declare(strict_types=1);

namespace Tests\Feature\Conversations;

use App\Models\Block;
use App\Models\Conversation;
use App\Models\ConversationParticipant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Feature\Admin\AuthenticatesApi;
use Tests\TestCase;

final class TypingTest extends TestCase
{
    use AuthenticatesApi, RefreshDatabase;

    public function test_peer_typing_is_temporary_excludes_self_and_stops_explicitly(): void
    {
        $this->freezeTime();
        $alice = $this->signIn();
        $participant = ConversationParticipant::factory()->for($alice, 'user')->create();
        $conversation = $participant->conversation;
        $bob = User::factory()->create();
        ConversationParticipant::factory()->for($conversation)->for($bob)->create();
        $path = '/api/conversations/'.$conversation->id.'/typing';

        $this->postJson($path, ['is_typing' => true])->assertNoContent();
        $this->getJson($path)->assertExactJson(['data' => []]);
        $this->signIn($bob);
        $this->getJson($path)->assertExactJson(['data' => [['id' => $alice->id, 'name' => $alice->name]]]);
        $this->travel(8)->seconds();
        $this->getJson($path)->assertExactJson(['data' => []]);
        $this->signIn($alice);
        $this->postJson($path, ['is_typing' => true])->assertNoContent();
        $this->postJson($path, ['is_typing' => false])->assertNoContent();
        $this->signIn($bob);
        $this->getJson($path)->assertExactJson(['data' => []]);
        $this->assertDatabaseCount('messages', 0);
    }

    public function test_only_current_members_can_publish_or_read_and_invalid_states_are_rejected(): void
    {
        $alice = $this->signIn();
        $participant = ConversationParticipant::factory()->for($alice, 'user')->create();
        $path = '/api/conversations/'.$participant->conversation_id.'/typing';

        $this->postJson($path, [])->assertUnprocessable()->assertJsonValidationErrors('is_typing');
        $this->postJson($path, ['is_typing' => 'secret draft'])->assertUnprocessable();
        $participant->update(['left_at' => now()]);
        $this->postJson($path, ['is_typing' => true])->assertNotFound();
        $this->getJson($path)->assertNotFound();
        $this->signIn(User::factory()->admin()->create());
        $this->getJson($path)->assertNotFound();
        $this->postJson($path, ['is_typing' => true])->assertNotFound();
    }

    public function test_unauthenticated_users_cannot_access_typing(): void
    {
        $conversation = Conversation::factory()->create();
        $path = '/api/conversations/'.$conversation->id.'/typing';
        $this->getJson($path)->assertUnauthorized();
        $this->postJson($path, ['is_typing' => true])->assertUnauthorized();
    }

    public function test_blocks_hide_typing_and_prevent_new_indications_in_both_directions(): void
    {
        $alice = $this->signIn();
        $participant = ConversationParticipant::factory()->for($alice, 'user')->create();
        $bob = User::factory()->create();
        ConversationParticipant::factory()->for($participant->conversation)->for($bob)->create();
        $path = '/api/conversations/'.$participant->conversation_id.'/typing';
        $this->postJson($path, ['is_typing' => true])->assertNoContent();
        Block::create(['blocker_user_id' => $bob->id, 'blocked_user_id' => $alice->id]);

        $this->postJson($path, ['is_typing' => true])->assertForbidden();
        $this->signIn($bob);
        $this->getJson($path)->assertExactJson(['data' => []]);
        $this->postJson($path, ['is_typing' => true])->assertForbidden();
    }

    public function test_group_indications_are_isolated_and_disappeared_members_are_not_returned(): void
    {
        $alice = $this->signIn();
        $group = Conversation::factory()->group()->create();
        $aliceParticipant = ConversationParticipant::factory()->for($group)->for($alice)->create();
        $bob = User::factory()->create();
        ConversationParticipant::factory()->for($group)->for($bob)->create();
        $other = ConversationParticipant::factory()->for($alice, 'user')->create()->conversation;
        $path = '/api/conversations/'.$group->id.'/typing';
        $this->postJson($path, ['is_typing' => true])->assertNoContent();
        $this->getJson('/api/conversations/'.$other->id.'/typing')->assertExactJson(['data' => []]);
        $this->signIn($bob);
        $this->getJson($path)->assertExactJson(['data' => [['id' => $alice->id, 'name' => $alice->name]]]);
        $aliceParticipant->update(['left_at' => now()]);
        $this->getJson($path)->assertExactJson(['data' => []]);
    }
}
