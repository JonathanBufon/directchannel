import {
    ImageManipulator,
    SaveFormat,
    type ImageRef,
} from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';

export async function compressProfilePhoto(uri: string): Promise<string> {
    const context = ImageManipulator.manipulate(uri);
    let image: ImageRef | undefined;
    let temporary: string | undefined;
    try {
        context.resize({ width: 512 });
        image = await context.renderAsync();
        const result = await image.saveAsync({
            format: SaveFormat.JPEG,
            compress: 0.75,
            base64: true,
        });
        temporary = result.uri;
        if (!result.base64 || result.base64.length > 349528)
            throw new Error(
                'Não foi possível reduzir a foto. Escolha outra imagem.',
            );
        return result.base64;
    } finally {
        image?.release();
        context.release();
        if (temporary && temporary !== uri)
            await FileSystem.deleteAsync(temporary, { idempotent: true }).catch(
                () => undefined,
            );
    }
}
