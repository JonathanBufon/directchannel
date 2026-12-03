<?php

declare(strict_types=1);

namespace Tests\Feature\Profile;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Feature\Admin\AuthenticatesApi;
use Tests\TestCase;

final class AvatarTest extends TestCase
{
    use AuthenticatesApi, RefreshDatabase;

    private function photo(int $width = 1024, int $height = 768): string
    {
        $image = imagecreatetruecolor($width, $height);
        imagefill($image, 0, 0, imagecolorallocate($image, 12, 102, 93));
        ob_start();
        imagejpeg($image, null, 95);
        $bytes = ob_get_clean();
        imagedestroy($image);

        return base64_encode($bytes);
    }

    public function test_photo_is_compressed_in_database_and_restored_on_a_new_login(): void
    {
        $user = $this->signIn(User::factory()->create(['password' => 'avatar-test-password']));
        $original = $this->photo();

        $response = $this->patchJson('/api/me', ['avatar_base64' => $original])->assertOk();

        $stored = $user->fresh()->avatar_base64;
        $bytes = base64_decode($stored, true);
        $size = getimagesizefromstring($bytes);
        $this->assertSame(256, $size[0]);
        $this->assertSame(256, $size[1]);
        $this->assertLessThanOrEqual(49152, strlen($bytes));
        $this->assertLessThan(strlen(base64_decode($original)), strlen($bytes));
        $response->assertJsonPath('data.avatar_base64', $stored);
        $this->postJson('/api/logout')->assertOk();
        $this->withoutToken();
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'avatar-test-password', 'device_name' => 'outro aparelho'])
            ->assertOk()->assertJsonPath('data.user.avatar_base64', $stored);
    }

    public function test_public_profiles_do_not_expose_photo_data_and_cannot_be_changed_by_another_user(): void
    {
        $alice = $this->signIn();
        $bob = User::factory()->create();
        $this->patchJson('/api/me', ['user_id' => $bob->id, 'avatar_base64' => $this->photo()])->assertOk();
        $this->assertNull($bob->fresh()->avatar_base64);
        $this->assertArrayNotHasKey('avatar_base64', $alice->fresh()->toArray());
        $this->signIn($bob);
        $public = $this->getJson('/api/users/'.$alice->id)->assertOk()->json('data');
        $this->assertArrayNotHasKey('avatar_base64', $public);
    }

    public function test_invalid_photo_cannot_overwrite_the_saved_image_or_other_fields(): void
    {
        $user = $this->signIn();
        $this->patchJson('/api/me', ['avatar_base64' => $this->photo()])->assertOk();
        $saved = $user->fresh()->avatar_base64;
        foreach (['bad base64', base64_encode('not an image'), $this->photo(2049, 2), base64_encode(str_repeat('x', 262145))] as $invalid) {
            $this->patchJson('/api/me', ['name' => 'Não salvar', 'avatar_base64' => $invalid])
                ->assertUnprocessable()->assertJsonValidationErrors('avatar_base64');
            $this->assertSame($saved, $user->fresh()->avatar_base64);
            $this->assertSame($user->name, $user->fresh()->name);
        }
    }

    public function test_photo_can_be_removed_and_account_deactivation_clears_it(): void
    {
        $user = $this->signIn(User::factory()->create(['password' => 'avatar-test-password']));
        $this->patchJson('/api/me', ['avatar_base64' => $this->photo()])->assertOk();
        $this->patchJson('/api/me', ['avatar_base64' => null])->assertOk()->assertJsonPath('data.avatar_base64', null);
        $this->assertNull($user->fresh()->avatar_base64);
        $this->patchJson('/api/me', ['avatar_base64' => $this->photo()])->assertOk();
        $this->deleteJson('/api/me', ['password' => 'avatar-test-password'])->assertOk();
        $this->assertNull(User::withTrashed()->findOrFail($user->id)->avatar_base64);
    }

    public function test_photo_update_requires_authentication(): void
    {
        $this->patchJson('/api/me', ['avatar_base64' => $this->photo()])->assertUnauthorized();
    }
}
