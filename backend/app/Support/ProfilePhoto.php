<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Validation\ValidationException;

final class ProfilePhoto
{
    public static function validInput(string $encoded): bool
    {
        $bytes = base64_decode($encoded, true);
        if ($bytes === false || $bytes === '' || strlen($bytes) > 262144 || base64_encode($bytes) !== $encoded) {
            return false;
        }
        $info = @getimagesizefromstring($bytes);

        return $info !== false && $info[2] === IMAGETYPE_JPEG
            && $info[0] > 0 && $info[1] > 0 && $info[0] <= 2048 && $info[1] <= 2048;
    }

    public function compress(string $encoded): string
    {
        if (! self::validInput($encoded)) {
            throw ValidationException::withMessages(['avatar_base64' => 'A foto de perfil é inválida.']);
        }
        $source = @imagecreatefromstring(base64_decode($encoded, true));
        if ($source === false) {
            throw ValidationException::withMessages(['avatar_base64' => 'Não foi possível processar a foto de perfil.']);
        }
        $width = imagesx($source);
        $height = imagesy($source);
        $crop = min($width, $height);
        $side = min(256, $crop);
        $thumbnail = imagecreatetruecolor($side, $side);
        try {
            imagecopyresampled($thumbnail, $source, 0, 0, (int) (($width - $crop) / 2), (int) (($height - $crop) / 2), $side, $side, $crop, $crop);
            ob_start();
            try {
                imagejpeg($thumbnail, null, 75);
                $bytes = ob_get_contents();
            } finally {
                ob_end_clean();
            }
            if (! is_string($bytes) || $bytes === '' || strlen($bytes) > 49152) {
                throw ValidationException::withMessages(['avatar_base64' => 'A foto de perfil é muito grande. Escolha outra imagem.']);
            }

            return base64_encode($bytes);
        } finally {
            imagedestroy($source);
            imagedestroy($thumbnail);
        }
    }
}
