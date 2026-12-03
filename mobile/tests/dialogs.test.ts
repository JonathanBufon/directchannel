import assert from 'node:assert/strict';
import test from 'node:test';
import { createDialogStore } from '../src/services/dialogs';

test('dismiss and cancel never approve a destructive action', async () => {
    const store = createDialogStore();
    let deleted = 0;
    store.alert('Excluir?', 'Confirme a exclusão.', [
        {
            text: 'Excluir',
            style: 'destructive',
            onPress: () => {
                deleted++;
            },
        },
        { text: 'Cancelar', style: 'cancel' },
    ]);
    assert.equal(deleted, 0);
    store.dismiss();
    await Promise.resolve();
    assert.equal(deleted, 0);
    assert.equal(store.getSnapshot().queue.length, 0);
});
test('async confirmations cannot be submitted twice or dismissed while pending', async () => {
    const store = createDialogStore();
    let finish!: () => void;
    let calls = 0;
    store.alert('Salvar?', '', [
        {
            text: 'Salvar',
            onPress: async () => {
                calls++;
                await new Promise<void>((resolve) => {
                    finish = resolve;
                });
            },
        },
    ]);
    const pending = store.choose(0);
    await store.choose(0);
    store.dismiss();
    assert.equal(calls, 1);
    assert.equal(store.getSnapshot().busy, true);
    assert.equal(store.getSnapshot().queue.length, 1);
    finish();
    await pending;
    assert.equal(store.getSnapshot().queue.length, 0);
});
test('nested errors and confirmations remain in the queue after the current dialog closes', async () => {
    const store = createDialogStore();
    store.alert('Opções', '', [
        {
            text: 'Excluir',
            onPress: () => {
                store.alert('Excluir mensagem?', 'Confirme para continuar.');
            },
        },
    ]);
    await store.choose(0);
    assert.equal(store.getSnapshot().queue.length, 1);
    assert.equal(store.getSnapshot().queue[0].title, 'Excluir mensagem?');
});
test('failed prompts keep the input available for correction and retry', async () => {
    const store = createDialogStore();
    const values: string[] = [];
    store.prompt('Renomear', '', {
        label: 'Nome',
        onSubmit: async (value) => {
            values.push(value);
            if (values.length === 1)
                throw new Error('Sem conexão. Tente novamente.');
        },
    });
    await store.choose(1, 'Nome privado');
    assert.equal(store.getSnapshot().error, 'Sem conexão. Tente novamente.');
    assert.equal(store.getSnapshot().busy, false);
    await store.choose(1, 'Nome corrigido');
    assert.deepEqual(values, ['Nome privado', 'Nome corrigido']);
    assert.equal(store.getSnapshot().queue.length, 0);
});

test('native picker selection waits until the app dialog has actually dismissed', async () => {
    const store = createDialogStore();
    let selected: string | undefined;
    const result = store
        .select('Enviar anexo', [
            { value: 'gallery', label: 'Galeria' },
            { value: 'files', label: 'Arquivos' },
        ])
        .then((value) => {
            selected = value;
        });
    await store.choose(0);
    assert.equal(store.getSnapshot().queue.length, 0);
    assert.equal(selected, undefined);
    store.didDismiss();
    await result;
    assert.equal(selected, 'gallery');
    store.didDismiss();
    assert.equal(selected, 'gallery');
});
test('canceling the attachment menu resolves without opening a native picker', async () => {
    const store = createDialogStore();
    const result = store.select('Enviar anexo', [
        { value: 'gallery', label: 'Galeria' },
    ]);
    store.dismiss();
    await Promise.resolve();
    store.didDismiss();
    assert.equal(await result, undefined);
});
