import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const source = ts.transpileModule(
    readFileSync(
        new URL('../src/services/natives.ts', import.meta.url),
        'utf8',
    ),
    {
        compilerOptions: {
            module: ts.ModuleKind.CommonJS,
            target: ts.ScriptTarget.ES2022,
        },
    },
).outputText;
function loadNativePickers(canceled: boolean) {
    const calls: string[] = [];
    const modules = {
        'expo-image-picker': {
            UIImagePickerPreferredAssetRepresentationMode: {
                Current: 'current',
            },
            launchImageLibraryAsync: async (options: any) => {
                calls.push('gallery');
                assert.deepEqual(options.mediaTypes, ['images']);
                assert.equal(options.allowsEditing, false);
                assert.equal(
                    options.preferredAssetRepresentationMode,
                    'current',
                );
                return {
                    canceled,
                    assets: canceled
                        ? null
                        : [
                              {
                                  uri: 'file:///cache/photo.HEIC',
                                  fileName: 'foto.HEIC',
                                  mimeType: 'image/heic',
                                  fileSize: 12345,
                              },
                          ],
                };
            },
        },
        'expo-location': {},
        'expo-document-picker': {
            getDocumentAsync: async (options: any) => {
                calls.push('files');
                assert.equal(options.copyToCacheDirectory, true);
                return {
                    canceled,
                    assets: canceled
                        ? null
                        : [
                              {
                                  uri: 'file:///cache/document.pdf',
                                  name: 'document.pdf',
                                  mimeType: 'application/pdf',
                                  size: 20,
                              },
                          ],
                };
            },
        },
    };
    const module = { exports: {} as typeof import('../src/services/natives') };
    new Function('require', 'module', 'exports', source)(
        (id: keyof typeof modules) => modules[id],
        module,
        module.exports,
    );
    return { natives: module.exports, calls };
}
test('chat gallery uses the photo library and preserves HEIC metadata without avatar cropping', async () => {
    const { natives, calls } = loadNativePickers(false);
    assert.deepEqual(await natives.pickChatPhoto(), {
        uri: 'file:///cache/photo.HEIC',
        name: 'foto.HEIC',
        mimeType: 'image/heic',
        size: 12345,
    });
    assert.deepEqual(calls, ['gallery']);
});
test('document selection keeps the file picker separate from the photo library', async () => {
    const { natives, calls } = loadNativePickers(false);
    assert.equal((await natives.pickDocument())?.name, 'document.pdf');
    assert.deepEqual(calls, ['files']);
});
test('canceling either native picker does not produce an attachment', async () => {
    const { natives } = loadNativePickers(true);
    assert.equal(await natives.pickChatPhoto(), null);
    assert.equal(await natives.pickDocument(), null);
});
