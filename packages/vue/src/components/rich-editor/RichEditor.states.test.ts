import type { Editor } from '@tiptap/vue-3';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, markRaw } from 'vue';
import RichEditor from './RichEditor.vue';
import type { RichEditorAction } from './action';

/**
 * The placeholder and the read-only state. The real library throughout. jsdom lays nothing out, so the placeholder is
 * read as the attributes and the rule that draws it, never as a painted line.
 */

const mounted: VueWrapper[] = [];

afterEach(() => {
    vi.restoreAllMocks();
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

beforeEach(() => {
    const range = Range.prototype as Partial<Range>;
    if (typeof range.getClientRects === 'function') return;
    range.getClientRects = () => [] as unknown as DOMRectList;
    range.getBoundingClientRect = () => new DOMRect();
    return () => {
        delete range.getClientRects;
        delete range.getBoundingClientRect;
    };
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

async function mountEditor(props: InstanceType<typeof RichEditor>['$props']): Promise<VueWrapper> {
    const wrapper = mount(RichEditor, { props, attachTo: document.body });
    mounted.push(wrapper);
    for (let tries = 0; tries < 40 && editorOf(wrapper) === undefined; tries += 1) {
        await settle();
    }
    await flushPromises();
    await settle();
    return wrapper;
}

const editorOf = (wrapper: VueWrapper): Editor =>
    (wrapper.vm as unknown as { editor: Editor }).editor;

const area = (wrapper: VueWrapper) => editorOf(wrapper).view.dom;

const PLACEHOLDER_RULE = 'data-[empty]:before:content-[attr(data-placeholder)]';

describe('RichEditor placeholder', () => {
    it('sets nothing without one', async () => {
        const wrapper = await mountEditor({ modelValue: '' });
        expect(area(wrapper).hasAttribute('data-placeholder')).toBe(false);
        expect(area(wrapper).hasAttribute('data-empty')).toBe(false);
        expect(area(wrapper).className).not.toContain(PLACEHOLDER_RULE);
    });

    it('names the placeholder and marks the empty document, with the rule that draws it', async () => {
        const wrapper = await mountEditor({ modelValue: '', placeholder: 'Describe the repair' });
        expect(area(wrapper).getAttribute('data-placeholder')).toBe('Describe the repair');
        expect(area(wrapper).getAttribute('data-empty')).toBe('');
        expect(area(wrapper).className).toContain(PLACEHOLDER_RULE);
        expect(area(wrapper).className).toContain('data-[empty]:before:text-muted-foreground');
    });

    it('drops the empty mark while there is text, and takes it back when the text is gone', async () => {
        const wrapper = await mountEditor({ modelValue: '', placeholder: 'Describe the repair' });
        const editor = editorOf(wrapper);
        editor.commands.insertContent('Spoke');
        await flushPromises();
        expect(area(wrapper).hasAttribute('data-empty')).toBe(false);
        expect(area(wrapper).getAttribute('data-placeholder')).toBe('Describe the repair');
        editor.commands.clearContent();
        await flushPromises();
        expect(area(wrapper).getAttribute('data-empty')).toBe('');
    });

    it('is not empty over a value with text', async () => {
        const wrapper = await mountEditor({
            modelValue: '<p>Rear wheel truing</p>',
            placeholder: 'Describe the repair',
        });
        expect(area(wrapper).hasAttribute('data-empty')).toBe(false);
    });

    it('follows the prop live, and takes both attributes and the rule away with it', async () => {
        const wrapper = await mountEditor({ modelValue: '', placeholder: 'Describe the repair' });
        await wrapper.setProps({ placeholder: 'Add a note for the bench' });
        await flushPromises();
        expect(area(wrapper).getAttribute('data-placeholder')).toBe('Add a note for the bench');
        await wrapper.setProps({ placeholder: undefined });
        await flushPromises();
        expect(area(wrapper).hasAttribute('data-placeholder')).toBe(false);
        expect(area(wrapper).hasAttribute('data-empty')).toBe(false);
        expect(area(wrapper).className).not.toContain(PLACEHOLDER_RULE);
        await wrapper.setProps({ placeholder: 'Describe the repair' });
        await flushPromises();
        expect(area(wrapper).getAttribute('data-empty')).toBe('');
    });
});

describe('RichEditor readonly', () => {
    const action: RichEditorAction = markRaw({
        key: 'stamp',
        label: 'Stamp',
        icon: markRaw(defineComponent({ render: () => h('svg') })),
        run: (editor: Editor) => editor.commands.insertContent('stamp'),
    });

    it('is not editable, and disables every toolbar button', async () => {
        const wrapper = await mountEditor({
            modelValue: '<p>Rear wheel truing</p>',
            readonly: true,
            toolbarActions: [action],
        });
        expect(area(wrapper).getAttribute('contenteditable')).toBe('false');
        const buttons = wrapper.findAll('[data-testid="rich-editor-toolbar"] button');
        expect(buttons.length).toBeGreaterThan(6);
        for (const button of buttons) {
            expect(button.attributes('disabled'), button.attributes('data-testid')).toBeDefined();
        }
        // The text stays where a reader can select and copy it.
        expect(area(wrapper).textContent).toBe('Rear wheel truing');
    });

    it('reports nothing, whatever runs a command on it', async () => {
        const wrapper = await mountEditor({ modelValue: '<p>Rear</p>', readonly: true });
        editorOf(wrapper).commands.insertContent(' wheel');
        await flushPromises();
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('follows the prop live, both ways', async () => {
        const wrapper = await mountEditor({ modelValue: '<p>Rear</p>' });
        expect(area(wrapper).getAttribute('contenteditable')).toBe('true');
        await wrapper.setProps({ readonly: true });
        await flushPromises();
        expect(area(wrapper).getAttribute('contenteditable')).toBe('false');
        expect(
            wrapper.get('[data-testid="rich-editor-bold"]').attributes('disabled'),
        ).toBeDefined();
        await wrapper.setProps({ readonly: false });
        await flushPromises();
        expect(area(wrapper).getAttribute('contenteditable')).toBe('true');
        expect(
            wrapper.get('[data-testid="rich-editor-bold"]').attributes('disabled'),
        ).toBeUndefined();
        editorOf(wrapper).commands.insertContent(' wheel');
        await flushPromises();
        expect(wrapper.emitted('update:modelValue')).toHaveLength(1);
    });

    it('disables the table menu while it is read-only', async () => {
        const wrapper = await mountEditor({ modelValue: '<p>Rear</p>', tables: true });
        const table = () => wrapper.get('[data-testid="rich-editor-table"]');
        expect(table().attributes('disabled')).toBeUndefined();
        await wrapper.setProps({ readonly: true });
        await flushPromises();
        expect(table().attributes('disabled')).toBeDefined();
    });
});
