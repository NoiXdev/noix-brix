import type { Editor } from '@tiptap/vue-3';
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import RichEditor from './RichEditor.vue';

/**
 * A preset whose library cannot be loaded: the table library stands for one that is not
 * installed, so its `import()` rejects. The editor must still appear, without the presets.
 */
vi.mock('@tiptap/extension-table', () => {
    throw new Error('Cannot find package @tiptap/extension-table');
});

const mounted: VueWrapper[] = [];

afterEach(() => {
    vi.restoreAllMocks();
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

const editorOf = (wrapper: VueWrapper): Editor | undefined =>
    (wrapper.vm as unknown as { editor: Editor | undefined }).editor;

describe('RichEditor with a preset that cannot be loaded', () => {
    it('draws today’s editor, says which package to install and emits preset-error', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const wrapper = mount(RichEditor, {
            props: { modelValue: '<p>Bench 3</p>', tables: true },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        for (let tries = 0; tries < 40 && editorOf(wrapper) === undefined; tries += 1) {
            await settle();
        }

        const editor = editorOf(wrapper);
        expect(editor).toBeDefined();
        expect(editor!.getHTML()).toBe('<p>Bench 3</p>');
        expect(Object.keys(editor!.schema.nodes)).not.toContain('table');
        expect(wrapper.find('[contenteditable="true"]').exists()).toBe(true);
        // No table menu for a schema without tables, and none of the table's content styles.
        expect(wrapper.find('[data-testid="rich-editor-table"]').exists()).toBe(false);
        expect(editor!.view.dom.className).not.toContain('[&_th]');

        expect(error).toHaveBeenCalledTimes(1);
        expect(String(error.mock.calls[0]?.[0])).toContain('@tiptap/extension-table');
        const emitted = wrapper.emitted('preset-error');
        expect(emitted).toHaveLength(1);
        // The reason is the rejected import's, handed on as it came.
        expect(emitted?.[0]?.[0]).toBeInstanceOf(Error);
        expect(error.mock.calls[0]?.[1]).toBe(emitted?.[0]?.[0]);
    });
});
