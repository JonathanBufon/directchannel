<?php

declare(strict_types=1);

namespace App\Providers;

use App\Models\Message;
use App\Models\PersonalAccessToken;
use App\Models\User;
use App\Observers\MessageObserver;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;
use Laravel\Sanctum\Sanctum;

final class AppServiceProvider extends ServiceProvider
{
    public function register(): void {}

    public function boot(): void
    {
        Message::observe(MessageObserver::class);
        Sanctum::usePersonalAccessTokenModel(PersonalAccessToken::class);
        Gate::define('admin', fn (User $user): bool => $user->is_admin);
    }
}
