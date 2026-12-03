<?php

declare(strict_types=1);

namespace App\Http\Requests\Messages;

use App\Http\Requests\Users\ApiRequest;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Support\Facades\Gate;

class MessageMutationRequest extends ApiRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        Gate::authorize($this->isMethod('DELETE') ? 'delete' : 'update', $this->route('attachment') ?? $this->route('message'));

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
            'expected_revision' => ['required', 'integer', 'min:1'],
        ];
    }

    public function attributes(): array
    {
        return array_merge(parent::attributes(), ['expected_revision' => 'revisão da mensagem', 'encrypted_body' => 'conteúdo cifrado']);
    }
}
