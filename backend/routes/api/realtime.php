<?php

declare(strict_types=1);

use App\Http\Controllers\Api\ConversationRealtimeController;
use Illuminate\Support\Facades\Route;

Route::middleware('auth:sanctum')->get('/conversations/{conversation}/realtime', ConversationRealtimeController::class);
