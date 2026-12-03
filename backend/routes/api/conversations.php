<?php

declare(strict_types=1);

use App\Http\Controllers\Api\ConversationsController;
use App\Http\Controllers\Api\ConversationTypingController;
use Illuminate\Support\Facades\Route;

Route::middleware('auth:sanctum')->group(function (): void {
    Route::get('/conversations', [ConversationsController::class, 'index']);
    Route::post('/conversations', [ConversationsController::class, 'store']);
    Route::get('/conversations/{conversation}/typing', [ConversationTypingController::class, 'index']);
    Route::post('/conversations/{conversation}/typing', [ConversationTypingController::class, 'store'])->middleware('throttle:60,1');
    Route::get('/conversations/{conversation}', [ConversationsController::class, 'show']);
    Route::patch('/conversations/{conversation}', [ConversationsController::class, 'update']);
    Route::delete('/conversations/{conversation}', [ConversationsController::class, 'destroy']);
});
