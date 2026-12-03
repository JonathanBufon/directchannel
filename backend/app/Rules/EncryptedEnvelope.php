<?php

declare(strict_types=1);

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Translation\PotentiallyTranslatedString;

class EncryptedEnvelope implements ValidationRule
{
    /**
     * Run the validation rule.
     *
     * @param  Closure(string, ?string=): PotentiallyTranslatedString  $fail
     */
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $bytes = is_string($value) ? base64_decode($value, true) : false;
        if ($bytes === false || $bytes === '' || base64_encode($bytes) !== $value || strlen($bytes) > 65536) {
            $fail('Informe um envelope cifrado em base64 válido, não vazio e de até 64 KB.');
        }
    }
}
