import { FileUpload } from '@noix-dev/brix-vue';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, test } from 'vitest';
import { appears, dropFiles, dropzoneIn, fileOf, need } from './mediaDrive';

afterEach(() => {
    document.body.innerHTML = '';
});

describe('driving the file and media states', () => {
    test('a drop of a file over the limit makes the real dropzone say so', () => {
        mount(FileUpload, {
            attachTo: document.body,
            attrs: { 'data-testid': 'zone' },
            props: { maxBytes: 100 },
        });
        expect(document.querySelector('[data-testid="file-upload-too-large"]')).toBeNull();

        dropFiles(need('zone'), [fileOf('big.bin', 'application/octet-stream', 200)]);

        return appears('file-upload-too-large', 'the drop').then((message) => {
            expect(message.textContent).toContain('big.bin');
        });
    });

    test('a drop of a file within the limit leaves no message, so the clearing drop works', async () => {
        mount(FileUpload, {
            attachTo: document.body,
            attrs: { 'data-testid': 'zone' },
            props: { maxBytes: 100 },
        });
        dropFiles(need('zone'), [fileOf('big.bin', 'application/octet-stream', 200)]);
        await appears('file-upload-too-large', 'the drop');

        dropFiles(need('zone'), []);
        await new Promise((resolve) => setTimeout(resolve, 20));

        expect(document.querySelector('[data-testid="file-upload-too-large"]')).toBeNull();
    });

    test('a lookup that finds nothing throws, naming what it looked for', async () => {
        expect(() => need('nowhere')).toThrow('"nowhere"');
        expect(() => dropzoneIn('nowhere')).toThrow('"nowhere"');
        await expect(appears('nowhere', 'a click')).rejects.toThrow(/"nowhere" after a click/);
    });
});
