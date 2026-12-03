<?php

declare(strict_types=1);

namespace App\Http\Requests\Conversations;

use App\Http\Requests\Users\ApiRequest;
use Illuminate\Support\Facades\Gate;

final class TypingRequest extends ApiRequest
{
    public function authorize(): bool
    {
        Gate::authorize('view', $this->route('conversation'));

        return true;
    }

    public function rules(): array
    {
        return ['is_typing' => ['required', 'boolean']];
    }

    public function attributes(): array
    {
        return array_merge(parent::attributes(), ['is_typing' => 'indicador de digitação']);
    }
}
