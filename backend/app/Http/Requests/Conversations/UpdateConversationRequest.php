<?php

declare(strict_types=1);

namespace App\Http\Requests\Conversations;

use App\Http\Requests\Users\ApiRequest;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Support\Facades\Gate;

final class UpdateConversationRequest extends ApiRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        Gate::authorize('update', $this->route('conversation'));

        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'alias' => ['present', 'nullable', 'string', 'max:100'],
        ];
    }

    public function messages(): array
    {
        return array_merge(parent::messages(), ['alias.present' => 'Informe o nome da conversa ou null para restaurar o nome original.']);
    }
}
