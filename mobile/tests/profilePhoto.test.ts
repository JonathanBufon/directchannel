import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
const source = ts.transpileModule(
    readFileSync(
        new URL('../src/services/profilePhoto.ts', import.meta.url),
        'utf8',
    ),
    {
        compilerOptions: {
            module: ts.ModuleKind.CommonJS,
            target: ts.ScriptTarget.ES2022,
        },
    },
).outputText;

test('profile compression sends a bounded JPEG and disposes native references and temporary files', async () => {
    const operations: string[] = [];
    let fail = false;
    const image = {
        saveAsync: async (options: any) => {
            assert.deepEqual(options, {
                format: 'jpeg',
                compress: 0.75,
                base64: true,
            });
            return {
                uri: 'file:///cache/generated.jpg',
                base64: fail ? 'x'.repeat(349529) : 'compressed-photo',
            };
        },
        release: () => {
            operations.push('release image');
        },
    };
    const modules: Record<string, unknown> = {
        'expo-image-manipulator': {
            SaveFormat: { JPEG: 'jpeg' },
            ImageManipulator: {
                manipulate: (uri: string) => {
                    assert.equal(uri, 'file:///original.heic');
                    return {
                        resize: (size: any) =>
                            assert.deepEqual(size, { width: 512 }),
                        renderAsync: async () => image,
                        release: () => {
                            operations.push('release context');
                        },
                    };
                },
            },
        },
        'expo-file-system/legacy': {
            deleteAsync: async (uri: string) => {
                assert.equal(uri, 'file:///cache/generated.jpg');
                operations.push('delete temporary');
            },
        },
    };
    const module = {
        exports: {} as typeof import('../src/services/profilePhoto'),
    };
    new Function('require', 'module', 'exports', source)(
        (id: string) => modules[id],
        module,
        module.exports,
    );
    assert.equal(
        await module.exports.compressProfilePhoto('file:///original.heic'),
        'compressed-photo',
    );
    assert.deepEqual(operations, [
        'release image',
        'release context',
        'delete temporary',
    ]);
    fail = true;
    operations.length = 0;
    await assert.rejects(
        module.exports.compressProfilePhoto('file:///original.heic'),
        /reduzir a foto/,
    );
    assert.deepEqual(operations, [
        'release image',
        'release context',
        'delete temporary',
    ]);
});
