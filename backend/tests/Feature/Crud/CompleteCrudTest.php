<?php

declare(strict_types=1);

namespace Tests\Feature\Crud;

use App\Models\Attachment;
use App\Models\Block;
use App\Models\Conversation;
use App\Models\ConversationParticipant;
use App\Models\Message;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Tests\Feature\Users\ApiTestCase;

final class CompleteCrudTest extends ApiTestCase
{
    private function chat(): array
    {
        $author = $this->user();
        $reader = $this->user();
        $conversation = Conversation::factory()->create();
        $sender = ConversationParticipant::factory()->create(['conversation_id' => $conversation->id, 'user_id' => $author->id, 'joined_at' => now()->subDay()]);
        ConversationParticipant::factory()->create(['conversation_id' => $conversation->id, 'user_id' => $reader->id, 'joined_at' => now()->subDay()]);
        $message = Message::factory()->create(['conversation_id' => $conversation->id, 'sender_participant_id' => $sender->id]);

        return [$author, $reader, $conversation, $message];
    }

    public function test_new_read_and_update_routes_require_authentication(): void
    {
        [, , $conversation, $message] = $this->chat();
        $this->api('GET', "/api/messages/$message->id")->assertUnauthorized();
        $this->api('PATCH', "/api/conversations/$conversation->id", ['alias' => 'privado'])->assertUnauthorized();
    }

    public function test_conversation_alias_is_private_and_cannot_change_membership(): void
    {
        [$author, $reader, $conversation] = $this->chat();
        $this->signIn($author);
        $this->api('PATCH', "/api/conversations/$conversation->id", ['alias' => 'Meu projeto', 'user_id' => $reader->id, 'kind' => 'group'])
            ->assertOk()->assertJsonPath('data.alias', 'Meu projeto');
        $this->assertDatabaseHas('conversations', ['id' => $conversation->id, 'kind' => 'direct']);
        $this->assertDatabaseCount('conversation_participants', 2);
        $this->api('GET', '/api/conversations')->assertJsonPath('data.0.alias', 'Meu projeto');
        $this->signIn($reader);
        $this->api('GET', "/api/conversations/$conversation->id")->assertOk()->assertJsonPath('data.alias', null);
        $this->signIn($author);
        $this->api('PATCH', "/api/conversations/$conversation->id", ['alias' => null])->assertOk()->assertJsonPath('data.alias', null);
    }

    public function test_alias_validates_length_and_hides_conversations_from_outsiders(): void
    {
        [$author, , $conversation] = $this->chat();
        $this->signIn($author);
        $this->api('PATCH', "/api/conversations/$conversation->id", [])->assertUnprocessable()->assertJsonValidationErrors('alias');
        $this->api('PATCH', "/api/conversations/$conversation->id", ['alias' => str_repeat('a', 101)])->assertUnprocessable();
        $this->signIn($this->user(['is_admin' => true]));
        $this->api('PATCH', "/api/conversations/$conversation->id", ['alias' => 'invasão'])->assertNotFound();
        $this->assertNull($conversation->activeParticipantFor($author)->alias);
    }

    public function test_edit_replaces_only_ciphertext_and_rejects_stale_revision(): void
    {
        [$author, $reader, , $message] = $this->chat();
        $accepted = $message->accepted_at;
        $this->signIn($author);
        $body = base64_encode('novo envelope cifrado');
        $this->api('PATCH', "/api/messages/$message->id", ['encrypted_body' => $body, 'expected_revision' => 1, 'sender_participant_id' => 999])
            ->assertOk()->assertJsonPath('data.encrypted_body', $body)->assertJsonPath('data.revision', 2);
        $this->assertSame('novo envelope cifrado', $message->refresh()->encrypted_body);
        $this->assertTrue($message->accepted_at->equalTo($accepted));
        $this->assertNotNull($message->edited_at);
        $this->assertSame($author->id, $message->sender->user_id);
        $this->api('PATCH', "/api/messages/$message->id", ['encrypted_body' => base64_encode('obsoleto'), 'expected_revision' => 1])->assertConflict();
        $this->api('DELETE', "/api/messages/$message->id", ['expected_revision' => 1])->assertConflict();
        $this->assertSame('novo envelope cifrado', $message->refresh()->encrypted_body);
        $this->assertNull($message->deleted_at);
        $this->signIn($reader);
        $this->api('GET', "/api/messages/$message->id")->assertOk()->assertJsonPath('data.encrypted_body', $body);
    }

    public function test_delete_returns_a_tombstone_and_revokes_attached_downloads(): void
    {
        Storage::fake('local');
        [$author, $reader, $conversation, $message] = $this->chat();
        $attachment = Attachment::factory()->create(['message_id' => $message->id]);
        Storage::disk('local')->put($attachment->storage_key, 'ciphertext');
        $this->signIn($author);
        $this->api('DELETE', "/api/messages/$message->id", ['expected_revision' => 1])
            ->assertOk()->assertJsonPath('data.encrypted_body', '')->assertJsonPath('data.revision', 2)->assertJsonCount(0, 'data.attachments');
        $this->assertNotNull($message->refresh()->deleted_at);
        $this->assertSoftDeleted($attachment);
        $this->signIn($reader);
        $this->api('GET', "/api/conversations/$conversation->id/messages")->assertOk()->assertJsonPath('data.0.encrypted_body', '')->assertJsonCount(0, 'data.0.attachments');
        $this->api('GET', "/api/attachments/$attachment->id/download")->assertNotFound();
        $this->api('GET', "/api/conversations/$conversation->id")->assertJsonPath('data.latest_message', null);
    }

    public function test_latest_message_falls_back_after_deletion(): void
    {
        [$author, , $conversation, $message] = $this->chat();
        $previous = Message::factory()->create(['conversation_id' => $conversation->id, 'sender_participant_id' => $message->sender_participant_id, 'accepted_at' => now()->subHour()]);
        $this->signIn($author);
        $this->api('DELETE', "/api/messages/$message->id", ['expected_revision' => 1])->assertOk();
        $this->api('GET', "/api/conversations/$conversation->id")->assertJsonPath('data.latest_message.id', $previous->id);
    }

    public function test_message_mutation_permissions_require_visible_authorship_even_for_admins(): void
    {
        [$author, $reader, $conversation, $message] = $this->chat();
        $this->assertTrue(Gate::forUser($author)->allows('update', $message));
        $this->assertTrue(Gate::forUser($author)->allows('delete', $message));
        $this->assertFalse(Gate::forUser($reader)->allows('update', $message));
        $this->assertFalse(Gate::forUser($reader)->allows('delete', $message));
        $this->signIn($reader);
        $this->api('PATCH', "/api/messages/$message->id", ['encrypted_body' => 'YQ==', 'expected_revision' => 1])->assertForbidden();
        $this->api('DELETE', "/api/messages/$message->id", ['expected_revision' => 1])->assertForbidden();
        $this->signIn($this->user(['is_admin' => true]));
        $this->api('GET', "/api/messages/$message->id")->assertNotFound();
        $this->api('PATCH', "/api/messages/$message->id", [])->assertNotFound();
        $conversation->activeParticipantFor($author)->update(['left_at' => now()]);
        $this->signIn($author);
        $this->api('DELETE', "/api/messages/$message->id", ['expected_revision' => 1])->assertNotFound();
        $this->assertNull($message->refresh()->deleted_at);
    }

    public function test_ciphertext_validation_and_revision_are_required_before_mutation(): void
    {
        [$author, , , $message] = $this->chat();
        $original = $message->encrypted_body;
        $this->signIn($author);
        $this->api('PATCH', "/api/messages/$message->id", [])->assertUnprocessable()->assertJsonValidationErrors(['encrypted_body', 'expected_revision']);
        foreach (['', '???', 'Y Q==', base64_encode(str_repeat('a', 65537))] as $invalid) {
            $this->api('PATCH', "/api/messages/$message->id", ['encrypted_body' => $invalid, 'expected_revision' => 1])->assertUnprocessable();
        }
        $this->api('DELETE', "/api/messages/$message->id", ['expected_revision' => 0])->assertUnprocessable();
        $this->assertSame($original, $message->refresh()->encrypted_body);
        $this->assertSame(1, $message->revision);
    }

    public function test_attachment_edit_updates_encrypted_metadata_and_delete_is_logical(): void
    {
        Storage::fake('local');
        [$author, $reader, , $message] = $this->chat();
        $attachment = Attachment::factory()->create(['message_id' => $message->id]);
        Storage::disk('local')->put($attachment->storage_key, 'original-ciphertext');
        $this->signIn($author);
        $body = base64_encode('novo envelope com metadados cifrados');
        $this->api('PATCH', "/api/attachments/$attachment->id", ['encrypted_body' => $body, 'expected_revision' => 1, 'storage_key' => 'evil'])
            ->assertOk()->assertJsonPath('data.encrypted_body', $body)->assertJsonPath('data.revision', 2);
        $this->assertSame($attachment->storage_key, $attachment->refresh()->storage_key);
        $this->assertSame('original-ciphertext', Storage::disk('local')->get($attachment->storage_key));
        $this->api('DELETE', "/api/attachments/$attachment->id", ['expected_revision' => 1])->assertConflict();
        $this->assertNotSoftDeleted($attachment);
        $this->api('DELETE', "/api/attachments/$attachment->id", ['expected_revision' => 2])
            ->assertOk()->assertJsonPath('data.revision', 3)->assertJsonCount(0, 'data.attachments');
        $this->assertSoftDeleted($attachment);
        $this->assertNull($message->refresh()->deleted_at);
        $this->signIn($reader);
        $this->api('GET', "/api/attachments/$attachment->id")->assertNotFound();
        $this->api('GET', "/api/attachments/$attachment->id/download")->assertNotFound();
    }

    public function test_block_prevents_editing_as_a_workaround_but_allows_deletion(): void
    {
        [$author, $reader, , $message] = $this->chat();
        Block::create(['blocker_user_id' => $reader->id, 'blocked_user_id' => $author->id]);
        $original = $message->encrypted_body;
        $this->signIn($author);
        $this->api('PATCH', "/api/messages/$message->id", ['encrypted_body' => 'YQ==', 'expected_revision' => 1])->assertForbidden();
        $this->assertSame($original, $message->refresh()->encrypted_body);
        $this->api('DELETE', "/api/messages/$message->id", ['expected_revision' => 1])->assertOk();
    }
}
