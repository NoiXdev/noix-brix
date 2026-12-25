import type { Editor } from '@tiptap/vue-3';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, markRaw, ref, shallowRef } from 'vue';
import { Dialog } from '../dialog';
import RichEditor from './RichEditor.vue';
import type { RichEditorAction } from './action';
import type { RichEditorMentionItem } from './presets';

/**
 * The placeholder, the read-only state and the two keys the editor reports (Escape and
 * Ctrl/Cmd+Enter). The real library throughout. jsdom lays nothing out, so the placeholder is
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

async function mountEditor(props: Parameters<typeof RichEditor<'html'>>[0]): Promise<VueWrapper> {
    const wrapper = mount(RichEditor<'html'>, { props, attachTo: document.body });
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

function press(target: Element, init: KeyboardEventInit): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    return event;
}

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

    it('keeps a key handler of its own across a live attribute change', async () => {
        const wrapper = await mountEditor({ modelValue: '', placeholder: 'Describe the repair' });
        await wrapper.setProps({ placeholder: 'Add a note', contentAttributes: { id: 'note' } });
        await flushPromises();
        press(area(wrapper), { key: 'Enter', ctrlKey: true });
        expect(wrapper.emitted('submit')).toHaveLength(1);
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

    it('emits neither Escape nor submit while read-only', async () => {
        const wrapper = await mountEditor({ modelValue: '<p>Rear</p>', readonly: true });
        press(area(wrapper), { key: 'Enter', ctrlKey: true });
        press(area(wrapper), { key: 'Escape' });
        expect(wrapper.emitted('submit')).toBeUndefined();
        expect(wrapper.emitted('escape')).toBeUndefined();
    });
});

describe('RichEditor submit', () => {
    it('emits on Ctrl+Enter and on Cmd+Enter, and inserts nothing', async () => {
        const wrapper = await mountEditor({ modelValue: '<p>Rear wheel</p>' });
        const editor = editorOf(wrapper);
        editor.commands.focus('end');
        const ctrl = press(area(wrapper), { key: 'Enter', ctrlKey: true });
        const meta = press(area(wrapper), { key: 'Enter', metaKey: true });
        await flushPromises();
        expect(wrapper.emitted('submit')).toHaveLength(2);
        expect(ctrl.defaultPrevented).toBe(true);
        expect(meta.defaultPrevented).toBe(true);
        expect(editor.getHTML()).toBe('<p>Rear wheel</p>');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('leaves a plain Enter to the editor', async () => {
        const wrapper = await mountEditor({ modelValue: '<p>Rear wheel</p>' });
        const editor = editorOf(wrapper);
        editor.commands.focus('end');
        press(area(wrapper), { key: 'Enter' });
        await flushPromises();
        expect(wrapper.emitted('submit')).toBeUndefined();
        expect(editor.getHTML()).toBe('<p>Rear wheel</p><p></p>');
    });

    it('does not emit while a composition is running', async () => {
        const wrapper = await mountEditor({ modelValue: '<p>Rear wheel</p>' });
        const event = press(area(wrapper), { key: 'Enter', ctrlKey: true, isComposing: true });
        expect(event.isComposing).toBe(true);
        expect(wrapper.emitted('submit')).toBeUndefined();
    });
});

describe('RichEditor submitKey', () => {
    it('sends on a plain Enter with enter, and inserts nothing', async () => {
        const wrapper = await mountEditor({ modelValue: '<p>Rear wheel</p>', submitKey: 'enter' });
        const editor = editorOf(wrapper);
        editor.commands.focus('end');
        const event = press(area(wrapper), { key: 'Enter' });
        await flushPromises();
        expect(wrapper.emitted('submit')).toHaveLength(1);
        expect(event.defaultPrevented).toBe(true);
        expect(editor.getHTML()).toBe('<p>Rear wheel</p>');
    });

    it('still sends on Ctrl+Enter and leaves Shift+Enter to the editor', async () => {
        const wrapper = await mountEditor({ modelValue: '<p>Rear wheel</p>', submitKey: 'enter' });
        const editor = editorOf(wrapper);
        editor.commands.focus('end');
        press(area(wrapper), { key: 'Enter', ctrlKey: true });
        const shift = press(area(wrapper), { key: 'Enter', shiftKey: true });
        await flushPromises();
        expect(wrapper.emitted('submit')).toHaveLength(1);
        expect(shift.defaultPrevented).toBe(true);
        expect(editor.getHTML()).toBe('<p>Rear wheel<br></p>');
    });

    it('does not send during a composition, by the flag or by key code 229', async () => {
        const wrapper = await mountEditor({ modelValue: '<p>Rear wheel</p>', submitKey: 'enter' });
        press(area(wrapper), { key: 'Enter', isComposing: true });
        press(area(wrapper), { key: 'Enter', keyCode: 229 });
        expect(wrapper.emitted('submit')).toBeUndefined();
    });

    it('lets the mention list take Enter while it is open', async () => {
        const people: readonly RichEditorMentionItem[] = [{ id: 'jb', label: 'Jonas Brandt' }];
        const wrapper = await mountEditor({
            modelValue: '<p></p>',
            submitKey: 'enter',
            mentions: { items: async () => people },
        });
        const editor = editorOf(wrapper);
        editor.commands.focus('end');
        editor.commands.insertContent('@jo');
        await flushPromises();
        await settle();
        expect(document.body.querySelector('[role="listbox"]')).not.toBeNull();
        press(area(wrapper), { key: 'Enter' });
        await flushPromises();
        await settle();
        expect(wrapper.emitted('submit')).toBeUndefined();
        expect(editor.getHTML()).toContain('data-type="mention"');
    });

    it('leaves Enter to a code block, which keeps a second line', async () => {
        const wrapper = await mountEditor({
            modelValue: '<pre><code>wheel</code></pre>',
            submitKey: 'enter',
        });
        const editor = editorOf(wrapper);
        editor.commands.focus('end');
        press(area(wrapper), { key: 'Enter' });
        await flushPromises();
        expect(wrapper.emitted('submit')).toBeUndefined();
        expect(editor.getHTML()).toBe('<pre><code>wheel\n</code></pre><p></p>');
    });

    it('takes Shift+Enter in a code block as a second line, never leaving the block', async () => {
        const wrapper = await mountEditor({
            modelValue: '<pre><code>wheel</code></pre>',
            submitKey: 'enter',
        });
        const editor = editorOf(wrapper);
        editor.commands.focus('end');
        const shift = press(area(wrapper), { key: 'Enter', shiftKey: true });
        await flushPromises();
        expect(shift.defaultPrevented).toBe(true);
        expect(wrapper.emitted('submit')).toBeUndefined();
        expect(editor.isActive('codeBlock')).toBe(true);
        expect(editor.getHTML()).toMatch(/^<pre><code>wheel\n<\/code><\/pre>/);
    });

    it('leaves a code block on a third Enter at its end, with submitKey enter', async () => {
        const wrapper = await mountEditor({
            modelValue: '<pre><code>wheel</code></pre>',
            submitKey: 'enter',
        });
        const editor = editorOf(wrapper);
        editor.commands.focus('end');
        for (let i = 0; i < 3; i += 1) press(area(wrapper), { key: 'Enter' });
        await flushPromises();
        expect(wrapper.emitted('submit')).toBeUndefined();
        expect(editor.isActive('codeBlock')).toBe(false);
        expect(editor.getHTML()).toMatch(/^<pre><code>wheel<\/code><\/pre><p><\/p>/);
    });

    it('leaves Shift+Enter in a code block to the editor without submitKey enter', async () => {
        const wrapper = await mountEditor({ modelValue: '<pre><code>wheel</code></pre>' });
        const editor = editorOf(wrapper);
        editor.commands.focus('end');
        press(area(wrapper), { key: 'Enter', shiftKey: true });
        await flushPromises();
        // The library's hard break leaves the block, as it always has here.
        expect(editor.isActive('codeBlock')).toBe(false);
    });

    it('leaves Enter to a list, which adds an item, and sends once an empty item has left it', async () => {
        const wrapper = await mountEditor({
            modelValue: '<ul><li><p>Chain</p></li></ul>',
            submitKey: 'enter',
        });
        const editor = editorOf(wrapper);
        editor.commands.focus('end');
        press(area(wrapper), { key: 'Enter' });
        await flushPromises();
        expect(wrapper.emitted('submit')).toBeUndefined();
        expect(editor.getHTML()).toBe('<ul><li><p>Chain</p></li><li><p></p></li></ul><p></p>');
        press(area(wrapper), { key: 'Enter' });
        await flushPromises();
        expect(wrapper.emitted('submit')).toBeUndefined();
        expect(editor.getHTML()).toMatch(/^<ul><li><p>Chain<\/p><\/li><\/ul><p><\/p>/);
        press(area(wrapper), { key: 'Enter' });
        await flushPromises();
        expect(wrapper.emitted('submit')).toHaveLength(1);
    });

    it('reads the key live', async () => {
        const wrapper = await mountEditor({ modelValue: '<p>Rear wheel</p>' });
        editorOf(wrapper).commands.focus('end');
        press(area(wrapper), { key: 'Enter' });
        expect(wrapper.emitted('submit')).toBeUndefined();
        await wrapper.setProps({ submitKey: 'enter' });
        press(area(wrapper), { key: 'Enter' });
        expect(wrapper.emitted('submit')).toHaveLength(1);
    });
});

describe('RichEditor escape', () => {
    it('emits on Escape and does not cancel the key', async () => {
        const wrapper = await mountEditor({ modelValue: '<p>Rear wheel</p>' });
        const event = press(area(wrapper), { key: 'Escape' });
        expect(wrapper.emitted('escape')).toHaveLength(1);
        expect(event.defaultPrevented).toBe(false);
    });

    it('does not emit while the mention list is open, and does once it has closed', async () => {
        const people: readonly RichEditorMentionItem[] = [{ id: 'jb', label: 'Jonas Brandt' }];
        const wrapper = await mountEditor({
            modelValue: '<p></p>',
            mentions: { items: async () => people },
        });
        const editor = editorOf(wrapper);
        editor.commands.focus('end');
        editor.commands.insertContent('@jo');
        await flushPromises();
        await settle();
        expect(document.body.querySelector('[role="listbox"]')).not.toBeNull();
        press(area(wrapper), { key: 'Escape' });
        await flushPromises();
        await settle();
        expect(document.body.querySelector('[role="listbox"]')).toBeNull();
        expect(wrapper.emitted('escape')).toBeUndefined();
        press(area(wrapper), { key: 'Escape' });
        expect(wrapper.emitted('escape')).toHaveLength(1);
    });

    it('does not emit while its link dialog is open', async () => {
        const wrapper = await mountEditor({ modelValue: '<p>Rear wheel</p>' });
        editorOf(wrapper).commands.selectAll();
        await wrapper.get('[data-testid="rich-editor-link"]').trigger('click');
        await flushPromises();
        await settle();
        expect(document.querySelector('[role="dialog"]')).not.toBeNull();
        press(area(wrapper), { key: 'Escape' });
        expect(wrapper.emitted('escape')).toBeUndefined();
    });

    async function mountInDialog(onEscape: (event: KeyboardEvent) => void) {
        const order: string[] = [];
        const open = ref(true);
        const inner = shallowRef<{ editor: Editor | undefined } | null>(null);
        const Host = defineComponent({
            setup() {
                return () =>
                    h(
                        Dialog,
                        {
                            open: open.value,
                            title: 'Job 1042',
                            'onUpdate:open': (next: boolean) => {
                                order.push('dialog');
                                open.value = next;
                            },
                        },
                        () =>
                            h(RichEditor, {
                                ref: inner,
                                modelValue: '<p>Rear wheel</p>',
                                onEscape: (event: KeyboardEvent) => {
                                    order.push('editor');
                                    onEscape(event);
                                },
                            }),
                    );
            },
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        for (let tries = 0; tries < 40 && inner.value?.editor === undefined; tries += 1) {
            await settle();
        }
        return { order, open, area: inner.value!.editor!.view.dom };
    }

    it('lets a surrounding dialog keep itself open when the escape handler cancels the key', async () => {
        const {
            order,
            open,
            area: target,
        } = await mountInDialog((event) => event.preventDefault());
        press(target, { key: 'Escape' });
        await flushPromises();
        await settle();
        expect(order).toEqual(['editor']);
        expect(open.value).toBe(true);
    });

    it('is heard by the editor before a surrounding dialog answers it, and the dialog closes', async () => {
        const { order, open, area: target } = await mountInDialog(() => {});
        press(target, { key: 'Escape' });
        await flushPromises();
        await settle();
        expect(order).toEqual(['editor', 'dialog']);
        expect(open.value).toBe(false);
    });
});
