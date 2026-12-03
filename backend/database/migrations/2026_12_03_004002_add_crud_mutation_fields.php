<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('conversation_participants', function (Blueprint $table): void {
            $table->string('alias', 100)->nullable();
        });
        Schema::table('messages', function (Blueprint $table): void {
            $table->unsignedInteger('revision')->default(1);
            $table->timestampTz('edited_at', 6)->nullable();
            $table->timestampTz('deleted_at', 6)->nullable();
        });
        Schema::table('attachments', function (Blueprint $table): void {
            $table->softDeletesTz('deleted_at', 6);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('attachments', fn (Blueprint $table) => $table->dropSoftDeletes());
        Schema::table('messages', fn (Blueprint $table) => $table->dropColumn(['revision', 'edited_at', 'deleted_at']));
        Schema::table('conversation_participants', fn (Blueprint $table) => $table->dropColumn('alias'));
    }
};
