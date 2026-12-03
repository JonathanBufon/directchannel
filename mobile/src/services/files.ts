import { File } from 'expo-file-system';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as Crypto from 'expo-crypto';
import { ApiScope, sessionScope } from './api';
import {
    decodeBase64,
    decryptFile,
    encodeBase64,
    encryptFile,
} from './envelope';
import type { FileMetadata } from '../types/api';
import type { SelectedDocument } from './natives';

export async function uploadEncryptedFile(
    conversationId: number,
    file: SelectedDocument,
    context?: ApiScope,
): Promise<FileMetadata> {
    const scope = context ?? (await sessionScope());
    const info = await FileSystem.getInfoAsync(file.uri);
    if (!info.exists || info.isDirectory)
        throw new Error('O arquivo selecionado não está disponível.');
    if (info.size > 25 * 1024 * 1024 - 16)
        throw new Error('Selecione um arquivo menor que 25 MB.');
    const bytes = decodeBase64(
        await FileSystem.readAsStringAsync(file.uri, {
            encoding: FileSystem.EncodingType.Base64,
        }),
    );
    const encrypted = encryptFile(bytes);
    const uri = `${FileSystem.cacheDirectory}${Crypto.randomUUID()}.bin`;
    try {
        await FileSystem.writeAsStringAsync(
            uri,
            encodeBase64(encrypted.bytes),
            { encoding: FileSystem.EncodingType.Base64 },
        );
        const body = new FormData();
        // Expo serializes byte-backed parts directly. File.slice would construct an
        // RN Blob from a typed array, which Expo Go does not support.
        const encryptedFile = new File(uri);
        body.append('file', {
            name: 'encrypted.bin',
            type: 'application/octet-stream',
            bytes: () => encryptedFile.bytes(),
        } as unknown as Blob);
        await scope.assertCurrent();
        const upload = await scope.api.upload(conversationId, body);
        return {
            name: file.name,
            mimeType: file.mimeType ?? 'application/octet-stream',
            size: bytes.length,
            key: encrypted.key,
            nonce: encrypted.nonce,
            uploadId: upload.id,
        };
    } finally {
        await FileSystem.deleteAsync(uri, { idempotent: true });
    }
}
export async function openEncryptedFile(
    attachmentId: number,
    metadata: FileMetadata,
) {
    if (!(await Sharing.isAvailableAsync()))
        throw new Error(
            'Não há um aplicativo disponível para abrir este arquivo.',
        );
    const scope = await sessionScope();
    const bytes = await scope.request<Uint8Array>(
        `/attachments/${attachmentId}/download`,
        { responseType: 'bytes', timeoutMs: 60000 },
    );
    const plain = decryptFile(bytes, metadata.key, metadata.nonce);
    // A unique directory avoids overwriting an open file with the same name.
    const dir = `${FileSystem.cacheDirectory}dc-open-${Crypto.randomUUID()}/`;
    const name =
        metadata.name
            .replace(/[^\p{L}\p{N}._ -]/gu, '_')
            .replace(/^\.+/, '_')
            .slice(-160) || 'arquivo';
    const uri = dir + name;
    try {
        await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
        await FileSystem.writeAsStringAsync(uri, encodeBase64(plain), {
            encoding: FileSystem.EncodingType.Base64,
        });
        await scope.assertCurrent();
        await Sharing.shareAsync(uri, {
            mimeType: metadata.mimeType,
            dialogTitle: metadata.name,
        });
    } finally {
        await FileSystem.deleteAsync(dir, { idempotent: true });
    }
}
export const formatBytes = (bytes: number) =>
    bytes >= 1024 * 1024
        ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
        : bytes >= 1024
          ? `${(bytes / 1024).toFixed(1)} KB`
          : `${bytes} B`;
