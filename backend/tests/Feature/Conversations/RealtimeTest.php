<?php

declare(strict_types=1);

namespace Tests\Feature\Conversations;

use App\Models\AccessGrantToken;
use App\Models\Conversation;
use App\Models\ConversationParticipant;
use App\Models\User;
use App\Support\ConversationRealtime;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Broadcast;
use Tests\Feature\Admin\AuthenticatesApi;
use Tests\TestCase;

final class RealtimeTest extends TestCase
{
    use AuthenticatesApi, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['broadcasting.default' => 'reverb', 'broadcasting.connections.reverb.key' => 'test-public-key',
            'broadcasting.connections.reverb.secret' => 'test-only-secret', 'broadcasting.connections.reverb.app_id' => 'test',
            'reverb.client_url' => 'wss://api.example.test']);
        Broadcast::purge();
        require base_path('routes/channels.php');
    }

    public function test_configuration_and_subscription_are_bound_to_the_current_token_and_membership(): void
    {
        $user = $this->signIn();
        $participant = ConversationParticipant::factory()->for($user, 'user')->create();
        $data = $this->getJson('/api/conversations/'.$participant->conversation_id.'/realtime')->assertOk()->json('data');
        $this->assertTrue($data['enabled']);
        $this->assertStringStartsWith('wss://api.example.test/app/test-public-key?', $data['url']);
        $this->postJson('/api/broadcasting/auth', ['socket_id' => '123.456', 'channel_name' => $data['channel']])->assertOk()->assertJsonStructure(['auth']);
        $this->signIn($user);
        $this->postJson('/api/broadcasting/auth', ['socket_id' => '123.456', 'channel_name' => $data['channel']])->assertForbidden();
        $this->signIn(User::factory()->admin()->create());
        $this->getJson('/api/conversations/'.$participant->conversation_id.'/realtime')->assertNotFound();
        $this->postJson('/api/broadcasting/auth', ['socket_id' => '123.456', 'channel_name' => $data['channel']])->assertForbidden();
    }

    public function test_archived_participations_and_revoked_grants_cannot_subscribe(): void
    {
        $user = $this->signIn();
        $participant = ConversationParticipant::factory()->for($user, 'user')->create();
        $data = $this->getJson('/api/conversations/'.$participant->conversation_id.'/realtime')->json('data');
        $participant->update(['left_at' => now()]);
        $this->postJson('/api/broadcasting/auth', ['socket_id' => '123.456', 'channel_name' => $data['channel']])->assertForbidden();
        $this->getJson('/api/conversations/'.$participant->conversation_id.'/realtime')->assertNotFound();
        $participant->update(['left_at' => null]);
        $user->accessGrants()->get()->each(fn ($grant) => $grant->update(['revoked_at' => now()]));
        $this->postJson('/api/broadcasting/auth', ['socket_id' => '123.456', 'channel_name' => $data['channel']])->assertUnauthorized();
    }

    public function test_authentication_is_required_and_disabled_realtime_exposes_no_credentials(): void
    {
        $conversation = Conversation::factory()->create();
        $this->getJson('/api/conversations/'.$conversation->id.'/realtime')->assertUnauthorized();
        $this->postJson('/api/broadcasting/auth', ['socket_id' => '123.456', 'channel_name' => 'private-anything'])->assertUnauthorized();
        $user = $this->signIn();
        $participant = ConversationParticipant::factory()->for($user, 'user')->create();
        config(['broadcasting.default' => 'null']);
        $this->getJson('/api/conversations/'.$participant->conversation_id.'/realtime')->assertExactJson(['data' => ['enabled' => false, 'url' => null, 'channel' => null]]);
    }

    public function test_broadcast_audience_excludes_old_memberships_and_revoked_or_expired_tokens(): void
    {
        $user = $this->signIn();
        $participant = ConversationParticipant::factory()->for($user, 'user')->create();
        $service = $this->app->make(ConversationRealtime::class);
        $configuration = $this->getJson('/api/conversations/'.$participant->conversation_id.'/realtime')->json('data');
        $channels = fn (): array => array_map(fn ($channel): string => (string) $channel, $service->channels($participant->conversation_id));
        $this->assertSame([$configuration['channel']], $channels());
        $link = AccessGrantToken::with('personalAccessToken', 'accessGrant')->firstOrFail();
        $link->personalAccessToken->update(['expires_at' => now()->subSecond()]);
        $this->assertSame([], $channels());
        $link->personalAccessToken->update(['expires_at' => now()->addHour()]);
        $link->accessGrant->update(['revoked_at' => now()]);
        $this->assertSame([], $channels());
        $link->accessGrant->update(['revoked_at' => null]);
        $participant->update(['left_at' => now()]);
        $this->assertSame([], $channels());
        $participant->update(['left_at' => null]);
        $link->personalAccessToken->delete();
        $this->assertSame([], $channels());
    }
}
