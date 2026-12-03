<?php

declare(strict_types=1);

namespace App\Http\Requests\Messages;

use App\Rules\EncryptedEnvelope;
use Illuminate\Contracts\Validation\ValidationRule;

final class UpdateEncryptedContentRequest extends MessageMutationRequest
{
    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return array_merge(parent::rules(), ['encrypted_body' => ['bail', 'required', 'string', 'max:87384', new EncryptedEnvelope]]);
    }
}
