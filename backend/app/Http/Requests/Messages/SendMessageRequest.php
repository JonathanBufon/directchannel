<?php

declare(strict_types=1);

namespace App\Http\Requests\Messages;

use App\Rules\EncryptedEnvelope;

final class SendMessageRequest extends MessageRequest
{
    public function rules(): array
    {
        return [
            'encrypted_body' => [
                'bail', 'required', 'string', 'max:87384',
                new EncryptedEnvelope,
            ],
            'temporary_upload_ids' => ['sometimes', 'array', 'max:10'],
            'temporary_upload_ids.*' => ['required', 'integer', 'min:1', 'distinct'],
        ];
    }
}
