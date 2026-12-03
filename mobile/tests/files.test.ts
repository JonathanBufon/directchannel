import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';
import * as envelope from '../src/services/envelope';
// Exercise the serializer installed in Expo Go, rather than Node's more permissive upload client.
// @ts-ignore Expo does not export this implementation from its public package entry point.
import { convertFormDataAsync } from '../node_modules/expo/src/winter/fetch/convertFormData';
// @ts-ignore Same runtime FormData patch that Expo installs on React Native.
import { installFormDataPatch } from '../node_modules/expo/src/winter/FormData';

const realRequire = createRequire(import.meta.url);
const source = ts.transpileModule(
    readFileSync(new URL('../src/services/files.ts', import.meta.url), 'utf8'),
    {
        compilerOptions: {
            module: ts.ModuleKind.CommonJS,
            target: ts.ScriptTarget.ES2022,
        },
    },
).outputText;

test('the encrypted upload is accepted by Expo Go multipart and cleans temporary files', async (t) => {
    class NativeFormData {
        _parts: unknown[] = [];
    }
    const ExpoFormData = installFormDataPatch(
        NativeFormData as unknown as typeof FormData,
    );
    const previousFormData = globalThis.FormData;
    globalThis.FormData = ExpoFormData as unknown as typeof FormData;
    t.after(() => {
        globalThis.FormData = previousFormData;
    });
    const previousBlob = globalThis.Blob;
    // Match Expo Go's RN Blob restriction; Node's Blob silently accepted File.slice.
    globalThis.Blob = class {
        constructor(parts: unknown[]) {
            if (
                parts.some(
                    (part) =>
                        part instanceof ArrayBuffer || ArrayBuffer.isView(part),
                )
            )
                throw new Error(
                    "Creating blobs from 'ArrayBuffer' and 'ArrayBufferView' are not supported",
                );
        }
    } as unknown as typeof Blob;
    t.after(() => {
        globalThis.Blob = previousBlob;
    });
    const original = new Uint8Array([255, 216, 255, 0, 1, 200, 255, 217]);
    const saved = new Map<string, Uint8Array>();
    let deleted = false;
    let submitted: Uint8Array | undefined;
    class NativeFile {
        get name() {
            return this.uri.split('/').pop()!;
        }
        type = 'application/macbinary';
        constructor(public uri: string) {}
        bytes = async () => saved.get(this.uri)!;
        slice(start?: number, end?: number, contentType?: string) {
            return new Blob([saved.get(this.uri)!.slice(start, end).buffer], {
                type: contentType,
            });
        }
    }
    const fileSystem = {
        cacheDirectory: 'file:///cache/',
        EncodingType: { Base64: 'base64' },
        getInfoAsync: async () => ({
            exists: true,
            isDirectory: false,
            size: original.length,
        }),
        readAsStringAsync: async () => envelope.encodeBase64(original),
        writeAsStringAsync: async (uri: string, value: string) => {
            saved.set(uri, envelope.decodeBase64(value));
        },
        deleteAsync: async (uri: string) => {
            deleted = true;
            saved.delete(uri);
        },
    };
    let fail = false;
    const scope = {
        assertCurrent: async () => {},
        api: {
            upload: async (_id: number, body: FormData) => {
                // This is the native SDK path that rejected the old {uri,name,type} object.
                const encoded = await convertFormDataAsync(
                    body,
                    'regression-boundary',
                );
                assert.match(
                    new TextDecoder().decode(encoded.body),
                    /filename="encrypted.bin"/,
                );
                assert.match(
                    new TextDecoder().decode(encoded.body),
                    /content-type: application\/octet-stream/,
                );
                assert.doesNotMatch(
                    new TextDecoder().decode(encoded.body),
                    /application\/macbinary|image\/heic/,
                );
                submitted = new Uint8Array([...saved.values()][0]);
                if (fail) throw new Error('Upload interrompido');
                return { id: 42 };
            },
        },
    };
    const dependencies: Record<string, unknown> = {
        'expo-file-system': { File: NativeFile },
        'expo-file-system/legacy': fileSystem,
        'expo-sharing': {},
        'expo-crypto': { randomUUID: () => 'encrypted-file' },
        './api': { sessionScope: async () => scope },
        './envelope': envelope,
    };
    const module = { exports: {} as typeof import('../src/services/files') };
    new Function('require', 'module', 'exports', source)(
        (id: string) => dependencies[id] ?? realRequire(id),
        module,
        module.exports,
    );
    const result = await module.exports.uploadEncryptedFile(
        4,
        {
            uri: 'file:///photo.jpg',
            name: 'foto.jpg',
            mimeType: 'image/jpeg',
        },
        scope as any,
    );
    assert.deepEqual(
        envelope.decryptFile(submitted!, result.key, result.nonce),
        original,
    );
    assert.notDeepEqual(submitted, original);
    assert.equal(result.uploadId, 42);
    assert.equal(result.name, 'foto.jpg');
    assert.equal(deleted, true);
    assert.equal(saved.size, 0);
    for (const [name, mimeType] of [
        ['foto.HEIC', 'image/heic'],
        ['foto.heif', 'image/heif'],
        ['foto.jpeg', 'image/jpeg'],
        ['foto.jpg', 'image/jpeg'],
        ['foto.png', 'image/png'],
    ]) {
        const photo = await module.exports.uploadEncryptedFile(
            4,
            { uri: 'file:///photo', name, mimeType },
            scope as any,
        );
        assert.equal(photo.mimeType, mimeType);
        assert.equal(photo.name, name);
        assert.deepEqual(
            envelope.decryptFile(submitted!, photo.key, photo.nonce),
            original,
        );
    }
    fail = true;
    deleted = false;
    await assert.rejects(
        module.exports.uploadEncryptedFile(
            4,
            { uri: 'file:///photo.jpg', name: 'foto.jpg' },
            scope as any,
        ),
        /Upload interrompido/,
    );
    assert.equal(deleted, true);
    assert.equal(saved.size, 0);
    const unsupported = new FormData();
    unsupported.append('file', {
        uri: 'file:///old.bin',
        name: 'encrypted.bin',
        type: 'application/octet-stream',
    } as unknown as Blob);
    await assert.rejects(
        convertFormDataAsync(unsupported),
        /Unsupported FormDataPart implementation/,
    );
});

test('image preview decrypts privately, never opens another app, and removes its cache on close', async () => {
    const original = new Uint8Array([255, 216, 255, 0, 1, 2]);
    const encrypted = envelope.encryptFile(original);
    const written = new Map<string, Uint8Array>();
    let shared = 0;
    let current = true;
    let downloads = 0;
    const scope = {
        assertCurrent: async () => {
            if (!current) throw new Error('Sessão mudou');
        },
        request: async (path: string, options: any) => {
            assert.equal(path, '/attachments/42/download');
            assert.equal(options.responseType, 'bytes');
            downloads++;
            return encrypted.bytes;
        },
    };
    const modules: Record<string, unknown> = {
        'expo-file-system': {},
        'expo-file-system/legacy': {
            cacheDirectory: 'file:///cache/',
            EncodingType: { Base64: 'base64' },
            makeDirectoryAsync: async () => {},
            writeAsStringAsync: async (uri: string, value: string) => {
                written.set(uri, envelope.decodeBase64(value));
            },
            deleteAsync: async (dir: string) => {
                for (const key of written.keys())
                    if (key.startsWith(dir)) written.delete(key);
            },
        },
        'expo-image-manipulator': {
            SaveFormat: { JPEG: 'jpeg' },
            ImageManipulator: {
                manipulate: () => ({
                    renderAsync: async () => ({
                        saveAsync: async (options: any) => {
                            assert.deepEqual(options, {
                                format: 'jpeg',
                                compress: 0.9,
                            });
                            const uri = 'file:///cache/converted.jpg';
                            written.set(uri, original);
                            return { uri };
                        },
                        release: () => {},
                    }),
                    release: () => {},
                }),
            },
        },
        'expo-sharing': {
            isAvailableAsync: async () => true,
            shareAsync: async () => {
                shared++;
            },
        },
        'expo-crypto': { randomUUID: () => 'preview-uuid' },
        './api': { sessionScope: async () => scope },
        './envelope': envelope,
    };
    const module = { exports: {} as typeof import('../src/services/files') };
    new Function('require', 'module', 'exports', source)(
        (id: string) => modules[id],
        module,
        module.exports,
    );
    const metadata = {
        name: 'foto.jpg',
        mimeType: 'image/jpeg',
        key: encrypted.key,
        nonce: encrypted.nonce,
        size: original.length,
        uploadId: 1,
    };
    const preview = await module.exports.prepareImagePreview(
        42,
        metadata,
        scope as any,
    );
    assert.deepEqual(written.get(preview.uri), original);
    assert.equal(shared, 0);
    await preview.dispose();
    assert.equal(written.size, 0);
    await assert.rejects(
        module.exports.prepareImagePreview(
            42,
            { ...metadata, name: 'file.pdf', mimeType: 'application/pdf' },
            scope as any,
        ),
        /não tem prévia/,
    );
    assert.equal(downloads, 1);
    current = false;
    await assert.rejects(
        module.exports.prepareImagePreview(42, metadata, scope as any),
        /Sessão mudou/,
    );
    assert.equal(written.size, 0);
    current = true;
    await module.exports.openEncryptedFile(42, metadata, scope as any);
    assert.equal(shared, 1);
    assert.equal(written.size, 0);
    const heic = await module.exports.prepareImagePreview(
        42,
        { ...metadata, name: 'foto.heic', mimeType: 'image/heic' },
        scope as any,
    );
    assert.equal(heic.uri, 'file:///cache/converted.jpg');
    assert.equal(written.size, 2);
    await heic.dispose();
    assert.equal(written.size, 0);
    assert.equal(shared, 1);
});
